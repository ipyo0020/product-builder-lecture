import {siteOrigin} from '../app/site.js';

const cookieName='__Host-mongmong-pickle';
const lifetime=3600;
const secondsPerDay=86400;
const keyPattern=/^[a-f0-9]{64}$/;
const encoder=new TextEncoder();
const time=()=>Math.floor(Date.now()/1000);

function credential(request,env,now) {
  if (new URL(request.url).origin!==siteOrigin || !env.MONGMONG_SESSION_SECRET || !env.HALL_DB) return null;
  // Keep the key and its expiry in one Cloudflare Secret so rotation is atomic.
  const [key,expiry,extra]=(env.PICKLE_CREDENTIAL ?? '').split('.');
  if (extra!==undefined || !keyPattern.test(key) || !/^\d{10}$/.test(expiry) || Number(expiry)<=now) return null;
  return {key,expiry:Number(expiry)};
}

const hmac=(secret,usage)=>crypto.subtle.importKey('raw',encoder.encode(secret),
  {name:'HMAC',hash:'SHA-256'},false,[usage]);
const hex=bytes=>Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
const unhex=value=>Uint8Array.from(value.match(/../g),byte=>Number.parseInt(byte,16));
const message=(config,payload)=>encoder.encode('pickle:cookie:'+config.key+':'+config.expiry+':'+payload);

export async function authenticatePickle(request,env,key,now=time()) {
  const config=credential(request,env,now);
  if (!config || !keyPattern.test(key)) return null;
  const challenge=encoder.encode('pickle:login');
  const proof=await crypto.subtle.sign('HMAC',await hmac(config.key,'sign'),challenge);
  if (!await crypto.subtle.verify('HMAC',await hmac(key,'verify'),proof,challenge)) return null;
  const expiry=Math.min(now+lifetime,config.expiry);
  const payload=crypto.randomUUID()+'.'+expiry;
  const signature=await crypto.subtle.sign('HMAC',await hmac(env.MONGMONG_SESSION_SECRET,'sign'),message(config,payload));
  return `${cookieName}=${payload}.${hex(signature)}; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=${expiry-now}`;
}

export async function getPickleSession(request,env,now=time()) {
  const token=(request.headers?.get('Cookie')??'').split(';').map(part=>part.trim())
    .find(part=>part.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  if (!token) return null;
  const config=credential(request,env,now);
  if (!config) return null;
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
