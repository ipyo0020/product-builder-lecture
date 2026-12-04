import {recordSignal,securityConfigured} from '../../../server/security.js';
import {ready,verify} from '../../../server/hall.js';

const json = (data,status) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export async function onRequestPost({request,env}) {
  if (!securityConfigured(env) || !env.HALL_REWARD_SECRET || !env.HALL_SESSION_SECRET) return json({error:'disabled'},503);
  // The provider adapter verifies the ad server-to-server before signing this callback.
  const event = await verify(env.HALL_REWARD_SECRET,request.headers.get('X-Hall-Reward'));
  const now = new Date().toISOString();
  if (!event) return json({error:'invalid'},403);
  if (!await ready(env)) return json({error:'disabled'},503);
  const receipt = event && await verify(env.HALL_SESSION_SECRET,event.receipt);
  const db=env.HALL_DB;
  if (event?.kind!=='reward' || receipt?.kind!=='dream' || typeof event.eventId!=='string' ||
      !event.eventId.trim() || event.eventId.length>200 || typeof event.permitId!=='string' || event.permitId.length!==36 || receipt.expires<=Math.floor(Date.now()/1000)) {
    await recordSignal(db,'ad_invalid_callback');
    return json({error:'invalid'},403);
  }
  await db.prepare(`INSERT OR IGNORE INTO hall_rewards
    SELECT dream_id,?,? FROM security_ad_permits WHERE dream_id=? AND session_id=? AND permit_id=? AND expires>?`)
    .bind(event.eventId,now,receipt.id,receipt.owner,event.permitId,Math.floor(Date.now()/1000)).run();
  const saved=await db.prepare('SELECT session_id FROM hall_rewards WHERE provider_event=?').bind(event.eventId).first();
  if (saved?.session_id===receipt.id) return json({verified:true},200);
  await recordSignal(db,'ad_rejected_callback');
  return json({error:'conflict'},409);
}
