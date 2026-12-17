import {vapid} from './web-push.js';

// One short-lived, single-use destination. No foreign keys or statistics triggers.
export const setupAdminPush=`CREATE TABLE IF NOT EXISTS admin_push_probe (
 id INTEGER PRIMARY KEY CHECK(id=1), token TEXT NOT NULL, expires INTEGER NOT NULL,
 endpoint TEXT, p256dh TEXT, auth TEXT, title TEXT, body TEXT, state TEXT NOT NULL
)`;

export async function runAdminPush(env,now=Date.now(),sender) {
  const db=env.HALL_DB;
  if (!await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='admin_push_probe'").first()) return;
  await db.prepare('DELETE FROM admin_push_probe WHERE expires<=?').bind(now).run();
  // Claim exactly once, even when scheduled events overlap. Never retry uncertain delivery.
  const row=await db.prepare(`UPDATE admin_push_probe SET state='sending'
    WHERE id=1 AND state='queued' AND expires>?
    AND (SELECT enabled FROM push_control WHERE id=1)=0
    AND NOT EXISTS(SELECT 1 FROM push_devices WHERE endpoint=admin_push_probe.endpoint)
    RETURNING *`).bind(now).first();
  if (!row) return;
  let state='failed';
  try {
    const send=sender??await vapid(env);
    const code=await send(row,{title:'[관리자 테스트] '+row.title,body:row.body,locale:'ko',
      tag:'admin-'+row.token.slice(0,20)},300);
    if (code>=200 && code<300) state='accepted';
  } finally {
    await db.prepare(`UPDATE admin_push_probe SET state=?,endpoint=NULL,p256dh=NULL,auth=NULL,title=NULL,body=NULL
      WHERE token=? AND state='sending'`).bind(state,row.token).run();
  }
}
