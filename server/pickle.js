import {siteOrigin} from '../app/site.js';

const cookieName='__Host-mongmong-pickle';
const secondsPerDay=86400;
const lifetime=secondsPerDay;
const credentialLifetime=365*secondsPerDay;
const keyPattern=/^[a-f0-9]{64}$/;
const encoder=new TextEncoder();
const time=()=>Math.floor(Date.now()/1000);

function credential(request,env,now) {
  if (new URL(request.url).origin!==siteOrigin) return {reason:'host'};
  if (!env.MONGMONG_SESSION_SECRET || !env.HALL_DB) return {reason:'missing_binding'};
  if (!env.PICKLE_CREDENTIAL) return {reason:'missing_credential'};
  const [key,expiry,extra]=env.PICKLE_CREDENTIAL.split('.');
  const expiresAt=Number(expiry);
  if (extra!==undefined || !keyPattern.test(key) || !/^\d{10}$/.test(expiry) ||
      expiresAt>now+credentialLifetime) return {reason:'invalid_credential_config'};
  if (expiresAt<=now) return {reason:'expired_credential'};
  return {key,expiry:expiresAt};
}

const hmac=(secret,usage)=>crypto.subtle.importKey('raw',encoder.encode(secret),
  {name:'HMAC',hash:'SHA-256'},false,[usage]);
const hex=bytes=>Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
const unhex=value=>Uint8Array.from(value.match(/../g),byte=>Number.parseInt(byte,16));
const message=(config,payload)=>encoder.encode('pickle:cookie:'+config.key+':'+config.expiry+':'+payload);

export async function authenticatePickle(request,env,key,now=time()) {
  const config=credential(request,env,now);
  if (config.reason) return config;
  if (typeof key!=='string' || !keyPattern.test(key)) return {reason:'invalid_key_format'};
  const challenge=encoder.encode('pickle:login');
  const proof=await crypto.subtle.sign('HMAC',await hmac(config.key,'sign'),challenge);
  if (!await crypto.subtle.verify('HMAC',await hmac(key,'verify'),proof,challenge)) return {reason:'key_mismatch'};
  const expiry=Math.min(now+lifetime,config.expiry);
  const payload=crypto.randomUUID()+'.'+expiry;
  const signature=await crypto.subtle.sign('HMAC',await hmac(env.MONGMONG_SESSION_SECRET,'sign'),message(config,payload));
  return {cookie:`${cookieName}=${payload}.${hex(signature)}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${expiry-now}`};
}

export async function getPickleSession(request,env,now=time()) {
  const token=(request.headers?.get('Cookie')??'').split(';').map(part=>part.trim())
    .find(part=>part.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  if (!token) return null;
  const config=credential(request,env,now);
  if (config.reason) return null;
  const [id,expiry,signature,extra]=token.split('.');
  if (extra!==undefined || !/^[a-f0-9-]{36}$/.test(id) || !/^\d{10}$/.test(expiry) ||
      Number(expiry)<=now || Number(expiry)>Math.min(now+lifetime,config.expiry) || !keyPattern.test(signature)) return null;
  const valid=await crypto.subtle.verify('HMAC',await hmac(env.MONGMONG_SESSION_SECRET,'verify'),
    unhex(signature),message(config,id+'.'+expiry));
  return valid ? {id:'pickle:'+id,expiry:Number(expiry)} : null;
}

export async function allowPickleReading(db,now=time()) {
  const day=Math.floor(now/secondsPerDay);
  const result=await db.prepare(`INSERT INTO security_rate VALUES ('pickle:dream','pickle',?,?,1)
    ON CONFLICT(scope,subject,bucket) DO UPDATE SET hits=hits+1 WHERE hits<30`)
    .bind(day,(day+1)*secondsPerDay).run();
  return result.meta.changes===1;
}
