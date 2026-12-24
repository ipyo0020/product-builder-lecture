import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createECDH,hkdfSync,createDecipheriv,verify,createPublicKey} from 'node:crypto';
import {hallEnvironment,browser} from './hall-fixture.js';
import {onRequestPost} from '../functions/api/push.js';
import {fingerprint,freeReadingReceipt,syncKorea} from '../server/hall.js';
import {compareUsIssuances} from '../server/hall-retention.js';
import {autoLink,nextMorning,runPush,day} from '../server/push.js';
import {endpoint,vapid} from '../server/web-push.js';
import {pushControls} from '../app/push.js';

const origin='https://example.test';
const ec=createECDH('prime256v1');
const pub=ec.generateKeys('base64url');
const subscription={endpoint:'https://fcm.googleapis.com/fcm/send/'+crypto.randomUUID(),
  keys:{p256dh:pub,auth:Buffer.alloc(16,4).toString('base64url')}};
const prefs={action:'save',subscription,locale:'ko',zone:'Asia/Seoul',matches:true,morning:false};
function setup() {
  const {env,sqlite}=hallEnvironment();
  const dir=new URL('../migrations/',import.meta.url);
  for (const file of readdirSync(dir).sort().filter(x=>x.endsWith('.sql') && x>='0004')) sqlite.exec(readFileSync(new URL(file,dir),'utf8'));
  sqlite.exec('UPDATE push_control SET enabled=1');
  env.VAPID_PUBLIC_KEY=pub;
  async function post(cookie,data,secret='') {
    return onRequestPost({env,request:new Request(origin+'/api/push',{method:'POST',headers:{
      Origin:origin,Cookie:cookie,'Content-Type':'application/json',Authorization:'Bearer '+secret},body:JSON.stringify(data)})});
  }
  const rows=sql=>sqlite.prepare(sql).all();
  return {env,sqlite,post,rows};
}
async function enroll(ctx,data=prefs) {
  const user=await browser(ctx.env);
  const res=await ctx.post(user.cookie,data);
  assert.equal(res.status,200);
  user.cookie+='; '+res.headers.get('set-cookie').split(';')[0];
  return user;
}

