import {squareCardMaxEncodedBytes} from '../../app/dream-square-card-limits.js';
import {squareCardIsSafe} from '../../server/dream-square-image.js';
import {allowSquareRate,getSession,readJson,securityConfigured,verifyTurnstile} from '../../server/security.js';
import {avatars,clean,deletedPostSql,idPattern,pageSize,pngResponse,squareKey,cleanCard,needsSquareReview,visible} from '../../server/dream-square.js';

const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
const reasons=new Set(['privacy','abuse','spam','other']);
const validId=id=>typeof id==='string' && idPattern.test(id);

export async function onRequestGet({request,env}) {
  if (!env.HALL_DB) return json({error:'unavailable'},503);
  const query=new URL(request.url).searchParams;
  const image=query.get('image');
  const db=env.HALL_DB;
  try {
    if(image){
      if(!validId(image))return json({error:'invalid'},400);
      const item=await db.prepare(`SELECT image_png FROM dream_square_posts p WHERE id=? AND ${visible}`).bind(image).first();
      return item?.image_png ? pngResponse(item.image_png) : json({error:'missing'},404);
    }
    const lang=query.get('lang');
    const sort=query.get('sort')??'latest';
    const parent=query.get('parent')||null;
    const filter=query.get('filter')??'all';
    const page=Number(query.get('page')??'0');
    if(!['ko','en'].includes(lang) || !['latest','popular'].includes(sort) ||
       (parent && !validId(parent)) || !['all','card','story'].includes(filter) || (parent && filter!=='all') || !Number.isInteger(page) || page<0 || page>1000) return json({error:'invalid'},400);
    const session=await getSession(request,env);
    const actor=session ? await squareKey(env.MONGMONG_SESSION_SECRET,session.id) : '';
    const order=sort==='popular'?'likes DESC, p.created_at DESC, p.id DESC':'p.created_at DESC, p.id DESC';
    const mode=filter==='card'?' AND p.image_png IS NOT NULL':filter==='story'?' AND p.image_png IS NULL':'';
    const where=`FROM dream_square_posts p WHERE lang=? AND parent IS ? AND ${visible}`;
    const [rows,counts]=await db.batch([
      db.prepare(`SELECT id,nickname,avatar,body,substr(created_at,1,10) AS created_at,
        substr(created_at,1,16)||':00Z' AS posted_at,likes,
        author_key=? AS mine,image_png IS NOT NULL AS image,
        EXISTS(SELECT 1 FROM dream_square_likes l WHERE l.post=p.id AND l.actor=?) AS liked,
        (SELECT COUNT(*) FROM dream_square_posts r WHERE r.parent=p.id AND r.status='public') AS replies
        ${where}${mode} ORDER BY ${order} LIMIT ? OFFSET ?`)
        .bind(actor,actor,lang,parent,pageSize,page*pageSize),
      db.prepare(`SELECT COUNT(*) AS total,
        COUNT(*) FILTER (WHERE ?='all' OR (?='card' AND p.image_png IS NOT NULL)
          OR (?='story' AND p.image_png IS NULL)) AS filtered ${where}`).bind(filter,filter,filter,lang,parent)
    ]);
    const {total,filtered}=counts.results[0];
    const canWrite=securityConfigured(env);
    return json({items:rows.results,total,filtered,pageSize,hasMore:(page+1)*pageSize<filtered,
      sitekey:canWrite?env.TURNSTILE_SITE_KEY:null});
  }catch{return json({error:'unavailable'},503);}
}

export async function onRequestPost(context) {
  return squareWrite(context);
}

