const encoder = new TextEncoder();
export const sessionSeconds = 86400;
export const maxOutputTokens = 10000;
const cookieName = '__Host-mongmong';
const time = () => Math.floor(Date.now()/1000);
const utcDay = now => new Date(now*1000).toISOString().slice(0,10);

const hex = bytes => Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
const importKey = (secret,usage) => crypto.subtle.importKey('raw',encoder.encode(secret),
  {name:'HMAC',hash:'SHA-256'},false,[usage]);
async function digest(secret,value) {
  return hex(await crypto.subtle.sign('HMAC',await importKey(secret,'sign'),encoder.encode(value)));
}

export function securityConfigured(env) {
  return Boolean(env.HALL_DB && env.MONGMONG_SESSION_SECRET && env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY);
}

export async function getSession(request,env,now=time()) {
  if (!env.MONGMONG_SESSION_SECRET) return null;
  const token=(request.headers.get('Cookie')??'').split(';').map(part=>part.trim())
    .find(part=>part.startsWith(cookieName+'='))?.slice(cookieName.length+1);
  const [id,expiry,signature,extra]=(token??'').split('.');
  if (extra!==undefined || !/^[a-f0-9-]{36}$/.test(id) || !/^\d{10}$/.test(expiry) ||
      Number(expiry)<=now || Number(expiry)>now+sessionSeconds || !/^[a-f0-9]{64}$/.test(signature)) return null;
  const bytes=Uint8Array.from(signature.match(/../g),value=>Number.parseInt(value,16));
  const valid=await crypto.subtle.verify('HMAC',await importKey(env.MONGMONG_SESSION_SECRET,'verify'),
    bytes,encoder.encode('cookie:'+id+'.'+expiry));
  return valid ? {id,expiry:Number(expiry)} : null;
}

export async function sessionCookie(env,now=time()) {
  const payload=crypto.randomUUID()+'.'+(now+sessionSeconds);
  const signature=await digest(env.MONGMONG_SESSION_SECRET,'cookie:'+payload);
  return `${cookieName}=${payload}.${signature}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${sessionSeconds}`;
}

export const utcToday = () => utcDay(time());
export const settingsFields = {
  daily_requests:1000000,daily_microusd:1000000000,dream_session_minute:120,dream_ip_minute:3000,
  ad_session_ten_minutes:60,ad_ip_ten_minutes:2000
};
export const getSettings = db => db.prepare('SELECT * FROM security_settings WHERE id=1').first();

export async function allowRate(request,env,session,kind,now=time()) {
  const db=env.HALL_DB;
  const ad=kind==='ad';
  const windowSeconds=ad?600:60;
  const bucket=Math.floor(now/windowSeconds);
  // On Pages this header is supplied by Cloudflare. An unknown address shares a conservative bucket.
  const ip=request.headers.get('CF-Connecting-IP') || 'unknown';
  const ipKey=await digest(env.MONGMONG_SESSION_SECRET,'ip:'+utcDay(now)+':'+ip);
  const ipField=ad?'ad_ip_ten_minutes':'dream_ip_minute';
  const sessionField=ad?'ad_session_ten_minutes':'dream_session_minute';
  const expires=(bucket+1)*windowSeconds;
  const ipScope=kind+':ip';
  const ipAttempt=db.prepare(`INSERT INTO security_rate VALUES (?,?,?,?,1)
    ON CONFLICT(scope,subject,bucket) DO UPDATE SET hits=hits+1
    WHERE hits<=(SELECT ${ipField} FROM security_settings WHERE id=1)
    RETURNING hits`).bind(ipScope,ipKey,bucket,expires);
  const sessionAttempt=db.prepare(`INSERT INTO security_rate
    SELECT ?,?,?,?,1 FROM security_settings s JOIN security_rate r
      ON r.scope=? AND r.subject=? AND r.bucket=? WHERE s.id=1 AND r.hits<=s.${ipField}
    ON CONFLICT(scope,subject,bucket) DO UPDATE SET hits=hits+1
    WHERE hits<=(SELECT ${sessionField} FROM security_settings WHERE id=1)
    RETURNING hits`).bind(kind+':session',session.id,bucket,expires,ipScope,ipKey,bucket);
  const [,sessionCount,settings]=await db.batch([
    ipAttempt,sessionAttempt,db.prepare(`SELECT ${sessionField} AS maximum FROM security_settings WHERE id=1`)
  ]);
  const hits=sessionCount.results[0]?.hits;
  return hits!==undefined && hits<=settings.results[0].maximum;
}