test('owned issuances for all 23 tiers, misses, two devices, repeated workers',async()=>{
  const ctx=setup(),{env,sqlite,post,rows}=ctx;
  const user=await enroll(ctx);
  const other=await enroll(ctx,{...prefs,subscription:{...subscription,endpoint:subscription.endpoint+'2'}});
  const now=new Date(),after=new Date(+now+2*day);
  const date=new Date(+now+day).toISOString().slice(0,10);
  const cutoff=date+'T11:00:00.000Z';
  const sent=[];
  const send=async (j,m)=>{sent.push([j.endpoint,j.game,j.counts,m.body]);return 201;};
  for (const game of ['lotto645','powerball','mega']) {
    const kr=game==='lotto645';
    const round=kr?1255:Number(date.replaceAll('-',''));
    if (!kr) sqlite.prepare('INSERT INTO service_hall_verified_draws VALUES (?,?,?,?,?,?)')
      .run(game,round,cutoff,'[1,2,3,4,5]',7,after.toISOString());
    const tiers=kr?[[0,0],[6,0],[5,1],[5,0],[4,0],[3,0]]:
      [[0,0],[5,1],[5,0],[4,1],[4,0],[3,1],[3,0],[2,1],[1,1],[0,1]];
    for (const [tier,[n,bonus]] of tiers.entries()) {
      const {receipt,hall}=await freeReadingReceipt(env,user.session,game+tier,now);
      const values=Array.from({length:kr?6:5},(_,i)=>i<n?i+1:20+i);
      if (kr && bonus) values[5]=7;
      if (kr) {
        sqlite.prepare('INSERT INTO hall_rewards VALUES (?,?,?)').run(receipt.id,receipt.id,now.toISOString());
        sqlite.prepare("INSERT INTO hall_entries VALUES (?,?,'lotto645',?,?,?,NULL,?,?,?,'v','v',1,NULL)")
          .run(crypto.randomUUID(),receipt.id,round,cutoff,JSON.stringify(values),...Array(3).fill(now.toISOString()));
      } else sqlite.prepare('INSERT INTO service_hall_us_issuances VALUES (?,?,?,?,?,?,?)')
        .run(await fingerprint(['us-issuance',receipt.id]),game,round,cutoff,JSON.stringify(values),bonus?7:8,now.toISOString());
      if (!tier) {
        assert.equal((await post(other.cookie,{...prefs,receipt:hall.receipt})).status,403);
        assert.equal((await post(user.cookie,{...prefs,receipt:hall.receipt})).status,200);
      }
      await autoLink(env,new Request(origin,{headers:{Cookie:user.cookie}}),user.session,hall.receipt);
    }
  }
  assert.equal(rows('SELECT * FROM push_links').length,26);
  await syncKorea(env.HALL_DB,after,null,[{id:1255,date,numbers:[1,2,3,4,5,6],special:7}]);
  await compareUsIssuances(env.HALL_DB,after);
  for (let i=0;i<5;i++) await Promise.all([runPush(env,+after,send),runPush(env,+after,send)]);
  assert.equal(sent.length,3);
  for (const game of ['lotto645','powerball','mega']) {
    assert.deepEqual(Object.keys(sent.find(x=>x[1]===game)[2]).map(Number),game==='lotto645'?[1,2,3,4,5]:[1,2,3,4,5,6,7,8,9]);
  }
  assert.ok(sent.every(([address,,,body])=>address===subscription.endpoint && body.includes('공식 추첨 번호')));
  assert.equal(rows('SELECT * FROM push_links').length,0);
  assert.equal(rows('SELECT accepted FROM push_control')[0].accepted,3);
});

test('08:00 local, DST, fractional offset, daily dedup, independent consent and cancellation',async()=>{
  assert.equal(nextMorning('America/New_York',Date.parse('2026-03-07T16:00Z')),Date.parse('2026-03-08T12:00Z'));
  assert.equal(nextMorning('Asia/Kathmandu',Date.parse('2026-12-07T00:00Z')),Date.parse('2026-12-07T02:15Z'));
  const ctx=setup(),{env,rows,post,sqlite}=ctx;
  const {cookie}=await enroll(ctx,{...prefs,matches:false,morning:true,locale:'en'});
  await enroll(ctx,{...prefs,subscription:{...subscription,endpoint:subscription.endpoint+'3'}});
  const due=rows('SELECT due FROM push_devices WHERE morning')[0].due;
  const sent=[];
  const run=time=>runPush(env,time,async(j,m)=>{sent.push(m);return 202;});
  await run(due-1);
  assert.equal(sent.length,0);
  await run(due);
  sqlite.prepare('UPDATE push_devices SET due=? WHERE morning').run(due);
  await run(due+300000);
  assert.equal(sent.length,1);
  assert.match(sent[0].title,/last night/);
  await run(due+day);
  assert.equal(sent.length,2);
  assert.equal((await post(cookie,{action:'remove'})).status,200);
  await run(due+2*day);
  assert.equal(sent.length,2);
  assert.equal(rows('SELECT * FROM push_devices').length,1);
});

