import {authorized} from './security.js';
import {readJson} from '../../server/security.js';
import {hash} from '../../server/push.js';
import {decode,endpoint,receiver} from '../../server/web-push.js';
import {setupAdminPush} from '../../server/admin-push.js';

const reply=(status,data={})=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const valid=(s,n)=>typeof s==='string' && s.trim() && s.length<=n && !/[\u0000-\u001f\u007f]/.test(s);
export async function onRequestPost({request,env}) {
  if (request.headers.get('Origin')!==new URL(request.url).origin || !await authorized(request,env)) return reply(403);
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')??'')) return reply(415);
  const data=await readJson(request,5120).catch(()=>null);
  const fields={prepare:[],register:['subscription'],send:['token','title','body'],status:['token'],cancel:['token']};
  if (!data || typeof data.action!=='string' || !Object.hasOwn(fields,data.action) ||
      Object.keys(data).some(k=>k!=='action' && !fields[data.action].includes(k))) return reply(400);
  const db=env.HALL_DB,now=Date.now();
  try {
    if ((await db.prepare('SELECT enabled FROM push_control WHERE id=1').first())?.enabled!==0) return reply(409);
    if (data.action==='prepare') {
      await receiver(env.VAPID_PUBLIC_KEY);
      return reply(200,{key:env.VAPID_PUBLIC_KEY});
    }
    if (data.action==='register') {
      const sub=data.subscription;
      try {
        endpoint(sub.endpoint);
        decode(sub.keys.auth,16);
        await receiver(sub.keys.p256dh);
      } catch { return reply(400); }
      const token=crypto.randomUUID();
      await db.prepare(setupAdminPush).run();
      const row=await db.prepare(`INSERT INTO admin_push_probe(id,token,expires,endpoint,p256dh,auth,state)
        SELECT 1,?,?,?,?,?,'ready' WHERE NOT EXISTS(SELECT 1 FROM push_devices WHERE endpoint=?)
        ON CONFLICT(id) DO UPDATE SET token=excluded.token,expires=excluded.expires,endpoint=excluded.endpoint,
          p256dh=excluded.p256dh,auth=excluded.auth,state='ready',title=NULL,body=NULL
        WHERE expires<=? OR state IN ('accepted','failed') RETURNING id`)
        .bind(await hash(token),now+900000,sub.endpoint,sub.keys.p256dh,sub.keys.auth,sub.endpoint,now).first();
      return row?reply(200,{token}):reply(409);
    }
    if (typeof data.token!=='string' || data.token.length!==36) return reply(400);
    const token=await hash(data.token);
    let row;
    if (data.action==='send') {
      if (!valid(data.title,60) || !valid(data.body,240)) return reply(400);
      row=await db.prepare(`UPDATE admin_push_probe SET title=?,body=?,state='queued',expires=?
        WHERE token=? AND state='ready' AND expires>? RETURNING state`)
        .bind(data.title.trim(),data.body.trim(),now+900000,token,now).first();
    } else if (data.action==='cancel') {
      row=await db.prepare("DELETE FROM admin_push_probe WHERE token=? AND state!='sending' RETURNING 'cancelled' AS state").bind(token).first();
    } else {
      row=await db.prepare('SELECT state FROM admin_push_probe WHERE token=? AND expires>?').bind(token,now).first();
    }
    return row?reply(200,row):reply(409);
  } catch { return reply(503); }
}
