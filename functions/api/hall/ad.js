import {ownedReceipt,ready,rewardedAdsConfigured} from '../../../server/hall.js';
import {allowRate,getSession,readJson,recordSignal,securityConfigured} from '../../../server/security.js';
import {getPickleSession} from '../../../server/pickle.js';

const json=(data,status)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export async function onRequestPost({request,env}) {
  if (!securityConfigured(env) || !rewardedAdsConfigured(env) || !await ready(env)) return json({error:'disabled'},503);
  if (request.headers.get('Origin')!==new URL(request.url).origin) return json({error:'origin'},403);
  if (await getPickleSession(request,env)) return json({error:'disabled'},403);
  const session=await getSession(request,env);
  if (!session) return json({error:'session'},403);
  if (!await allowRate(request,env,session,'ad')) {
    await recordSignal(env.HALL_DB,'ad_rate_limited');
    return json({error:'rate_limited'},429);
  }
  const body=await readJson(request,4500).catch(()=>null);
  const receipt=await ownedReceipt(env,body?.receipt,session,new Date());
  if (!receipt) return json({error:'invalid'},403);

  const db=env.HALL_DB;
  const now=Math.floor(Date.now()/1000);
  if (await db.prepare('SELECT 1 FROM hall_rewards WHERE session_id=?').bind(receipt.id).first()) {
    return json({verified:true},200);
  }
  const permitId=crypto.randomUUID();
  const result=await db.prepare(`INSERT INTO security_ad_permits VALUES (?,?,?,?)
    ON CONFLICT(dream_id) DO UPDATE SET permit_id=excluded.permit_id,expires=excluded.expires
    WHERE security_ad_permits.expires<=? AND NOT EXISTS (SELECT 1 FROM hall_rewards WHERE session_id=?)`)
    .bind(receipt.id,session.id,permitId,Math.min(now+900,session.expiry),now,receipt.id).run();
  return result.meta.changes===1 ? json({permitId},200) : json({error:'ad_pending'},409);
}

export async function onRequestDelete({request,env}) {
  if (!securityConfigured(env) || request.headers.get('Origin')!==new URL(request.url).origin) return json({error:'origin'},403);
  if (await getPickleSession(request,env)) return json({error:'disabled'},403);
  const session=await getSession(request,env);
  if (!session) return json({error:'session'},403);
  const body=await readJson(request,4500).catch(()=>null);
  const receipt=await ownedReceipt(env,body?.receipt,session,new Date());
  if (!receipt || typeof body.permitId!=='string') return json({error:'invalid'},403);
  if (!await allowRate(request,env,session,'ad')) return json({error:'rate_limited'},429);
  await env.HALL_DB.prepare(`DELETE FROM security_ad_permits WHERE dream_id=? AND session_id=? AND permit_id=?
    AND NOT EXISTS (SELECT 1 FROM hall_rewards WHERE session_id=?)`).bind(receipt.id,session.id,body.permitId,receipt.id).run();
  return json({ok:true},200);
}