test('admin authentication, queue cancellation, transient retry budget, 404 and 410 cleanup',async()=>{
  for (const code of [404,410,503]) {
    const ctx=setup(),{env,post,rows}=ctx;
    const {cookie}=await enroll(ctx);
    assert.equal((await post(cookie,{action:'admin-off'})).status,403);
    await post(cookie,{action:'admin-off'},env.SECURITY_ADMIN_SECRET);
    assert.equal((await post(cookie,{action:'test'})).status,409);
    await post(cookie,{action:'admin-on'},env.SECURITY_ADMIN_SECRET);
    assert.equal((await post(cookie,{action:'admin-morning'},env.SECURITY_ADMIN_SECRET)).status,400);
    await post(cookie,{action:'test'});
    let attempts=0;
    const start=Date.now();
    for (let i=0;i<6;i++) await runPush(env,start+i*300000,async(j,m)=>{
      assert.match(m.title,/테스트/);attempts++;return code;
    });
    assert.equal(attempts,code===503?3:1);
    assert.equal(rows('SELECT * FROM push_devices').length,Number(code===503));
    assert.equal(rows('SELECT failed FROM push_control')[0].failed,1);
    if (code===503) {
      await post(cookie,{action:'test'});
      await post(cookie,{action:'remove'});
      assert.equal(rows('SELECT * FROM push_jobs WHERE device IS NOT NULL').length,0);
    }
  }
});

test('endpoint allowlist, invalid keys, rate limiting, unique subscription',async()=>{
  for (const url of ['http://localhost','https://127.0.0.1','https://fcm.googleapis.com.evil.test/fcm/send/abcdefghijkl',
    subscription.endpoint+'?x',subscription.endpoint+'#fragment','https://web.push.apple.com@evil.test/0123456789123']) assert.throws(()=>endpoint(url));
  const ctx=setup(),{env,post,rows}=ctx;
  const {cookie}=await enroll(ctx);
  assert.equal((await post(cookie,{...prefs,subscription:{...subscription,keys:{}}})).status,400);
  assert.equal((await post((await browser(env)).cookie,prefs)).status,503);
  for (let i=0;i<4;i++) await post(cookie,prefs);
  assert.equal((await post(cookie,prefs)).status,429);
  assert.equal(rows('SELECT * FROM push_devices').length,1);
});

test('independent Node crypto verifies ES256 JWT and decrypts aes128gcm payload',async t=>{
  const signer=createECDH('prime256v1');
  const pub=signer.generateKeys();
  const send=await vapid({VAPID_PUBLIC_KEY:pub.toString('base64url'),VAPID_PRIVATE_KEY:Buffer.concat([Buffer.alloc(32),signer.getPrivateKey()]).subarray(-32).toString('base64url'),
    VAPID_SUBJECT:'mailto:test@example.test'});
  const msg={title:'🌙 알림',tag:'test'};
  t.mock.method(globalThis,'fetch',async (url,init)=>{
    assert.equal(init.redirect,'manual');
    const [head,claims,sig]=init.headers.Authorization.split(',')[0].slice(8).split('.');
    const decode=s=>Buffer.from(s,'base64url');
    const key=createPublicKey({format:'jwk',key:{kty:'EC',crv:'P-256',x:pub.subarray(1,33).toString('base64url'),
      y:pub.subarray(33).toString('base64url')}});
    assert.equal(verify('sha256',Buffer.from(head+'.'+claims),{key,dsaEncoding:'ieee-p1363'},decode(sig)),true);
    assert.equal(JSON.parse(decode(claims)).aud,new URL(url).origin);
    const data=Buffer.from(init.body),salt=data.subarray(0,16),sender=data.subarray(21,86);
    assert.equal(data.readUInt32BE(16),4096);
    const ikm=hkdfSync('sha256',ec.computeSecret(sender),decode(subscription.keys.auth),
      Buffer.concat([Buffer.from('WebPush: info\0'),ec.getPublicKey(),sender]),32);
    const derive=(name,size)=>hkdfSync('sha256',ikm,salt,'Content-Encoding: '+name+'\0',size);
    const decipher=createDecipheriv('aes-128-gcm',derive('aes128gcm',16),derive('nonce',12));
    decipher.setAuthTag(data.subarray(-16));
    const plain=Buffer.concat([decipher.update(data.subarray(86,-16)),decipher.final()]);
    assert.equal(plain.at(-1),2);
    assert.deepEqual(JSON.parse(plain.subarray(0,-1)),msg);
    return new Response(null,{status:201});
  });
  assert.equal(await send({...subscription,...subscription.keys},msg,300),201);
});