export async function claimJob(env,session,input,now=time()) {
  const db=env.HALL_DB;
  const fingerprint=await digest(env.MONGMONG_SESSION_SECRET,'request:'+session.id+':'+JSON.stringify(input));
  const id=crypto.randomUUID();
  const [,,result]=await db.batch([
    db.prepare('DELETE FROM security_jobs WHERE session_id=? AND expires<=?').bind(session.id,now),
    db.prepare('DELETE FROM security_jobs WHERE session_id=? AND finished=0 AND lock_until<=?').bind(session.id,now),
    db.prepare(`INSERT OR IGNORE INTO security_jobs (id,session_id,fingerprint,lock_until,expires)
      SELECT ?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM security_jobs WHERE session_id=? AND finished=0)`)
      .bind(id,session.id,fingerprint,now+120,session.expiry,session.id)
  ]);
  return result.meta.changes===1 ? id : null;
}

export async function finishJob(db,id,success,countReading=false) {
  if (!success) {
    await db.prepare('DELETE FROM security_jobs WHERE id=?').bind(id).run();
    return;
  }
  const finish=db.prepare('UPDATE security_jobs SET finished=1 WHERE id=?').bind(id);
  if (countReading) {
    try {
      // The existing pending job makes this transaction safe to retry without double counting.
      await db.batch([
        db.prepare(`UPDATE service_reading_totals SET completed=completed+1
          WHERE id=1 AND EXISTS (SELECT 1 FROM security_jobs WHERE id=? AND finished=0)`).bind(id),
        finish
      ]);
      return;
    } catch {
      // Keep successful readings and the existing replay protection available before migration.
      console.warn('Service reading count update skipped');
    }
  }
  await finish.run();
}

export async function verifyTurnstile(request,env,token,action,fetcher=fetch,now=time()) {
  if (typeof token!=='string' || !token || token.length>2048) return false;
  const fingerprint=await digest(env.MONGMONG_SESSION_SECRET,'turnstile:'+token);
  const saved=await env.HALL_DB.prepare('INSERT OR IGNORE INTO security_tokens VALUES (?,?)').bind(fingerprint,now+600).run();
  if (saved.meta.changes!==1) return false;
  const remoteip=request.headers.get('CF-Connecting-IP') ?? undefined;
  const response=await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify',{
    method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(8000),
    body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:token,remoteip})
  });
  if (!response.ok) throw Error('Turnstile unavailable');
  const result=await response.json();
  const hostname=env.TURNSTILE_HOSTNAME || new URL(request.url).hostname;
  return result.success===true && result.action===action && result.hostname===hostname;
}

export async function reserveBudget(db,body,now=time()) {
  // Reserve conservatively before sending any requests. UTF-8 bytes bound text tokens,
  // and the allowance covers message framing and model-side schema encoding.
  const micros=Math.ceil(((encoder.encode(body).byteLength+2048)*1.25+maxOutputTokens*5)/10);
  const result=await db.prepare(`INSERT INTO security_usage(day,requests,microusd)
    SELECT ?,1,? FROM security_settings s WHERE s.id=1 AND s.daily_requests>=1 AND s.daily_microusd>=?
    ON CONFLICT(day) DO UPDATE SET requests=security_usage.requests+1,microusd=security_usage.microusd+excluded.microusd
    WHERE security_usage.requests+1<=(SELECT daily_requests FROM security_settings WHERE id=1)
      AND security_usage.microusd+excluded.microusd<=(SELECT daily_microusd FROM security_settings WHERE id=1)`)
    .bind(utcDay(now),micros,micros).run();
  return result.meta.changes===1 ? {day:utcDay(now),micros} : null;
}

