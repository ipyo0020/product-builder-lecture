import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {siteOrigin} from '../app/site.js';
import {onRequestPost} from '../functions/api/stats/visit.js';
import {recordServiceVisit,serviceVisitDay} from '../server/stats-visits.js';

const firstBrowser='11c9ce56-6cd7-4b36-bd57-162a7353d97f';
const secondBrowser='99a71cc4-cb74-4d0e-b5da-a2ac3d83996f';

function fixture(t) {
  const sqlite=new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  sqlite.exec(readFileSync(new URL('../migrations/0004_service_visits.sql',import.meta.url),'utf8'));
  const env={
    MONGMONG_SESSION_SECRET:'isolated-fixture-test-key',
    HALL_DB:{prepare:sql=>({bind:(...bindings)=>({run:()=>sqlite.prepare(sql).run(...bindings)})})}
  };
  return {env,sqlite};
}

test('instants around Korean midnight change the statistic day',()=>{
  assert.equal(serviceVisitDay(Date.parse('2026-12-03T14:59:59.999Z')),'2026-12-03');
  assert.equal(serviceVisitDay(Date.parse('2026-12-03T15:00:00Z')),'2026-12-04');
});

test('daily counts deduplicate concurrent visits, rotate digests, and retain aggregates',async t=>{
  const {env,sqlite}=fixture(t);
  const firstDay=Date.parse('2026-12-03T14:59:59.999Z');
  await Promise.all(Array.from({length:20},()=>recordServiceVisit(env,firstBrowser,firstDay)));
  await recordServiceVisit(env,secondBrowser,firstDay);
  await recordServiceVisit(env,firstBrowser,firstDay+1);

  const keys=sqlite.prepare('SELECT digest FROM service_visit_dedup').all().map(row=>row.digest);
  assert.equal(keys.length,3);
  assert.equal(new Set(keys).size,3);
  assert.ok(keys.every(key=>/^[a-f0-9]{64}$/.test(key)));

  await recordServiceVisit(env,firstBrowser,firstDay+86_400_001);
  const counts=sqlite.prepare('SELECT visitors FROM service_visit_daily ORDER BY day').all();
  assert.deepEqual(counts.map(row=>row.visitors),[2,1,1]);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM service_visit_dedup').get().n,2);
});

test('visit route filters preview, cross-origin, bots, prefetch, and absent consent',async t=>{
  const {env,sqlite}=fixture(t);
  const post=({url=siteOrigin,origin=siteOrigin,headers={},consent=true,cf}={})=>{
    const request=new Request(url+'/api/stats/visit',{
      method:'POST',
      headers:{Origin:origin,'User-Agent':'Mozilla/5.0 Chrome/134.0.0.0 Safari/537.36',
        'Content-Type':'application/json',...headers},
      body:JSON.stringify({consent,browserId:firstBrowser})
    });
    if(cf) Object.defineProperty(request,'cf',{value:cf});
    return onRequestPost({env,request});
  };

  assert.equal((await post({url:'https://preview.pages.dev',origin:'https://preview.pages.dev'})).status,403);
  assert.equal((await post({origin:'https://other.example'})).status,403);
  assert.equal((await post({headers:{'User-Agent':'Googlebot/2.1'}})).status,204);
  assert.equal((await post({headers:{'Sec-Purpose':'prefetch'}})).status,204);
  assert.equal((await post({cf:{botManagement:{verifiedBot:true}}})).status,204);
  assert.equal((await post({consent:false})).status,400);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM service_visit_daily').get().n,0);

  const first=await post();
  assert.equal(first.status,204);
  assert.equal(first.headers.get('Cache-Control'),'no-store');
  assert.equal((await post()).status,204);
  assert.equal(sqlite.prepare('SELECT visitors FROM service_visit_daily').get().visitors,1);
});