test('SW notification routes stay on-site and select the correct game',async()=>{
  const handlers={},urls=[];
  const self={addEventListener:(name,fn)=>handlers[name]=fn,clients:{openWindow:url=>urls.push(url)},
    registration:{showNotification:(title,options)=>handlers.notificationclick({notification:{...options,close(){}},waitUntil(){}})}};
  runInNewContext(readFileSync('pwa/sw.js','utf8'),{self});
  for (const game of ['lotto645','powerball','mega',null,'https://example.test']) {
    handlers.push({data:{json:()=>({title:'test',locale:'ko',game})},waitUntil(){}});
  }
  assert.deepEqual(urls,['/ko/?pushGame=lotto645#hall','/ko/?pushGame=powerball#hall','/ko/?pushGame=mega#hall','/ko/#home','/ko/#home']);
});

test('mock browser permission requires a click, respects denial, skips granted and guides iOS',async t=>{
  const actions=[];
  const root={addEventListener:(key,fn)=>root.click=action=>fn({target:{closest:()=>({dataset:{push:action}})}})};
  const globals={document:{querySelector:()=>({click:()=>actions.push('guide')})},window:{matchMedia:()=>({matches:false})},
    PushManager:class {},Notification:{permission:'default',requestPermission(){actions.push('prompt');return this.permission='denied';}},
    navigator:{userAgent:'Android',serviceWorker:{ready:Promise.resolve({pushManager:{getSubscription:async()=>subscription}})}}};
  for (const [name,value] of Object.entries(globals)) {
    const descriptor=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>descriptor?Object.defineProperty(globalThis,name,descriptor):delete globalThis[name]);
  }
  t.mock.method(globalThis,'fetch',async(url,init)=>{
    if (init.body) actions.push(JSON.parse(init.body).action);
    return Response.json({key:pub});
  });
  let language='ko';
  const ui=pushControls(root,()=>language,()=>'receipt');
  assert.match(ui.card(), /현재 새 알림/);
  await ui.refresh();
  assert.deepEqual(actions,[]);
  await root.click('join');
  await root.click('join');
  assert.deepEqual(actions,['prompt']);
  assert.match(ui.card(),/차단됨/);
  language='en';
  assert.match(ui.card(),/Blocked/);
  Notification.permission='granted';
  const pending=root.click('join');
  assert.match(ui.card(),/Enabling notifications/);
  await root.click('join');
  await pending;
  assert.match(ui.card(),/signed up/);
  language='ko';
  assert.match(ui.card(),/신청이 완료/);
  assert.deepEqual(actions,['prompt','save']);
  navigator.userAgent='iPhone';
  assert.match(ui.card(),/홈 화면/);
  await root.click('guide');
  assert.equal(actions.at(-1),'guide');
  navigator.standalone=true;
  assert.doesNotMatch(ui.card(),/홈 화면/);
});

test('new time zone reschedules and OFF cancels an outstanding retry without affecting matches',async()=>{
  const ctx=setup(),{env,post,rows}=ctx;
  const {cookie}=await enroll(ctx,{...prefs,morning:true});
  const zone='America/New_York';
  assert.equal((await post(cookie,{...prefs,morning:true,zone})).status,200);
  const {due}=rows('SELECT due FROM push_devices')[0];
  assert.equal(due,nextMorning(zone,Date.now()));
  await runPush(env,due,async()=>429);
  assert.equal(rows('SELECT * FROM push_jobs WHERE device IS NOT NULL').length,1);
  assert.equal((await post(cookie,{...prefs,zone})).status,200);
  assert.equal(rows('SELECT * FROM push_jobs').length,0);
  assert.equal(rows('SELECT matches FROM push_devices')[0].matches,1);
  await post(cookie,{action:'remove'});
  const stats=await (await post(cookie,{action:'admin-stats'},env.SECURITY_ADMIN_SECRET)).json();
  assert.equal(stats.active,0);
  assert.equal(stats.today,1);
});

