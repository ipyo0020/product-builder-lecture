import {authorized} from '../security.js';
import {readJson} from '../../../server/security.js';

export async function onRequestPost({request,env}) {
  if (!await authorized(request,env) || request.headers.get('Origin')!==new URL(request.url).origin) {
    return new Response(null,{status:403});
  }
  const body=await readJson(request,1024).catch(()=>null);
  if (!/^[0-9a-f-]{36}$/.test(body?.id??'')) return new Response(null,{status:400});
  const result=await env.HALL_DB.prepare(`UPDATE hall_anonymous_publications
    SET state='hidden',theme=NULL,claim=NULL,lease_until=NULL WHERE public_id=?`).bind(body.id).run();
  if (!result.meta.changes && await env.HALL_DB.prepare("SELECT 1 FROM sqlite_master WHERE name='hall_story_choices'").first()) {
    const removed=await env.HALL_DB.prepare('DELETE FROM hall_story_choices WHERE public_id=?').bind(body.id).run();
    if (removed.meta.changes) return new Response(null,{status:204,headers:{'Cache-Control':'no-store'}});
  }
  return new Response(null,{status:result.meta.changes ? 204 : 404,headers:{'Cache-Control':'no-store'}});
}
