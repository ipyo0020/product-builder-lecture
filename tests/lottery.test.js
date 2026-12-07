import {test} from 'node:test';
import assert from 'node:assert/strict';
import {games, ruleFor, compare, generate, validNumbers, scheduledDraw} from '../app/lottery.js';
import {lotteryResponse} from '../functions/api/lottery.js';
import {onRequestGet as context} from '../functions/api/context.js';

test('all game combinations are sorted, stable, and within separate number pools',()=>{
  for(const game of Object.values(games)) {
    const rule=ruleFor(game);
    for(let i=0;i<100;i++){
      const seed='달빛 🐕 '+i;
      const entry=generate(game,seed);
      assert.deepEqual(entry,generate(game,seed));
      assert.ok(validNumbers(entry.numbers,rule.count,rule.max));
      assert.deepEqual(entry.numbers,entry.numbers.toSorted((a,b)=>a-b));
      if(rule.special==='bonus') assert.equal(entry.special,null);
      else assert.ok(validNumbers([entry.special],1,rule.specialMax));
    }
  }
});

test('Lotto 6/45 bonus, all five tiers, and cutoff are evaluated',()=>{
  const id='lotto645';
  const draw={id:'42',game:id,date:'2025-06-14',cutoff:'2025-06-14T11:00:00Z',numbers:[1,2,3,4,5,6],special:7};
  const entry={game:id,drawId:draw.id,createdAt:'2025-06-14T10:59:59Z'};
  for(const [numbers,tier] of [
    [[1,2,3,4,5,6],1],[[1,2,3,4,5,7],2],[[1,2,3,4,5,8],3],
    [[1,2,3,4,8,9],4],[[1,2,3,8,9,10],5],[[1,2,8,9,10,11],0]
  ]) assert.equal(compare(games[id],{...entry,numbers},draw).tier,tier);
  assert.equal(compare(games[id],{...entry,numbers:draw.numbers,createdAt:draw.cutoff},draw),null);
  assert.equal(compare(games[id],{...entry,numbers:draw.numbers,drawId:'wrong'},draw),null);
});

test('US prize tiers use a separate ball and Mega Millions has dated rules',()=>{
  for(const id of ['mega','powerball']){
    const draw={id:'2025-06-14',game:id,date:'2025-06-14',cutoff:'2025-06-14T20:00:00Z',numbers:[1,2,3,4,5],special:5};
    const entry={game:id,drawId:draw.id,createdAt:'2025-06-13T00:00:00Z',numbers:[6,7,8,9,10],special:5};
    assert.equal(compare(games[id],entry,draw).tier,9);
    assert.equal(compare(games[id],{...entry,numbers:draw.numbers},draw).tier,1);
    assert.equal(compare(games[id],{...entry,numbers:draw.numbers,special:6},draw).tier,2);
  }
  assert.equal(ruleFor(games.mega,'2025-04-04').specialMax,25);
  assert.equal(ruleFor(games.mega,'2025-04-08').specialMax,24);
});

test('draw schedules follow each local calendar across midnight and daylight saving',()=>{
  assert.equal(scheduledDraw(games.powerball,new Date('2025-03-10T02:30:00Z')).date,'2025-03-10');
  assert.equal(scheduledDraw(games.powerball,new Date('2025-03-11T02:59:00Z')).date,'2025-03-12');
  assert.equal(scheduledDraw(games.lotto645,new Date('2025-06-14T11:34:00Z')).date,'2025-06-14');
  assert.equal(scheduledDraw(games.lotto645,new Date('2025-06-14T11:35:00Z')).date,'2025-06-21');
});

const request=(query,enabled=true)=>({request:new Request('https://test.invalid/api/lottery?'+query),env:{LOTTERY_LIVE:String(enabled)}});
test('availability, feature flag and country endpoint never substitute invented data',async()=>{
  assert.equal((await lotteryResponse(request('game=powerball',false))).status,404);
  assert.equal((await lotteryResponse(request('game=constructor'))).status,400);
  const unavailable=await lotteryResponse(request('game=lotto645'));
  assert.equal(unavailable.status,503);
  const data=await unavailable.json();
  assert.equal(data.status,'unavailable');
  assert.equal(data.draws,undefined);
  assert.equal((await (await context({request:{cf:{country:'KR'}},env:{}})).json()).country,'KR');
});

test('official adapters request the correct datasets with pagination and show stale data on error',async()=>{
  let calls=0;
  const storage=new Map();
  const cache={match:key=>storage.get(key.url)?.clone(),put:(key,value)=>storage.set(key.url,value)};
  const fetcher=async url=>{
    calls++;
    if(calls===3) throw Error('network');
    if(url.pathname.includes('d6yy-54nr')){
      assert.equal(url.searchParams.get('$order'),'draw_date DESC');
      return Response.json([{draw_date:'2025-06-14T00:00:00.000',winning_numbers:'01 02 03 04 05 06'}]);
    }
    assert.match(url.searchParams.get('$where'),/2025-06-14T00:00:00/);
    return Response.json([{draw_date:'2025-06-13T00:00:00.000',winning_numbers:'01 02 03 04 05',mega_ball:'06'}]);
  };
  const now=new Date('2025-06-15T15:00:00Z');
  const power=request('game=powerball');
  const body=await (await lotteryResponse(power,{fetcher,cache,now})).json();
  assert.equal(body.draws[0].special,6);
  assert.equal(body.status,'ok');
  await lotteryResponse(power,{fetcher,cache,now});
  assert.equal(calls,1);
  const mega=await (await lotteryResponse(request('game=mega&before=2025-06-14'),{fetcher,cache,now})).json();
  assert.equal(mega.draws[0].date,'2025-06-13');
  const stale=await (await lotteryResponse(power,{fetcher,cache,now:new Date(now.getTime()+301_000)})).json();
  assert.equal(stale.status,'stale');
  assert.equal(stale.updatedAt,body.updatedAt);
});