test('temporary failure recovers once, retries stop after acceptance',async()=>{
  const ctx=setup(),{env,post,rows}=ctx;
  const {cookie}=await enroll(ctx);
  await post(cookie,{action:'test'});
  const now=Date.now();
  let calls=0;
  for (const delay of [0,1000,300000,600000]) await runPush(env,now+delay,async()=>++calls===1?503:201);
  assert.equal(calls,2);
  assert.equal(rows('SELECT accepted FROM push_control')[0].accepted,1);
});

async function summaryFixture() {
  const ctx=setup(),{sqlite,rows}=ctx;
  await enroll(ctx);
  await enroll(ctx,{...prefs,locale:'en',subscription:{...subscription,endpoint:subscription.endpoint+'en'}});
  const devices=Object.fromEntries(rows('SELECT locale,id FROM push_devices').map(d=>[d.locale,d.id]));
  const now=Date.now(),stamp=new Date(now).toISOString();
  function issue(round,locale,tier) {
    const id=crypto.randomUUID();
    sqlite.prepare("INSERT OR IGNORE INTO service_hall_verified_draws VALUES ('mega',?,?,'[1,2,3,4,5]',7,?)")
      .run(round,stamp,stamp);
    sqlite.prepare("INSERT INTO service_hall_us_issuances VALUES (?,'mega',?,?,'[1,2,3,4,5]',7,?)")
      .run(id,round,stamp,new Date(now-day).toISOString());
    if (locale) sqlite.prepare("INSERT INTO push_links VALUES (?,?,'mega',?,?)").run(id,devices[locale],round,stamp);
    return ()=>sqlite.prepare('INSERT INTO hall_retention_us_outcomes VALUES (?,?,?,?)').run(id,stamp,stamp,tier);
  }
  return {...ctx,issue,now};
}

test('wait for the whole draw, group beyond 150 links and isolate devices and rounds',async()=>{
  const {issue,env,now,rows}=await summaryFixture();
  const round=20261201;
  for (const tier of [5,3,5,3,...Array(151).fill(0),5]) issue(round,'ko',tier)();
  issue(round,'en',3)();
  const finish=issue(round,null,0);
  issue(round+3,'ko',1)();
  issue(round+3,'en',0)();
  const sent=[];
  const run=()=>runPush(env,now,async(j,m)=>{sent.push({...m,round:j.round});return 201;});
  await run();
  assert.deepEqual(sent.map(m=>m.round),[round+3]);
  finish();
  await Promise.all([run(),run()]);
  await run();
  assert.equal(sent.length,3);
  assert.match(sent.find(m=>m.locale==='ko' && m.round===round).body,/3등 2건, 5등 3건/);
  assert.match(sent.find(m=>m.locale==='en').body,/Tier 3: 1 match$/);
  assert.equal(rows('SELECT * FROM push_links').length,0);
});

test('retry the same summary once after rejection, never resend after acceptance or uncertain delivery',async()=>{
  const {issue,env,now,rows}=await summaryFixture();
  issue(20261201,'ko',5)();
  const sent=[];
  const send=async(j,m)=>{sent.push(m);return sent.length===1?503:201;};
  await runPush(env,now,send);
  issue(20261201,'ko',3)();
  for (const delay of [1000,300000,600000]) {
    await Promise.all([runPush(env,now+delay,send),runPush(env,now+delay,send)]);
  }
  assert.equal(sent.length,2);
  assert.deepEqual(sent[0],sent[1]);
  assert.equal(rows('SELECT accepted FROM push_control')[0].accepted,1);
  issue(20261204,'ko',1)();
  let calls=0;
  for (const delay of [700000,1100000]) await runPush(env,now+delay,async()=>{calls++;throw Error('lost response');});
  assert.equal(calls,1);
});
