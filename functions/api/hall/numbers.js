import {getPickleSession} from '../../../server/pickle.js';
import {ownedReceipt,savedReveal} from '../../../server/hall.js';
import {allowRate,getSession,readJson,securityConfigured} from '../../../server/security.js';

const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});

export async function onRequestPost({request,env}) {
  if (!securityConfigured(env)) return json({error:'disabled'},503);
  if (request.headers.get('Origin')!==new URL(request.url).origin) return json({error:'origin'},403);
  const session=await getPickleSession(request,env) ?? await getSession(request,env);
  if (!session) return json({error:'session'},403);
  if (!await allowRate(request,env,session,'dream')) return json({error:'rate_limited'},429);
  const body=await readJson(request,4500).catch(()=>null);
  const now=new Date();
  const receipt=await ownedReceipt(env,body?.receipt,session,now);
  const saved=await savedReveal(env,receipt,now);
  return saved ? json(saved) : json({error:'missing'},404);
}
