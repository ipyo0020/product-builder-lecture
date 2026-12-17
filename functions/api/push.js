import {authorized} from './security.js';
import {allowRate,getSession,readJson} from '../../server/security.js';
import {cookieName,day,deviceId,hash,linkStatement,nextMorning} from '../../server/push.js';
import {decode,endpoint,receiver} from '../../server/web-push.js';

const json=(value,status=200,headers={})=>Response.json(value,{status,headers:{'Cache-Control':'no-store',...headers}});
const fail=status=>json({error:'unavailable'},status);
const cookie=(token,seconds)=>({'Set-Cookie':cookieName+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+seconds});
async function state(env,id) {
  const db=env.HALL_DB;
  const active=id && await db.prepare('SELECT matches,morning,zone,locale FROM push_devices WHERE id=? AND expires>?').bind(id,Date.now()).first();
  const {enabled}=await db.prepare('SELECT enabled FROM push_control').first();
  let key=null;
  if (enabled) {
    try { await receiver(env.VAPID_PUBLIC_KEY); key=env.VAPID_PUBLIC_KEY; } catch {}
  }
  return {key,active:active??null};
}
export async function onRequestGet({request,env}) {
  try { return json(await state(env,await deviceId(request))); }
  catch { return fail(503); }
}

async function admin(db,action,now) {
  if (['admin-on','admin-off'].includes(action)) {
    await db.prepare('UPDATE push_control SET enabled=?').bind(Number(action==='admin-on')).run();
  }
  return json(await db.prepare(`SELECT enabled,accepted,failed,
    (SELECT count(*) FROM push_devices WHERE expires>? AND (matches OR morning)) active,
    coalesce((SELECT registrations FROM push_daily WHERE day_kst=?),0) today,
    (SELECT count(*) FROM push_jobs WHERE status IN ('pending','sending')) queued FROM push_control`)
    .bind(now,Math.floor((now+9*3600000)/day)).first());
}

export async function onRequestPost({request,env}) {
  if (request.headers.get('Origin')!==new URL(request.url).origin) return fail(403);
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')??'')) return fail(415);
  const data=await readJson(request,8192).catch(()=>null);
  if (typeof data?.action!=='string') return fail(400);
  const {action,matches,morning,locale,zone,subscription,receipt}=data;
  const db=env.HALL_DB;
  const now=Date.now();
  try {
    if (action.startsWith('admin-')) {
      if (!await authorized(request,env)) return fail(403);
      if (['admin-stats','admin-on','admin-off'].includes(action)) return await admin(db,action,now);
    }
    const session=await getSession(request,env);
    if (!session) return fail(403);
    if (!await allowRate(request,env,session,'push')) return fail(429);
    const old=await deviceId(request);
    if (action==='remove') {
      if (old) await db.prepare('DELETE FROM push_devices WHERE id=?').bind(old).run();
      return json({removed:true},200,cookie('',0));
    }
    const {key,active}=await state(env,old);
    if (['test','admin-test','admin-morning'].includes(action)) {
      if (!active || !key) return fail(409);
      const kind=action==='admin-morning'?'test-morning':'test-match';
      await db.prepare(`INSERT OR IGNORE INTO push_jobs(key,device,kind,game,round,tier,due,expires)
        VALUES(?,?,?,'lotto645',1255,5,?,?)`).bind(await hash(old+kind+Math.floor(now/300000)),old,kind,now,now+1800000).run();
      return json({queued:true});
    }
    if (action!=='save' || typeof matches!=='boolean' || typeof morning!=='boolean' ||
        !['ko','en'].includes(locale) || typeof zone!=='string' || zone.length>64 ||
        !/^[A-Za-z0-9_+\/-]+$/.test(zone)) return fail(400);
    if (!key && (!active || matches>active.matches || morning>active.morning)) return fail(503);
    const token=crypto.randomUUID();
    const id=active?old:await hash(token);
    let due,expires=now+365*day;
    try {
      due=nextMorning(zone,now);
      endpoint(subscription.endpoint);
      decode(subscription.keys.auth,16);
      await receiver(subscription.keys.p256dh);
      if (subscription.expirationTime!=null) {
        if (!Number.isSafeInteger(subscription.expirationTime) || subscription.expirationTime<=now) return fail(400);
        expires=Math.min(expires,subscription.expirationTime);
      }
    } catch { return fail(400); }
    const link=matches && receipt ? await linkStatement(env,id,session,receipt,now):null;
    if (matches && receipt && !link) return fail(403);
    const statements=[
      db.prepare('DELETE FROM push_devices WHERE endpoint=? AND expires<=?').bind(subscription.endpoint,now),
      db.prepare(`INSERT INTO push_devices
      (id,endpoint,auth,p256dh,locale,zone,matches,morning,due,created,expires) VALUES(?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET endpoint=excluded.endpoint,auth=excluded.auth,p256dh=excluded.p256dh,
      locale=excluded.locale,zone=excluded.zone,matches=excluded.matches,morning=excluded.morning,
      due=CASE WHEN push_devices.zone=excluded.zone AND push_devices.morning=excluded.morning
        THEN push_devices.due ELSE excluded.due END,expires=excluded.expires`)
      .bind(id,subscription.endpoint,subscription.keys.auth,subscription.keys.p256dh,locale,zone,
        Number(matches),Number(morning),morning?due:null,now,expires)];
    if (link) statements.push(link);
    if (!matches) statements.push(db.prepare('DELETE FROM push_links WHERE device=?').bind(id),
      db.prepare("DELETE FROM push_jobs WHERE device=? AND kind='match'").bind(id));
    if (!morning || active?.zone!==zone) statements.push(db.prepare("DELETE FROM push_jobs WHERE device=? AND kind='morning'").bind(id));
    await db.batch(statements);
    return json({saved:true},200,active?{}:cookie(token,365*86400));
  } catch { return fail(503); }
}
