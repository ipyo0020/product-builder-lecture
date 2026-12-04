const kstOffset=9*60*60*1000;
const encoder=new TextEncoder();

export function serviceVisitDay(now=Date.now()) {
  return new Date(now+kstOffset).toISOString().slice(0,10);
}

export async function recordServiceVisit(env,browserId,now=Date.now()) {
  const day=serviceVisitDay(now);
  const key=await crypto.subtle.importKey('raw',encoder.encode(env.MONGMONG_SESSION_SECRET),
    {name:'HMAC',hash:'SHA-256'},false,['sign']);
  const bytes=await crypto.subtle.sign('HMAC',key,encoder.encode(`service-visit:${day}:${browserId}`));
  const digest=Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
  await env.HALL_DB.prepare(`INSERT INTO service_visit_dedup (day,digest) VALUES (?,?)
    ON CONFLICT(day,digest) DO NOTHING`).bind(day,digest).run();
}
