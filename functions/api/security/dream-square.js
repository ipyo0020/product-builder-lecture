import {authorized} from '../security.js';
import {readJson} from '../../../server/security.js';
import {deletedPostSql,idPattern,pngResponse} from '../../../server/dream-square.js';

const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function onRequestGet({request,env}) {
  if(!await authorized(request,env))return json({error:'unauthorized'},403);
  const image=new URL(request.url).searchParams.get('image');
  const db=env.HALL_DB;
  try{
    if(image){
      if(!idPattern.test(image))return json({error:'invalid'},400);
      const item=await db.prepare('SELECT image_png FROM dream_square_posts WHERE id=?').bind(image).first();
      return item?.image_png?pngResponse(item.image_png):json({error:'missing'},404);
    }
    const {results}=await db.prepare(`SELECT id,lang,nickname,body,status,created_at,image_png IS NOT NULL AS image,
      (SELECT COUNT(*) FROM dream_square_reports r WHERE r.post=p.id) AS reports
      FROM dream_square_posts p WHERE status<>'deleted'
      ORDER BY EXISTS(SELECT 1 FROM dream_square_reports r WHERE r.post=p.id AND r.reason='privacy') DESC,
        reports>0 DESC,status='pending' DESC,reports DESC,created_at DESC,id LIMIT 30`).all();
    return json({items:results});
  }catch{return json({error:'unavailable'},503);}
}
export async function onRequestPost({request,env}) {
  if(!await authorized(request,env) || request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'unauthorized'},403);
  const input=await readJson(request,1024).catch(()=>null);
  if(!idPattern.test(input?.id??'') || !['approve','hide','delete'].includes(input.action))return json({error:'invalid'},400);
  const db=env.HALL_DB;
  try{
    const result=input.action==='delete'
      ? await db.prepare(deletedPostSql+' AND id=?').bind(input.id).run()
      : await db.prepare(`UPDATE dream_square_posts AS p SET status=?
          WHERE id=? AND status<>'deleted' AND
          (?='hidden' OR parent IS NULL OR EXISTS (SELECT 1 FROM dream_square_posts root WHERE root.id=p.parent AND root.status='public'))`)
        .bind(input.action==='approve'?'public':'hidden',input.id,input.action==='approve'?'public':'hidden').run();
    return result.meta.changes ? json({ok:true}) : json({error:'conflict'},409);
  }catch{return json({error:'unavailable'},503);}
}
