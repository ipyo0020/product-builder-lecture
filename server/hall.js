import {games,scheduledDraw,compare,validNumbers} from '../app/lottery.js';
import {lotto645} from './providers/lotto645.js';
import {usHallTarget,validNumberArray} from './stats-hall.js';
import {privatePayload} from './hall-retention.js';
import {stageChoice} from './hall-choices.js';
import {enrollAnonymous,hallNoticeVersion} from './hall-anonymous.js';

const encoder = new TextEncoder();
const week = 7 * 86400000;
const first = Date.UTC(2002,11,7);
const ttl = 2 * 86400000;
const cutoff = date => date+'T11:00:00.000Z';
const roundFor = date => 1 + (Date.parse(date+'T00:00:00Z')-first)/week;
const iso = now => now.toISOString();
export const disclosureVersion = 'hall-2026-v2';

export function koreaTarget(now) {
  const upcoming = scheduledDraw(games.lotto645,now);
  const date = iso(now)<cutoff(upcoming.date) ? upcoming.date :
    iso(new Date(Date.parse(upcoming.date+'T00:00:00Z')+week)).slice(0,10);
  return {date,round:roundFor(date),cutoff:cutoff(date)};
}

async function key(secret,usage) {
  return crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,[usage]);
}
export async function sign(secret,payload) {
  const value = btoa(String.fromCharCode(...encoder.encode(JSON.stringify(payload))));
  const signature = await crypto.subtle.sign('HMAC',await key(secret,'sign'),encoder.encode(value));
  return value+'.'+btoa(String.fromCharCode(...new Uint8Array(signature)));
}
export async function verify(secret,token) {
  if (typeof token!=='string' || token.length>4096) return null;
  try {
    const [value,signature,extra] = token.split('.');
    if (extra!==undefined || !await crypto.subtle.verify('HMAC',await key(secret,'verify'),
      Uint8Array.from(atob(signature),c=>c.charCodeAt(0)),encoder.encode(value))) return null;
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(value),c=>c.charCodeAt(0))));
  } catch { return null; }
}

async function sessionDerivedHallKey(env) {
  if (!env.MONGMONG_SESSION_SECRET) return null;
  const signature=await crypto.subtle.sign('HMAC',await key(env.MONGMONG_SESSION_SECRET,'sign'),
    encoder.encode('mongmong:hall-signing-key:v1'));
  return btoa(String.fromCharCode(...new Uint8Array(signature)));
}

export async function signHall(env,payload) {
  const secret=env.HALL_SESSION_SECRET || await sessionDerivedHallKey(env);
  if (!secret) throw Error('Hall signing key unavailable');
  return sign(secret,payload);
}

export async function verifyHall(env,token) {
  const legacy=env.HALL_SESSION_SECRET && await verify(env.HALL_SESSION_SECRET,token);
  if (legacy) return legacy;
  const derived=await sessionDerivedHallKey(env);
  return derived ? verify(derived,token) : null;
}