export async function settleBudget(db,reservation,usage) {
  const {input_tokens:input,output_tokens:output}=usage??{};
  if (!Number.isSafeInteger(input) || input<0 || !Number.isSafeInteger(output) || output<0) return;
  // Account for cache-write pricing conservatively and include all output, including reasoning.
  const cost=Math.ceil((input*1.25+output*5)/10);
  await db.prepare('UPDATE security_usage SET microusd=microusd+? WHERE day=?')
    .bind(cost-reservation.micros,reservation.day).run();
}

export async function recordSignal(db,kind,now=time()) {
  await db.prepare(`INSERT INTO security_signals VALUES (?,?,1)
    ON CONFLICT(day,kind) DO UPDATE SET hits=hits+1`).bind(utcDay(now),kind).run();
}

export async function purgeSecurity(db,now=time()) {
  const retention=new Date((now-30*86400)*1000).toISOString();
  await db.batch([
    db.prepare('DELETE FROM security_rate WHERE expires<=?').bind(now),
    db.prepare('DELETE FROM security_jobs WHERE expires<=?').bind(now),
    db.prepare('DELETE FROM security_tokens WHERE expires<=?').bind(now),
    db.prepare('DELETE FROM security_ad_permits WHERE expires<=?').bind(now),
    db.prepare('DELETE FROM hall_reveals WHERE expires<=?').bind(now),
    db.prepare('DELETE FROM security_usage WHERE day<?').bind(utcDay(now-30*86400)),
    db.prepare('DELETE FROM security_signals WHERE day<?').bind(utcDay(now-30*86400)),
    db.prepare(`DELETE FROM hall_consumed WHERE session_id IN (
      SELECT r.session_id FROM hall_rewards r WHERE r.verified_at<? AND NOT EXISTS (
        SELECT 1 FROM hall_entries e WHERE e.session_id=r.session_id
      ))`).bind(retention),
    db.prepare(`DELETE FROM hall_rewards WHERE verified_at<? AND NOT EXISTS (
      SELECT 1 FROM hall_entries e WHERE e.session_id=hall_rewards.session_id
    ) AND NOT EXISTS (SELECT 1 FROM hall_reveals r WHERE r.session_id=hall_rewards.session_id)`).bind(retention)
  ]);
}

export async function readText(request,maxBodyBytes) {
  if (!request.body || Number(request.headers.get('content-length'))>maxBodyBytes) throw Error('too large');
  const reader=request.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let raw='', bytes=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if (done) break;
      bytes+=value.byteLength;
      if (bytes>maxBodyBytes) throw Error('too large');
      raw+=decoder.decode(value,{stream:true});
    }
    return raw+decoder.decode();
  } catch (error) {
    void reader.cancel().catch(()=>{});
    throw error;
  }
}

export async function readJson(request,maxBodyBytes) {
  return JSON.parse(await readText(request,maxBodyBytes));
}

export async function allowSquareRate(request,env,session,write,now=time()) {
  const bucket=Math.floor(now/60);
  const kind=write?'square-write':'square-interaction';
  const ip=request.headers.get('CF-Connecting-IP') || 'unknown';
  const peer=await digest(env.MONGMONG_SESSION_SECRET,kind+':'+utcDay(now)+':'+ip);
  const attempt=(scope,subject,limit)=>env.HALL_DB.prepare(`INSERT INTO security_rate VALUES (?,?,?,?,1)
    ON CONFLICT(scope,subject,bucket) DO UPDATE SET hits=hits+1 WHERE hits<? RETURNING hits`)
    .bind(scope,subject,bucket,(bucket+1)*60,limit);
  const [network,actor]=await env.HALL_DB.batch([
    attempt(kind+':ip',peer,write?30:120),
    attempt(kind+':session',session.id,write?5:20)
  ]);
  return network.results.length===1 && actor.results.length===1;
}
