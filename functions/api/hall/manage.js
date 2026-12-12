import {isReport} from '../../../server/dream/report.js';
import {ownerKey,hideAnonymousByOwner} from '../../../server/hall-anonymous.js';
import {configured,freeNumbersConfigured,verifyHall} from '../../../server/hall.js';

const json = (data,status) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export async function onRequestPost({request,env}) {
  if (!freeNumbersConfigured(env)) return json({error:'disabled'},503);
  if (request.headers.get('Origin')!==new URL(request.url).origin) return json({error:'origin'},403);
  const body = await request.json().catch(()=>null);
  const action = body?.action;
  const token = await verifyHall(env,body?.code);
  if (token?.kind!=='management' || !['withdraw','delete'].includes(action)) return json({error:'invalid'},400);
  const db = env.HALL_DB;
  const schema=await db.prepare(`SELECT name FROM sqlite_master
    WHERE type='table' AND name IN ('hall_private_payloads','hall_anonymous_publications','hall_story_choices')`).all();
  const tables=new Set(schema.results.map(row=>row.name));
  const privacy=[];
  if (tables.has('hall_story_choices')) privacy.push(db.prepare('DELETE FROM hall_story_choices WHERE owner_key=?').bind(await ownerKey(token.id)));
  if (tables.has('hall_anonymous_publications')) privacy.push(await hideAnonymousByOwner(db,token.id));
  if (tables.has('hall_private_payloads')) {
    privacy.push(db.prepare('DELETE FROM hall_private_payloads WHERE receipt_id=?').bind(token.id));
  }
  const entry = await db.prepare('SELECT id FROM hall_entries WHERE session_id=?').bind(token.id).first();
  if (!entry) {
    if (action==='delete') privacy.push(db.prepare('DELETE FROM hall_reveals WHERE session_id=?').bind(token.id));
    if (privacy.length) await db.batch(privacy);
    return json({ok:true},200);
  }
  const detached='anonymous:'+crypto.randomUUID();
  const at=new Date().toISOString();
  await db.batch([
    ...privacy,
    db.prepare('DELETE FROM hall_stories WHERE entry_id=?').bind(entry.id),
    db.prepare('INSERT OR IGNORE INTO hall_consent_events VALUES (?,?,?)').bind(entry.id,action,at),
    ...(action==='delete' ? [
      db.prepare('DELETE FROM hall_reveals WHERE session_id=?').bind(token.id),
      db.prepare(`INSERT INTO hall_rewards (session_id,provider_event,verified_at)
        SELECT ?,?,? FROM hall_entries WHERE id=? AND session_id=?`).bind(detached,detached,at,entry.id,token.id),
      db.prepare('UPDATE hall_entries SET session_id=?,consent_at=NULL WHERE id=? AND session_id=?')
        .bind(detached,entry.id,token.id)
    ] : [])
  ]);
  return json({ok:true},200);
}

export async function onRequestGet({request,env}) {
  if (!configured(env) || !env.HALL_REVIEW_SECRET ||
      request.headers.get('Authorization')!=='Bearer '+env.HALL_REVIEW_SECRET) return json({error:'unauthorized'},403);
  const records = await env.HALL_DB.prepare(`SELECT s.entry_id,s.dream,s.report,s.reasons,s.publication_scope FROM hall_stories s
    JOIN hall_matches m ON m.entry_id=s.entry_id WHERE s.public_summary IS NULL ORDER BY s.rowid LIMIT 25`).all();
  return json({records:records.results},200);
}

export async function onRequestPut({request,env}) {
  if (!configured(env) || !env.HALL_REVIEW_SECRET ||
      request.headers.get('Authorization')!=='Bearer '+env.HALL_REVIEW_SECRET) return json({error:'unauthorized'},403);
  const body = await request.json().catch(()=>null);
  if (typeof body?.id!=='string' || !['approve','reject'].includes(body.action)) return json({error:'invalid'},400);
  const db = env.HALL_DB;
  if (body.action==='reject') {
    await db.prepare('DELETE FROM hall_stories WHERE entry_id=? AND public_summary IS NULL').bind(body.id).run();
    return json({ok:true},200);
  }
  const summary=body.summary;
  const text=(value,max)=>typeof value==='string' && value.trim() && value.length<=max;
  if (!text(summary?.title,120) || !text(summary?.content,700) || !text(summary?.interpretation,1000) ||
      (summary?.question!=null && !text(summary.question,350))) return json({error:'invalid'},400);
  const publicSummary=JSON.stringify({
    title:summary.title.trim(),question:summary.question?.trim() ?? null,
    content:summary.content.trim(),interpretation:summary.interpretation.trim()
  });
  const pending=await db.prepare('SELECT publication_scope FROM hall_stories WHERE entry_id=? AND public_summary IS NULL')
    .bind(body.id).first();
  if (!pending) return json({ok:false},409);
  const at=new Date().toISOString();
  let statement;
  if (pending.publication_scope==='full') {
    if (!text(body.dream,2000) || !isReport(body.report) || body.report.request_type!=='initial' ||
        !Array.isArray(body.reasons) || body.reasons.length!==6 ||
        !body.reasons.every(reason=>Number.isInteger(reason?.number) &&
          typeof reason.reason==='string' && typeof reason.source_title==='string') ||
        JSON.stringify(body.report).length>45000 || JSON.stringify(body.reasons).length>12000) return json({error:'invalid'},400);
    statement=db.prepare(`UPDATE hall_stories SET dream=?,report=?,reasons=?,public_summary=?,approved_at=?
      WHERE entry_id=? AND public_summary IS NULL AND EXISTS (SELECT 1 FROM hall_matches WHERE entry_id=?)`)
      .bind(body.dream,JSON.stringify(body.report),JSON.stringify(body.reasons),publicSummary,at,body.id,body.id);
  } else {
    statement=db.prepare(`UPDATE hall_stories SET dream='',report='',reasons='',public_summary=?,approved_at=?
      WHERE entry_id=? AND public_summary IS NULL AND EXISTS (SELECT 1 FROM hall_matches WHERE entry_id=?)`)
      .bind(publicSummary,at,body.id,body.id);
  }
  const result=await statement.run();
  return json({ok:result.meta.changes===1},result.meta.changes===1?200:409);
}