export async function fingerprint(value) {
  const bytes = await crypto.subtle.digest('SHA-256',encoder.encode(JSON.stringify(value)));
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

export function configured(env) {
  return Boolean(env.HALL_DB && env.HALL_ENABLED==='true');
}

export function freeNumbersConfigured(env) {
  return Boolean(env.HALL_DB && (env.HALL_SESSION_SECRET || env.MONGMONG_SESSION_SECRET));
}

export async function ready(env,now=new Date()) {
  if (!configured(env)) return false;
  try {
    const row = await env.HALL_DB.prepare("SELECT synced_at FROM hall_sync WHERE game='lotto645'").first();
    return row && now.getTime()-Date.parse(row.synced_at)<ttl && Date.parse(row.synced_at)<=now.getTime();
  } catch { return false; }
}

export async function freeReadingReceipt(env,session,requestKey,now,notice) {
  const signature=await signHall(env,['free-issuance-v1',session.id,requestKey]);
  const id=signature.split('.')[1];
  const receipt={
    kind:'dream',mode:'free',id,date:iso(now),owner:session.id,expires:session.expiry,
    notice:notice===hallNoticeVersion && env.HALL_ANONYMOUS_PUBLICATION!=='false' ? notice : undefined
  };
  return {receipt,hall:{id,receipt:await signHall(env,receipt)}};
}

export async function ownedReceipt(env,token,session,now) {
  if (!session || !freeNumbersConfigured(env)) return null;
  const receipt=await verifyHall(env,token);
  return receipt?.kind==='dream' && receipt.owner===session.id &&
    receipt.expires>Math.floor(now.getTime()/1000) ? receipt : null;
}

export async function savedReveal(env,receipt,now) {
  if (!receipt) return null;
  const row=await env.HALL_DB.prepare(`SELECT r.game,r.numbers,r.special,e.round FROM hall_reveals r
    LEFT JOIN hall_entries e ON e.session_id=r.session_id WHERE r.session_id=? AND r.expires>?`)
    .bind(receipt.id,Math.floor(now.getTime()/1000)).first();
  if (!row) return null;
  const round=row.round ?? (row.game==='lotto645' || receipt.mode!=='free' ? null : (await env.HALL_DB
    .prepare('SELECT round FROM service_hall_us_issuances WHERE id=?')
    .bind(await fingerprint(['us-issuance',receipt.id])).first())?.round ?? null);
  return {
    lucky:{status:'complete',game:row.game,main_numbers:JSON.parse(row.numbers),
      special_numbers:row.special==null?[]:[row.special],explanations:[],generation_summary:''},
    record:round==null && env.HALL_RETENTION_CAPTURE!=='true'?null:{management:await signHall(env,{kind:'management',id:receipt.id}),round}
  };
}

export async function matchesInitial(receipt,dream,initial) {
  return initial?.status==='ok' && await fingerprint([dream,initial])===receipt.hash;
}

// The existing ledger requires an entitlement row even for non-ad issuances.
function freeEntitlement(db,receipt) {
  return db.prepare('INSERT OR IGNORE INTO hall_rewards (session_id,provider_event,verified_at) VALUES (?,?,?)')
    .bind(receipt.id,'free-reading:'+receipt.id,receipt.date);
}

export async function recordOtherGame(env,receipt,game,lucky,now=new Date(),archive,{free=false,choice,onSummaryWrite,anonymous=archive?.anonymous}={}) {
  const db=env.HALL_DB;
  const target=usHallTarget(game,now);
  if (!target) return false;
  const claim=db.prepare(`INSERT OR IGNORE INTO hall_reveals SELECT session_id,?,?,?,?
    FROM hall_rewards WHERE session_id=? AND NOT EXISTS (SELECT 1 FROM hall_consumed WHERE session_id=?)
    AND ? > strftime('%Y-%m-%dT%H:%M:%fZ','now')`)
    .bind(game,JSON.stringify(lucky.main_numbers),lucky.special_numbers[0]??null,receipt.expires,
      receipt.id,receipt.id,target.cutoff);
  const spend=db.prepare(`INSERT OR IGNORE INTO hall_consumed SELECT session_id FROM hall_reveals WHERE session_id=?`).bind(receipt.id);
  // The US issuance ID is a stable, pseudonymous reference to the signed reading.
  const id=await fingerprint(['us-issuance',receipt.id]);
  const audit=db.prepare(`INSERT INTO service_hall_us_issuances (id,game,round,cutoff,numbers,special,revealed_at)
    SELECT ?,r.game,?,?,r.numbers,r.special,? FROM hall_reveals r
    WHERE r.session_id=? AND r.game=? AND (?=1 OR ? > strftime('%Y-%m-%dT%H:%M:%fZ','now'))
      AND NOT EXISTS (SELECT 1 FROM hall_consumed WHERE session_id=?)`)
    .bind(id,target.round,target.cutoff,iso(now),receipt.id,game,free?1:0,target.cutoff,receipt.id);
  try {
    const payload=archive ? [privatePayload(db,{...archive,id,receipt,game,lucky})] : [];
    const statements=[...(free ? [freeEntitlement(db,receipt)] : []),claim,audit,...payload];
    const summaryIndex=statements.length;
    if (choice) statements.push(await stageChoice(db,id,game,receipt,choice));
    if (anonymous) statements.push(...await enrollAnonymous(db,id,game,receipt.id,anonymous));
    const results=await db.batch([...statements,spend]);
    const issued=results[free ? 1 : 0].meta.changes===1;
    if (issued && choice) onSummaryWrite?.(results[summaryIndex].meta.changes===1);
    return issued;
  } catch (error) {
    // Older environments can continue serving reveals until the additive migration arrives.
    if (free || !String(error).includes('no such table: service_hall_us_issuances')) throw error;
    const [result]=await db.batch([claim,spend]);
    return result.meta.changes===1;
  }
}

export async function recordEntry(env,{receipt,target,dream,initial,consent,publicationScope,report,generatedAt,now,archive=false,choice,onSummaryWrite,anonymous=false,free=false}) {
  const db = env.HALL_DB;
  const lucky = report.lucky_numbers;
  const revealed = iso(now);
  if (revealed>=target.cutoff) return null;
  if (!free && (consent || archive) && !await matchesInitial(receipt,dream,initial)) return null;
  const entryId = crypto.randomUUID();
  const management = await signHall(env,{kind:'management',id:receipt.id});
  const statements = [
    ...(free ? [freeEntitlement(db,receipt)] : []),
    db.prepare(`INSERT INTO hall_entries
      (id,session_id,game,round,cutoff,numbers,generated_at,revealed_at,interpretation_at,algorithm_version,
       literature_version,reward_verified,consent_at)
      SELECT ?,session_id,'lotto645',?,?,?,?,?,?,?,'none',1,?
      FROM hall_rewards WHERE session_id=? AND NOT EXISTS (SELECT 1 FROM hall_consumed WHERE session_id=?)
      AND ? > strftime('%Y-%m-%dT%H:%M:%fZ','now') AND NOT EXISTS (
        SELECT 1 FROM hall_draws WHERE game='lotto645' AND round=?
      ) ON CONFLICT(session_id) DO NOTHING`)
      .bind(entryId,target.round,target.cutoff,JSON.stringify(lucky.main_numbers),generatedAt,revealed,
        receipt.date,free?'mongmong_free_v1':'mongmong_v4.1_luna',consent?revealed:null,receipt.id,receipt.id,target.cutoff,target.round)
  ];
  statements.push(db.prepare(`INSERT INTO hall_reveals
    SELECT session_id,game,numbers,NULL,? FROM hall_entries WHERE id=?`).bind(receipt.expires,entryId));
  if (archive) statements.push(privatePayload(db,{id:entryId,receipt,game:'lotto645',dream,initial,lucky}));
  const summaryIndex=statements.length;
  if (choice) statements.push(await stageChoice(db,entryId,'lotto645',receipt,choice));
  if (anonymous) statements.push(...await enrollAnonymous(db,entryId,'lotto645',receipt.id,anonymous));
  if (consent) statements.push(db.prepare(`INSERT INTO hall_stories (entry_id,version,dream,report,reasons,publication_scope)
    SELECT id,?,?,?,?,? FROM hall_entries WHERE id=?`)
    .bind(disclosureVersion,dream,JSON.stringify(initial),JSON.stringify(lucky.explanations),publicationScope==='full'?'full':'summary',entryId));
  const result = await db.batch(statements);
  if (result[free ? 1 : 0].meta.changes!==1) return null;
  if (choice) onSummaryWrite?.(result[summaryIndex].meta.changes===1);
  return {management,round:target.round};
}

export async function syncKorea(db,now=new Date(),fetcher=fetch,latestDraws) {
  const latest = latestDraws ?? await lotto645.load({id:'lotto645',fetcher});
  const draws = new Map();
  for (const draw of latest) draws.set(Number(draw.id),draw);
  if (latestDraws === undefined) {
    const pending = await db.prepare(`SELECT DISTINCT e.round FROM hall_entries e
      LEFT JOIN hall_draws d ON e.game=d.game AND e.round=d.round
      WHERE e.game='lotto645' AND d.round IS NULL AND e.round < ?
      ORDER BY e.round LIMIT 12`).bind(Math.max(...draws.keys())).all();
    for (const {round} of pending.results) {
      if (draws.has(round)) continue;
      const before = iso(new Date(first+(round-1)*week+86400000)).slice(0,10);
      try {
        const historical = await lotto645.load({id:'lotto645',before,fetcher});
        for (const draw of historical) if (!draws.has(Number(draw.id))) draws.set(Number(draw.id),draw);
      } catch {
        console.warn('Official history unavailable for Lotto 6/45 round',round);
      }
    }
  } else {
    // The service draw queue rotates attempted rounds, so one unavailable historical
    // result cannot hold up every round after it.
    const {results}=await db.prepare(`SELECT v.round,v.cutoff,v.numbers,v.bonus
      FROM service_hall_verified_draws v
      WHERE v.game='lotto645' AND v.numbers IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM hall_draws d WHERE d.game=v.game AND d.round=v.round)
        AND ${validNumberArray('v.numbers',6,45)}
        AND v.bonus BETWEEN 1 AND 45
      ORDER BY v.round LIMIT 21`).all();
    for (const row of results) {
      const date=row.cutoff.slice(0,10);
      const numbers=JSON.parse(row.numbers);
      if (row.round===roundFor(date) && row.cutoff===cutoff(date) && !draws.has(row.round) &&
          validNumbers([row.bonus],1,45) && !numbers.includes(row.bonus)) {
        draws.set(row.round,{id:row.round,date,numbers,special:row.bonus});
      }
    }
  }
  const published = [...draws.values()].filter(draw=>iso(now)>=draw.date+'T11:35:00.000Z');
  if (!published.length && latestDraws === undefined) throw Error('No confirmed draws');
  if (published.length) await db.batch(published.map(draw=>db.prepare(`INSERT INTO hall_draws (game,round,date,cutoff,numbers,bonus,observed_at)
      VALUES ('lotto645',?,?,?,?,?,?) ON CONFLICT(game,round) DO NOTHING`)
      .bind(Number(draw.id),draw.date,cutoff(draw.date),JSON.stringify(draw.numbers),draw.special,iso(now))));
  const entries = await db.prepare(`SELECT e.*, d.date, d.numbers AS winning, d.bonus
    FROM hall_entries e JOIN hall_draws d ON e.game=d.game AND e.round=d.round AND e.cutoff=d.cutoff
    WHERE e.game='lotto645' AND NOT EXISTS (SELECT 1 FROM hall_outcomes o WHERE o.entry_id=e.id)
      AND ${validNumberArray('e.numbers',6,45)}
      AND ${validNumberArray('d.numbers',6,45)}
      AND typeof(d.bonus)='integer' AND d.bonus BETWEEN 1 AND 45
      AND NOT EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(d.numbers) THEN d.numbers ELSE '[]' END) WHERE value=d.bonus)
    ORDER BY e.round,e.id LIMIT 250`).all();
  const statements = [];
  for (const entry of entries.results) {
    const match = compare(games.lotto645,{game:entry.game,drawId:String(entry.round),createdAt:entry.generated_at,
      numbers:JSON.parse(entry.numbers)}, {game:entry.game,id:String(entry.round),date:entry.date,
      cutoff:entry.cutoff,numbers:JSON.parse(entry.winning),special:entry.bonus});
    if (match?.tier) statements.push(db.prepare(`INSERT OR IGNORE INTO hall_matches
      (entry_id,tier,matched,bonus_matched) SELECT id,?,?,? FROM hall_entries WHERE id=?`)
      .bind(match.tier,JSON.stringify(match.matched),Number(match.tier===2),entry.id));
    if (!match) continue;
    statements.push(db.prepare('INSERT OR IGNORE INTO hall_outcomes SELECT id FROM hall_entries WHERE id=?').bind(entry.id));
  }
  for (let index=0;index<statements.length;index+=40) await db.batch(statements.slice(index,index+40));
  if (!published.length) return;
  await db.prepare(`INSERT INTO hall_sync VALUES ('lotto645',?)
    ON CONFLICT(game) DO UPDATE SET synced_at=MAX(synced_at,excluded.synced_at)`).bind(iso(now)).run();
}
