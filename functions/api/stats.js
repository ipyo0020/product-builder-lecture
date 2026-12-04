import {readHallStats} from '../../server/stats-hall.js';
import {serviceVisitDay} from '../../server/stats-visits.js';

const ttlSeconds=60;
const noStore={'Cache-Control':'no-store'};

function count(value){
  return Number.isSafeInteger(value) && value>=0 ? value : null;
}

async function visits(db,day){
  const row=await db.prepare(`SELECT COALESCE(SUM(visitors),0) AS total,
    COALESCE(MAX(CASE WHEN day=? THEN visitors END),0) AS today FROM service_visit_daily`)
    .bind(day).first();
  return {todayVisitors:count(row?.today),totalVisits:count(row?.total)};
}

async function readings(db){
  const row=await db.prepare('SELECT completed FROM service_reading_totals WHERE id=1').first();
  return count(row?.completed);
}

export async function serviceStats(context,{cache=globalThis.caches?.default,now=Date.now(),hallReader=readHallStats}={}){
  if(!context.env.HALL_DB) return Response.json({error:'unavailable'},{status:503,headers:noStore});
  const {request,env:{HALL_DB:db}}=context;
  const day=serviceVisitDay(now);
  const origin=new URL(request.url).origin;
  const cacheKey=new Request(origin+'/api/stats/cache-v1?day='+day);
  try {
    const cached=await cache?.match(cacheKey);
    if(cached)return cached;
  } catch {}

  const [visitCounts,dreamReadings,hall]=await Promise.all([
    visits(db,day).catch(()=>({todayVisitors:null,totalVisits:null})),
    readings(db).catch(()=>null),
    Promise.resolve().then(()=>hallReader(db)).catch(()=>null)
  ]);
  const snapshot={day,asOf:new Date(now).toISOString(),...visitCounts,dreamReadings,hall};
  const metrics=[snapshot.todayVisitors,snapshot.totalVisits,dreamReadings,hall];
  if(metrics.every(value=>value===null)){
    return Response.json({error:'unavailable'},{status:503,headers:noStore});
  }
  // The cache never reads or stores cookies, requests, or individual records.
  const nextMidnight=Date.parse(day+'T15:00:00Z');
  const maxAge=Math.max(0,Math.min(ttlSeconds,Math.floor((nextMidnight-now)/1000)));
  const cacheable=maxAge>0 && metrics.every(value=>value!==null);
  const headers=cacheable?{'Cache-Control':'public, max-age='+maxAge}:noStore;
  const response=Response.json(snapshot,{headers});
  if(cacheable && cache){
    const write=Promise.resolve().then(()=>cache.put(cacheKey,response.clone())).catch(()=>{});
    if(context.waitUntil) context.waitUntil(write);
    else await write;
  }
  return response;
}

export const onRequestGet=context=>serviceStats(context);