export async function squareWrite({request,env},turnstileFetcher=fetch,imageFetcher=fetch) {
  if(!securityConfigured(env))return json({error:'unavailable'},503);
  if(request.headers.get('Origin')!==new URL(request.url).origin)return json({error:'origin'},403);
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??''))return json({error:'invalid'},415);
  const session=await getSession(request,env);
  if(!session)return json({error:'session'},403);
  const action=new URL(request.url).searchParams.get('action');
  if(!['post','like','report','delete'].includes(action))return json({error:'invalid'},400);
  const db=env.HALL_DB;
  try{
    if(!await allowSquareRate(request,env,session,action==='post'))return json({error:'rate'},429);
    const input=await readJson(request,action==='post'?squareCardMaxEncodedBytes+7_000:2048).catch(()=>null);
    if(!input)return json({error:'invalid'},400);
    const actor=await squareKey(env.MONGMONG_SESSION_SECRET,session.id);
    const now=new Date().toISOString();
    if(action==='post'){
      const nickname=clean(input.nickname,24);
      const image=input.image?cleanCard(input.image):null;
      const cardOnly=!input.parent && image && input.body==='';
      const body=cardOnly?'':clean(input.body,500);
      if(input.consent!==true || !['ko','en'].includes(input.lang) || !Object.hasOwn(avatars,input.avatar) ||
         (input.parent!=null && !validId(input.parent)) || (input.image && !image))return json({error:'invalid'},400);
      if(!nickname || body===null || nickname.includes('\n'))return json({error:'filtered'},400);
      if(!await verifyTurnstile(request,env,input.token,'dream_square_post',turnstileFetcher))return json({error:'turnstile'},403);
      const id=crypto.randomUUID();
      const deleteCode=crypto.randomUUID();
      const digest=await squareKey(env.MONGMONG_SESSION_SECRET,deleteCode);
      const parent=input.parent??null;
      const review=Number(needsSquareReview(nickname,body) ||
        (Boolean(image) && (input.imageScanConsent!==true || !await squareCardIsSafe(env,image,imageFetcher))));
      const recent=new Date(Date.parse(now)-10*60_000).toISOString();
      const saved=await db.prepare(`INSERT INTO dream_square_posts
        (id,lang,parent,author_key,delete_key,nickname,avatar,body,image_png,created_at,status)
        SELECT ?,?,?,?,?,?,?,?,?,?,
          CASE WHEN ? OR EXISTS (
            SELECT 1 FROM dream_square_posts
            WHERE lang=? AND parent IS ? AND status IN ('pending','public') AND created_at>=?
              AND author_key=? AND body=? AND (body<>'' OR image_png=?)
          ) THEN 'pending' ELSE 'public' END
        WHERE ? IS NULL OR EXISTS
        (SELECT 1 FROM dream_square_posts WHERE id=? AND lang=? AND parent IS NULL AND status='public')
        RETURNING status`)
        .bind(id,input.lang,parent,actor,digest,nickname,input.avatar,body,image,now,
          review,input.lang,parent,recent,actor,body,image,parent,parent,input.lang).first();
      if(!saved)return json({error:'missing'},404);
      const item=saved.status==='public'?{
        id,nickname,avatar:input.avatar,body,created_at:now.slice(0,10),posted_at:now.slice(0,16)+':00Z',likes:0,mine:1,image:Number(Boolean(image)),liked:0,replies:0
      }:undefined;
      return json({id,deleteCode,status:saved.status,item},201);
    }
    if(!validId(input.id))return json({error:'invalid'},400);
    if(action==='delete'){
      const digest=validId(input.code)?await squareKey(env.MONGMONG_SESSION_SECRET,input.code):'';
      const result=await db.prepare(deletedPostSql+' AND id=? AND (author_key=? OR delete_key=?)').bind(input.id,actor,digest).run();
      return result.meta.changes ? json({ok:true}) : json({error:'missing'},404);
    }
    if(action==='like'){
      if(typeof input.set!=='boolean')return json({error:'invalid'},400);
      const change=input.set
        ? db.prepare(`INSERT OR IGNORE INTO dream_square_likes SELECT id,? FROM dream_square_posts p WHERE id=? AND ${visible}`).bind(actor,input.id)
        : db.prepare('DELETE FROM dream_square_likes WHERE post=? AND actor=?').bind(input.id,actor);
      const [,state]=await db.batch([change,db.prepare(`SELECT likes, EXISTS(SELECT 1 FROM dream_square_likes
        WHERE post=p.id AND actor=?) AS liked FROM dream_square_posts p WHERE id=? AND ${visible}`).bind(actor,input.id)]);
      return state.results.length ? json(state.results[0]) : json({error:'missing'},404);
    }
    if(!reasons.has(input.reason))return json({error:'invalid'},400);
    const report=await db.prepare(`INSERT INTO dream_square_reports (post,actor,reason,created_at)
      SELECT id,?,?,? FROM dream_square_posts p WHERE id=? AND ${visible}
      ON CONFLICT(post,actor) DO UPDATE SET reason=CASE
        WHEN excluded.reason='privacy' THEN excluded.reason ELSE dream_square_reports.reason END
      RETURNING post`).bind(actor,input.reason,now,input.id).first();
    return report ? json({ok:true}) : json({error:'missing'},404);
  }catch{return json({error:'unavailable'},503);}
}
