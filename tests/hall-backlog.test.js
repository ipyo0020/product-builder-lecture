import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {hallEnvironment} from './hall-fixture.js';
import {onRequestGet as hall} from '../functions/api/hall.js';
import worker from '../workers/hall-sync.js';

const cases = {
  lotto645: [[1,2,3,4,5,6],[1,2,3,4,5,7],[1,2,3,4,5,8],[1,2,3,4,7,8],[1,2,3,7,8,9],[1,2,7,8,9,10]],
  us: [[5,7],[5,8],[4,7],[4,8],[3,7],[3,8],[2,7],[1,7],[0,7],[0,8]]
};
const koreaCutoff='2026-07-04T11:00:00.000Z';
const games = [
  ['lotto645',1231,koreaCutoff],
  ['powerball',20260706,'2026-07-07T02:59:00.000Z'],
  ['mega',20260707,'2026-07-08T03:00:00.000Z']
];
const issuedAt='2026-07-03T00:00:00.000Z';
const firstRun=Date.parse('2026-07-20T12:10:00.000Z');
const fakeKorea=(round,date)=>({
  ltEpsd:round,ltRflYmd:date,bnsWnNo:7,tm1WnNo:1,tm2WnNo:2,tm3WnNo:3,tm4WnNo:4,tm5WnNo:5,tm6WnNo:6
});

for (const size of [1_000,10_000]) test(`scheduled Hall backlog drains ${size} issuances per queue`,async t=>{
  const {env,sqlite}=hallEnvironment();
  t.after(()=>sqlite.close());
  env.OPENAI_API_KEY='';
  env.HALL_RETENTION_CAPTURE='true';
  for (const file of ['0006_service_hall','0007_lottery_sync','0008_hall_retention','0009_hall_anonymous_publication']) {
    sqlite.exec(readFileSync(new URL('../migrations/'+file+'.sql',import.meta.url),'utf8'));
  }
  t.mock.method(globalThis,'fetch',async input=>{
    const url=new URL(input);
    if (url.hostname==='www.dhlottery.co.kr') {
      const historical=url.searchParams.get('srchLtEpsd')==='1231';
      return Response.json({data:{list:historical?[fakeKorea(1231,'20260704')]:[fakeKorea(1233,'20260718')]}});
    }
    if (url.hostname==='data.ny.gov') {
      const powerball=url.pathname.includes('d6yy-54nr');
      const historical=url.searchParams.get('$where').includes(powerball?'2026-07-07':'2026-07-08');
      return Response.json([{
        draw_date:(powerball?(historical?'2026-07-06':'2026-07-18'):(historical?'2026-07-07':'2026-07-17'))+'T00:00:00',
        winning_numbers:powerball?'01 02 03 04 05 07':'01 02 03 04 05',mega_ball:'07'
      }]);
    }
    assert.fail('Unexpected network destination');
  });
  const reward=sqlite.prepare('INSERT INTO hall_rewards VALUES (?,?,?)');
  const korea=sqlite.prepare(`INSERT INTO hall_entries (id,session_id,game,round,cutoff,numbers,generated_at,
    revealed_at,interpretation_at,algorithm_version,literature_version,reward_verified)
    VALUES (?,?,'lotto645',?,?,?,?,?,?,'mongmong_free_v1','none',1)`);
  const us=sqlite.prepare('INSERT INTO service_hall_us_issuances VALUES (?,?,?,?,?,?,?)');
  const privatePayload=sqlite.prepare('INSERT INTO hall_private_payloads VALUES (?,?,?,?,?,?)');
  const expected=Object.fromEntries(games.map(([game])=>[game,Array(game==='lotto645'?6:10).fill(0)]));
  sqlite.exec('BEGIN');
  // Exercise a historical row which must not block valid entries in the same queue.
  reward.run('bad','event:bad',issuedAt);
  korea.run('bad','bad',1231,koreaCutoff,'[]',issuedAt,issuedAt,issuedAt);
  for (const [game,round,cutoff] of games) {
    const count=game==='lotto645'?size:size/2;
    const variants=game==='lotto645'?cases.lotto645:cases.us;
    for (let index=0;index<count;index++) {
      const id=game+'-'+String(index).padStart(6,'0');
      const variant=index%variants.length;
      expected[game][variant]++;
      if (game==='lotto645') {
        reward.run(id,'free-reading:'+id,issuedAt);
        korea.run(id,id,round,cutoff,JSON.stringify(variants[variant]),issuedAt,issuedAt,issuedAt);
      } else {
        const [count,special]=variants[variant];
        const numbers=[...[1,2,3,4,5].slice(0,count),...[11,12,13,14,15].slice(0,5-count)];
        us.run(id,game,round,cutoff,JSON.stringify(numbers),special,issuedAt);
      }
      if (game==='lotto645' || index%2===0) privatePayload.run(id,'receipt:'+id,game,'Synthetic dream '+index,JSON.stringify({summary:'Synthetic interpretation '+index}),'[]');
    }
  }
  sqlite.exec('COMMIT');
  const tick=async index=>{
    const pending=[];
    worker.scheduled({scheduledTime:firstRun+index*5*60_000},env,{waitUntil:promise=>pending.push(promise)});
    await Promise.all(pending);
  };
  const outcomeCounts=()=>['hall_outcomes','hall_retention_us_outcomes']
    .map(table=>sqlite.prepare('SELECT COUNT(*) AS total FROM '+table).get().total);
  await tick(0);
  assert.deepEqual(outcomeCounts(),[250,250]);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS total FROM hall_draws WHERE round=1231').get().total,1);
  const ticks=Math.ceil(size/250);
  for (let index=1;index<ticks;index++) {
    await tick(index);
    assert.deepEqual(outcomeCounts(),Array(2).fill(Math.min((index+1)*250,size)));
  }
  await tick(ticks);
  assert.deepEqual(outcomeCounts(),[size,size]);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS total FROM hall_private_payloads').get().total,3*size/2);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS total FROM hall_anonymous_publications').get().total,0);
  for (const [game] of games) {
    const getHall=async suffix=>{
      const response=await hall({env,request:new Request('https://example.test/api/hall?game='+game+suffix)});
      assert.equal(response.status,200);
      return response.json();
    };
    const byTier=expected[game].slice(0,-1);
    const {stats,records,hasMore}=await getHall('&sort=tier');
    assert.equal(stats.matches,byTier.reduce((sum,value)=>sum+value,0));
    assert.deepEqual(byTier.map((_,index)=>stats['t'+(index+1)]),byTier);
    assert.equal(records.length,20);
    assert.equal(hasMore,true);
    assert.ok(records.every(record=>record.summary===null && !('dream' in record) && !('revealed_at' in record)));
    const last=await getHall('&tier=1&page='+Math.floor((byTier[0]-1)/20));
    assert.equal(last.records.length,((byTier[0]-1)%20)+1);
    assert.equal(last.hasMore,false);
  }
  t.diagnostic(JSON.stringify({perQueue:size,totalValid:2*size,ticks,compared:outcomeCounts(),
    winners:Object.fromEntries(Object.entries(expected).map(([game,counts])=>[game,counts.slice(0,-1).reduce((a,b)=>a+b,0)])),
    invalidHistoricalRowsLeftPending:1}));
});
