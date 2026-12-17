import {games,localClock} from '../app/lottery.js';
import {fingerprint,ownedReceipt} from './hall.js';
import {encode,vapid} from './web-push.js';

export const day=86400000;
export const cookieName='__Host-mongmong-push';
export async function hash(value) {
  return encode(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
}
export function deviceId(request) {
  const token=request.headers.get('Cookie')?.match(/(?:^|;\s*)__Host-mongmong-push=([a-f0-9-]{36})(?:;|$)/)?.[1];
  return token && hash(token);
}

// Resolve the offset at the target wall time, including tomorrow's DST transition.
export function nextMorning(zone,now) {
  const local=localClock({zone},new Date(now));
  const wall=Date.parse(local.date+'T08:00Z')+(local.time>='08:00'?day:0);
  let due=wall;
  for (let i=0;i<3;i++) {
    const clock=localClock({zone},new Date(due));
    const delta=wall-Date.parse(clock.date+'T'+clock.time+'Z');
    if (!delta) break;
    due+=delta;
  }
  return due;
}

export async function linkStatement(env,id,session,token,now) {
  const receipt=await ownedReceipt(env,token,session,new Date(now));
  if (!receipt) return null;
  const entry=await env.HALL_DB.prepare(`SELECT id,game,round,cutoff FROM hall_entries
    WHERE session_id=? AND game='lotto645' AND reward_verified=1 AND revealed_at<cutoff
    UNION ALL SELECT id,game,round,cutoff FROM service_hall_us_issuances
    WHERE id=? AND revealed_at<cutoff`).bind(receipt.id,await fingerprint(['us-issuance',receipt.id])).first();
  if (!entry || Date.parse(entry.cutoff)<=now) return null;
  return env.HALL_DB.prepare(`INSERT OR IGNORE INTO push_links
    SELECT ?,id,?,?,? FROM push_devices WHERE id=? AND matches=1 AND expires>? AND (SELECT enabled FROM push_control)=1`)
    .bind(entry.id,entry.game,entry.round,entry.cutoff,id,now);
}

export async function autoLink(env,request,session,token) {
  const id=await deviceId(request);
  if (!id) return;
  const statement=await linkStatement(env,id,session,token,Date.now());
  await statement?.run();
}

async function queueMatches(db,now) {
  const cutoff=new Date(now).toISOString();
  // Comparison workers process at most 250 issuances per pass. Check the
  // entire draw, including issuances without a push subscription.
  const ready=`WITH draws AS MATERIALIZED (
    SELECT DISTINCT game,round FROM push_links WHERE cutoff<=?
  ), complete AS MATERIALIZED (
    SELECT game,round FROM draws d WHERE
      CASE WHEN game='lotto645' THEN NOT EXISTS (
        SELECT 1 FROM hall_entries e LEFT JOIN hall_outcomes o ON o.entry_id=e.id
        WHERE e.game=d.game AND e.round=d.round AND o.entry_id IS NULL
      ) ELSE NOT EXISTS (
        SELECT 1 FROM service_hall_us_issuances i
        LEFT JOIN hall_retention_us_draws r ON r.game=i.game AND r.round=i.round AND r.cutoff=i.cutoff
        LEFT JOIN hall_retention_us_outcomes o ON o.entry_id=i.id AND o.draw_confirmed_at=r.confirmed_at
        WHERE i.game=d.game AND i.round=d.round AND o.entry_id IS NULL
      ) END
  ), groups_ready AS MATERIALIZED (
    SELECT device,game,round FROM push_links JOIN complete USING(game,round)
    GROUP BY device,game,round HAVING max(cutoff)<=?
    ORDER BY max(cutoff),game,round,device LIMIT 150
  )`;
  // Both statements see the same links in one D1 batch. SQLite's non-STRICT
  // tier field holds a JSON histogram for summaries and integers for old jobs.
  await db.batch([
    db.prepare(`${ready}, counts AS (
      SELECT device,game,round,tier,count(*) AS n FROM push_results
      JOIN groups_ready USING(device,game,round) WHERE tier>0 GROUP BY device,game,round,tier
    )
    INSERT OR IGNORE INTO push_jobs(key,device,kind,game,round,tier,due,expires)
    SELECT 'summary:'||device||':'||game||':'||round,device,'match',game,round,
      json_group_object(tier,n),?,? FROM counts GROUP BY device,game,round`)
      .bind(cutoff,cutoff,now,now+day),
    db.prepare(`${ready} DELETE FROM push_links WHERE (device,game,round) IN
      (SELECT device,game,round FROM groups_ready)`).bind(cutoff,cutoff)
  ]);
}

async function queueMorning(db,now) {
  const {results}=await db.prepare('SELECT id,zone,due FROM push_devices WHERE due<=? AND morning=1 ORDER BY due LIMIT 12').bind(now).all();
  const statements=[];
  const zones=new Map();
  for (const {id,zone,due} of results) {
    if (!zones.has(zone)) zones.set(zone,{next:nextMorning(zone,now),...localClock({zone},new Date(now))});
    const {date,time,next}=zones.get(zone);
    if (time>='08:00' && time<'09:00') {
      const key=await hash(id+date);
      statements.push(db.prepare(`INSERT OR IGNORE INTO push_jobs(key,device,kind,due,expires)
        SELECT ?,id,'morning',?,? FROM push_devices WHERE id=? AND due=? AND zone=? AND morning=1`)
        .bind(key,now,now+(60-Number(time.slice(-2)))*60000,id,due,zone));
    }
    statements.push(db.prepare('UPDATE push_devices SET due=? WHERE id=? AND due=? AND zone=?').bind(next,id,due,zone));
  }
  for (let i=0;i<statements.length;i+=32) await db.batch(statements.slice(i,i+32));
}

export function message(job,tag) {
  const {locale,game,round,tier,kind}=job;
  const ko=locale==='ko';
  const test=kind.startsWith('test');
  const morning=kind.endsWith('morning');
  const label=game==='lotto645' ? (ko?'로또 6/45 제'+round+'회':'Lotto 6/45 draw '+round)
    : games[game]?.name+' '+String(round).replace(/^(....)(..)(..)$/,'$1-$2-$3');
  const title=morning ? (ko?'🌙 어젯밤 어떤 꿈을 꾸셨나요?':'🌙 What did you dream about last night?')
    : (ko?'🍀 행운이 찾아왔어요!':'🍀 Luck has found you!');
  let body=morning ? (ko?'꿈의 기억이 사라지기 전에 몽몽이에게 들려주세요. 오늘의 꿈에는 어떤 의미가 숨어 있을까요?':
    'Before your dream fades away, share it with Mongmong and discover its hidden meaning.')
    : (ko?`몽몽이가 발급한 ${label} 행운번호가 공식 추첨 번호와 ${tier}등에 해당하는 조합으로 일치했어요!`:
      `Your Mongmong lucky numbers matched the official ${label} numbers in a tier ${tier} combination.`);
  if (job.counts) {
    const summary=Object.entries(job.counts).sort(([a],[b])=>Number(a)-Number(b))
      .map(([rank,n])=>ko?`${rank}등 ${n}건`:`Tier ${rank}: ${n} ${n===1?'match':'matches'}`).join(', ');
    body=ko?`${label} 공식 추첨 번호와 일치한 행운번호는 ${summary}입니다.`:
      `Your lucky numbers matched the official ${label} results. ${summary}`;
  }
  return {locale,tag,game:morning?null:game,title:(test?(ko?'[테스트] ':'[Test] '):'')+title,body};
}

export async function deliver(db,key,now,send) {
  // Only the worker that acquired this lease may commit its result.
  const claimed=await db.prepare(`UPDATE push_jobs SET status='sending',attempts=attempts+1,due=?
    WHERE key=? AND (status='pending' OR (status='sending' AND kind!='match')) AND due<=? AND expires>? AND attempts<3
    AND (SELECT enabled FROM push_control)=1 RETURNING attempts`).bind(now+180000,key,now,now).first();
  if (!claimed) return;
  const job=await db.prepare(`SELECT j.*,d.locale,d.endpoint,d.auth,d.p256dh FROM push_jobs j
    JOIN push_devices d ON d.id=j.device WHERE j.key=? AND d.expires>?
    AND (j.kind LIKE 'test%' OR (j.kind='morning' AND d.morning=1) OR (j.kind='match' AND d.matches=1))`).bind(key,now).first();
  if (!job) return;
  if (job.kind==='match' && typeof job.tier==='string' && job.tier.startsWith('{')) {
    job.counts=JSON.parse(job.tier);
    job.tier=Math.min(...Object.keys(job.counts));
  }
  let code;
  try { code=await send(job,message(job,(await hash(key)).slice(0,32)),Math.max(1,Math.floor((job.expires-now)/1000))); }
  catch { code=0; }
  const retry=((!code && job.kind!=='match') || code===408 || code===429 || code>=500) && job.attempts<3;
  const next=now+300000*job.attempts;
  const status=code>=200 && code<300?'accepted':retry && next<job.expires?'pending':'failed';
  const finish=db.prepare(`UPDATE push_jobs SET status=?,due=?,device=CASE WHEN ?='pending' THEN device END
    WHERE key=? AND attempts=? AND status='sending'`).bind(status,next,status,key,claimed.attempts);
  if (code===404 || code===410) {
    await db.batch([finish,db.prepare('DELETE FROM push_devices WHERE id=? AND endpoint=?').bind(job.device,job.endpoint)]);
  } else await finish.run();
  return status;
}

export async function runPush(env,now=Date.now(),sender) {
  const db=env.HALL_DB;
  const control=await db.prepare('SELECT enabled FROM push_control').first();
  await db.batch([
    db.prepare('DELETE FROM push_devices WHERE expires<=?').bind(now),
    db.prepare('DELETE FROM push_links WHERE cutoff<?').bind(new Date(now-30*day).toISOString()),
    db.prepare('DELETE FROM push_daily WHERE day_kst<?').bind(Math.floor(now/day)-2),
    db.prepare("UPDATE push_jobs SET status='failed',device=NULL WHERE status='sending' AND due<=? AND (attempts>=3 OR kind='match')").bind(now),
    db.prepare("DELETE FROM push_jobs WHERE expires<=? AND status='pending' OR expires<?").bind(now,now-30*day)
  ]);
  if (!control?.enabled) return;
  const send=sender??await vapid(env);
  await Promise.allSettled([queueMatches(db,now),queueMorning(db,now)]);
  const {results}=await db.prepare(`SELECT key FROM push_jobs WHERE status IN ('pending','sending')
    AND due<=? AND expires>? ORDER BY expires,due LIMIT 8`).bind(now,now).all();
  for (let i=0;i<results.length;i+=3) {
    await Promise.allSettled(results.slice(i,i+3).map(({key})=>deliver(db,key,now,send)));
  }
}
