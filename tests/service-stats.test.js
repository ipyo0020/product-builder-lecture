import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {serviceStats} from '../functions/api/stats.js';
import {homeStats,hallStats} from '../app/service-stats.js';

function fixtures(){
  const reads=[];
  const cached=new Map();
  const writes=[];
  const db={prepare(sql){
    const query={
      bind(day){reads.push(day);return query;},
      async first(){
        return sql.includes('service_visit_daily')?{today:41,total:201}:{completed:98};
      }
    };
    return query;
  }};
  const context={request:new Request('https://mongmongai.com/api/stats',{
    headers:{Cookie:'must-not-be-used',Authorization:'must-not-be-used'}
  }),env:{HALL_DB:db},waitUntil:promise=>writes.push(promise)};
  const cache={
    async match(key){return cached.get(key.url)?.clone();},
    async put(key,value){cached.set(key.url,value);}
  };
  const hall={issued:19,compared:9,matches:4,byGame:{}};
  return {context,cache,reads,writes,hall,cached};
}

test('public stats cache only aggregates and rotate at Korean midnight',async()=>{
  const {context,cache,reads,writes,hall,cached}=fixtures();
  const now=Date.parse('2026-12-04T14:59:50Z');
  const before=await serviceStats(context,{cache,now,hallReader:async()=>hall});
  assert.deepEqual(await before.json(),{day:'2026-12-04',asOf:new Date(now).toISOString(),
    todayVisitors:41,totalVisits:201,dreamReadings:98,hall});
  assert.equal(before.headers.get('Cache-Control'),'public, max-age=10');
  assert.equal(before.headers.get('Set-Cookie'),null);
  await Promise.all(writes);
  await serviceStats(context,{cache,now:now+4000,hallReader:()=>assert.fail('Cache miss')});
  const midnight=await serviceStats(context,{cache,now:now+10000,hallReader:async()=>hall});
  assert.equal((await midnight.json()).day,'2026-12-05');
  assert.deepEqual(reads,['2026-12-04','2026-12-05']);
  for(const key of cached.keys())assert.doesNotMatch(key,/must-not-be-used|authorization/);
});

test('concurrent responses remain usable when one metric fails',async()=>{
  const {context,cache,reads}=fixtures();
  const now=Date.parse('2026-12-05T10:00:00Z');
  let calls=0;
  const hallReader=async()=>{
    calls++;
    throw new Error('Fixture schema unavailable');
  };
  const results=await Promise.all([
    serviceStats(context,{cache,now,hallReader}),serviceStats(context,{cache,now,hallReader})
  ]);
  assert.equal(calls,2);
  assert.equal(reads.length,2);
  for(const response of results){
    assert.equal(response.headers.get('Cache-Control'),'no-store');
    assert.equal((await response.json()).hall,null);
  }
  const unavailable=await serviceStats({request:context.request,env:{}},{cache,now});
  assert.equal(unavailable.status,503);
  assert.deepEqual(await unavailable.json(),{error:'unavailable'});
});

test('mobile styles use two columns and initial views show placeholders rather than numbers',async()=>{
  const ko=homeStats('ko');
  const en=homeStats('en');
  assert.equal((ko.match(/data-stat-value=/g)??[]).length,2);
  assert.match(ko,/몽몽이와 함께하는 꿈 이야기/);
  assert.match(en,/href="#hall"/);
  assert.match(en,/do not indicate a ticket purchase or a prize claim/);
  assert.match(hallStats('ko','powerball'),/data-stat-value="powerball\.9"/);
  assert.doesNotMatch(hallStats('ko','powerball'),/data-stat-value="lotto645/);
  assert.doesNotMatch(ko,/data-stat-value="(?:todayVisitors|totalVisits)"/);
  const css=await readFile(new URL('../app/service-stats.css',import.meta.url),'utf8');
  assert.match(css,/\.service-stats-grid\s*\{[^}]*repeat\(2,minmax\(0,1fr\)\)/);
  assert.match(css,/@media\(max-width:680px\)\s*\{\s*\.service-stats-grid[^}]*repeat\(2,minmax\(0,1fr\)\)/);
});