test('Lotto 6/45 uses the verified latest endpoint and pages from a prior draw',async()=>{
  const env={LOTTERY_LIVE:'true',LOTTERY_KR_LIVE:'true'};
  const now=new Date('2026-12-03T12:00:00Z');
  const row={ltEpsd:1252,ltRflYmd:'20261128',tm1WnNo:9,tm2WnNo:19,tm3WnNo:23,tm4WnNo:28,tm5WnNo:33,tm6WnNo:44,bnsWnNo:43};
  const latest=await (await lotteryResponse({...request('game=lotto645'),env},{now,fetcher:async url=>{
    assert.equal(url.pathname,'/lt645/selectPstLt645Info.do');
    return Response.json({data:{list:[row]}});
  }})).json();
  assert.equal(latest.draws[0].id,'1252');
  assert.equal(latest.draws[0].special,43);
  assert.equal(latest.before,'2026-11-28');
  const past=await (await lotteryResponse({...request('game=lotto645&before=2026-11-28'),env},{now,fetcher:async url=>{
    assert.equal(url.pathname,'/lt645/selectPstLt645InfoNew.do');
    assert.equal(url.searchParams.get('srchLtEpsd'),'1251');
    return Response.json({data:{list:[row,{...row,ltEpsd:1251,ltRflYmd:'20261121',bnsWnNo:1}]}});
  }})).json();
  assert.deepEqual(past.draws.map(draw=>draw.id),['1251']);
  const invalid=await lotteryResponse({...request('game=lotto645'),env},{now,fetcher:async()=>Response.json({data:{list:[{...row,bnsWnNo:9}]}})});
  assert.equal(invalid.status,503);
});

test('verified display results contain valid balls for all three games',async()=>{
  const {lotterySnapshots}=await import('../app/lottery-snapshots.js');
  assert.deepEqual(Object.keys(lotterySnapshots),Object.keys(games));
  for(const [id,{draw,verifiedOn}] of Object.entries(lotterySnapshots)){
    const rule=ruleFor(games[id],draw.date);
    assert.ok(verifiedOn>=draw.date);
    assert.ok(validNumbers(draw.numbers,rule.count,rule.max));
    assert.ok(validNumbers([draw.special],1,rule.specialMax));
  }
});

test('scheduled refresh persists official draw 1253 and keeps the last result on a later failure', async()=>{
  const {readFileSync} = await import('node:fs');
  const {hallEnvironment} = await import('./hall-fixture.js');
  const {refreshLottery,lotteryTarget} = await import('../server/lottery-sync.js');
  const {sqlite,env} = hallEnvironment();
  sqlite.exec(readFileSync(new URL('../migrations/0007_lottery_sync.sql', import.meta.url),'utf8'));
  Object.assign(env,{LOTTERY_LIVE:'true',LOTTERY_KR_LIVE:'true'});
  const providerRow={ltEpsd:1253,ltRflYmd:'20261205',tm1WnNo:6,tm2WnNo:12,tm3WnNo:16,
    tm4WnNo:20,tm5WnNo:32,tm6WnNo:41,bnsWnNo:18};
  let calls=0;
  const fetcher=async()=>{
    calls++;
    return calls===1 ? new Response(null,{status:503}) : Response.json({data:{list:[providerRow]}});
  };
  const sync = value=>refreshLottery(env.HALL_DB,'lotto645',{now:new Date(value),fetcher});
  const page = async value=>(await lotteryResponse({...request('game=lotto645'),env},{
    now:new Date(value),fetcher:()=>assert.fail('The latest result must come from shared storage')
  })).json();
  assert.equal(lotteryTarget('lotto645',new Date('2026-12-05T11:44:00Z')).date,'2026-11-28');
  assert.equal(lotteryTarget('powerball',new Date('2026-07-07T02:59:00Z')).date,'2026-07-06');
  assert.equal(lotteryTarget('mega',new Date('2026-12-09T04:00:00Z')).date,'2026-12-08');
  await sync('2026-12-05T11:45:00Z');
  assert.equal(await sync('2026-12-05T11:49:00Z'),null);
  await sync('2026-12-05T11:50:00Z');
  const page1253=await page('2026-12-05T11:50:00Z');
  assert.equal(page1253.status,'ok');
  assert.deepEqual(page1253.draws[0],{game:'lotto645',id:'1253',date:'2026-12-05',
    numbers:[6,12,16,20,32,41],special:18});
  assert.equal(await sync('2026-12-05T11:55:00Z'),null);
  assert.equal(calls,2);
  const failing=async()=>{calls++; return new Response(null,{status:503});};
  await refreshLottery(env.HALL_DB,'lotto645',{now:new Date('2026-12-12T13:50:00Z'),fetcher:failing});
  assert.equal(await refreshLottery(env.HALL_DB,'lotto645',{
    now:new Date('2026-12-12T13:55:00Z'),fetcher:failing
  }),null);
  await refreshLottery(env.HALL_DB,'lotto645',{now:new Date('2026-12-12T14:20:00Z'),fetcher:failing});
  assert.equal(calls,4);
  const stale=await page('2026-12-12T14:20:00Z');
  assert.equal(stale.status,'stale');
  assert.equal(stale.updatedAt,page1253.updatedAt);
  assert.deepEqual(stale.draws,page1253.draws);
  sqlite.close();
});
