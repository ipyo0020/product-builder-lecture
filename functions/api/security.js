import {getSettings,readJson,settingsFields,utcToday} from '../../server/security.js';

const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function authorized(request,env) {
  if (!env.HALL_DB || !env.SECURITY_ADMIN_SECRET) return false;
  const header=request.headers.get('Authorization')??'';
  const [expected,actual]=await Promise.all(
    ['Bearer '+env.SECURITY_ADMIN_SECRET,header].map(value=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)))
  );
  const expectedBytes=new Uint8Array(expected);
  return new Uint8Array(actual).reduce((diff,value,index)=>diff | (value^expectedBytes[index]),0)===0;
}

export async function onRequestGet({request,env}) {
  if (!await authorized(request,env)) return json({error:'unauthorized'},403);
  const day=utcToday();
  const [settings,usage,signals]=await Promise.all([
    getSettings(env.HALL_DB),
    env.HALL_DB.prepare('SELECT requests,microusd FROM security_usage WHERE day=?').bind(day).first(),
    env.HALL_DB.prepare('SELECT kind,hits FROM security_signals WHERE day=? ORDER BY kind').bind(day).all()
  ]);
  return json({settings,usage:usage??{requests:0,microusd:0},signals:signals.results,day});
}

export async function onRequestPut({request,env}) {
  if (!await authorized(request,env)) return json({error:'unauthorized'},403);
  if (request.headers.get('Origin')!==new URL(request.url).origin) return json({error:'origin'},403);
  const body=await readJson(request,2048).catch(()=>null);
  const fields=Object.keys(settingsFields);
  if (!body || !fields.every(key=>Number.isSafeInteger(body[key]) && body[key]>=0 && body[key]<=settingsFields[key])) {
    return json({error:'invalid'},400);
  }
  await env.HALL_DB.prepare(`UPDATE security_settings SET ${fields.map(key=>key+'=?').join(',')} WHERE id=1`)
    .bind(...fields.map(key=>body[key])).run();
  return onRequestGet({request,env});
}
