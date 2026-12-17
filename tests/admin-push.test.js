import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createECDH} from 'node:crypto';
import {hallEnvironment} from './hall-fixture.js';
import {onRequestPost} from '../functions/api/admin-push.js';
import {runAdminPush} from '../server/admin-push.js';

const origin='https://example.test';
const key=createECDH('prime256v1').generateKeys('base64url');
const subscription={endpoint:'https://fcm.googleapis.com/fcm/send/'+crypto.randomUUID(),
  keys:{p256dh:key,auth:Buffer.alloc(16,3).toString('base64url')}};
const register={action:'register',subscription};
const message={action:'send',title:'몽몽이',body:'기기 수신 확인'};
function setup() {
  const {env,sqlite}=hallEnvironment();
  env.VAPID_PUBLIC_KEY=key;
  sqlite.exec(readFileSync('migrations/0012_push.sql','utf8'));
  const post=(data,headers={})=>onRequestPost({env,request:new Request(origin+'/api/admin-push',{method:'POST',
    headers:{Origin:origin,Authorization:'Bearer '+env.SECURITY_ADMIN_SECRET,'Content-Type':'application/json',...headers},
    body:JSON.stringify(data)})});
  const snapshot=()=>['push_control','push_devices','push_links','push_jobs','push_daily']
    .map(t=>sqlite.prepare('SELECT * FROM '+t).all());
  return {env,sqlite,post,snapshot};
}

test('admin-only, same origin, valid device, OFF only, no ordinary endpoint',async()=>{
  const {env,sqlite,post}=setup();
  await runAdminPush(env);
  for (const action of ['prepare','register','send','cancel','status']) {
    assert.equal((await post({action},{Authorization:'Bearer bad'})).status,403);
    assert.equal((await post({action},{Origin:'https://other.test'})).status,403);
  }
  assert.equal((await post(register,{'Content-Type':'text/plain'})).status,415);
  assert.equal((await post({action:'prepare'})).status,200);
  for (const sub of [{...subscription,endpoint:'https://example.test/test'},{...subscription,keys:{}}])
    assert.equal((await post({...register,subscription:sub})).status,400);
  sqlite.exec('UPDATE push_control SET enabled=1');
  assert.equal((await post(register)).status,409);
  sqlite.exec('UPDATE push_control SET enabled=0');
  sqlite.prepare("INSERT INTO push_devices VALUES ('ordinary',?,?,?,'ko','Asia/Seoul',1,1,0,0,?)")
    .run(subscription.endpoint,subscription.keys.auth,key,Date.now()+60000);
  assert.equal((await post(register)).status,409);
});

test('single recipient, no retargeting, atomic claim, no automatic jobs or counter changes',async()=>{
  const {env,sqlite,post,snapshot}=setup();
  const before=snapshot();
  const {token}=await (await post(register)).json();
  assert.ok(token);
  assert.equal((await post(register)).status,409);
  assert.equal((await post({...message,token:crypto.randomUUID()})).status,409);
  for (const extra of [{subscription},{endpoint:'other'},{body:' '},{title:'x'.repeat(61)},{body:'x'.repeat(241)}])
    assert.equal((await post({...message,token,...extra})).status,400);
  const sends=await Promise.all([post({...message,token}),post({...message,token})]);
  assert.deepEqual(sends.map(r=>r.status).sort(),[200,409]);
  const calls=[];
  const run=()=>runAdminPush(env,Date.now(),async(d,m)=>{calls.push([d.endpoint,m]);return 201;});
  await Promise.all([run(),run()]);
  await run();
  assert.equal(calls.length,1);
  assert.equal(calls[0][0],subscription.endpoint);
  assert.equal(calls[0][1].title,'[관리자 테스트] '+message.title);
  assert.equal(calls[0][1].body,message.body);
  assert.equal((await (await post({action:'status',token})).json()).state,'accepted');
  const row=sqlite.prepare('SELECT * FROM admin_push_probe').get();
  for (const k of ['endpoint','p256dh','auth','title','body']) assert.equal(row[k],null);
  assert.deepEqual(snapshot(),before);
});

test('cancel, expiry and failure never trigger retries',async()=>{
  for (const mode of ['cancel','expire','failed']) {
    const {env,post,snapshot}=setup();
    const before=snapshot();
    const {token}=await (await post(register)).json();
    await post({...message,token});
    if (mode==='cancel') assert.equal((await post({action:'cancel',token})).status,200);
    let attempts=0;
    for (let i=0;i<2;i++) await runAdminPush(env,Date.now()+(mode==='expire'?1000000:0),async()=>{attempts++;return 503;});
    assert.equal(attempts,Number(mode==='failed'));
    assert.deepEqual(snapshot(),before);
  }
});

test('admin form through API and signed Worker delivery with a mock transport',async t=>{
  const {env,post,snapshot}=setup();
  const before=snapshot();
  const {updatePushAdmin}=await import('../app/push.js');
  const ec=createECDH('prime256v1');
  env.VAPID_PUBLIC_KEY=ec.generateKeys('base64url');
  env.VAPID_PRIVATE_KEY=ec.getPrivateKey().toString('hex').padStart(64,'0');
  env.VAPID_PRIVATE_KEY=Buffer.from(env.VAPID_PRIVATE_KEY,'hex').toString('base64url');
  env.VAPID_SUBJECT='mailto:admin@example.test';
  const sub={...subscription,options:{applicationServerKey:Buffer.from(env.VAPID_PUBLIC_KEY,'base64url')}};
  const manager={getSubscription:async()=>sub};
  const notification={permission:'granted'};
  const mocks={window:{PushManager:true,Notification:notification},Notification:notification,
    document:{documentElement:{lang:'ko'}},navigator:{serviceWorker:{ready:Promise.resolve({pushManager:manager})}}};
  for (const [k,value] of Object.entries(mocks)) {
    const previous=Object.getOwnPropertyDescriptor(globalThis,k);
    Object.defineProperty(globalThis,k,{configurable:true,value});
    t.after(()=>{if(previous) Object.defineProperty(globalThis,k,previous);else delete globalThis[k];});
  }
  let sent=0;
  t.mock.method(globalThis,'fetch',async(url,opts)=>{
    if(url==='/api/admin-push') return post(JSON.parse(opts.body),opts.headers);
    assert.equal(url,subscription.endpoint);
    assert.match(opts.headers.Authorization,/^vapid t=/);
    assert.equal(opts.redirect,'manual');
    assert.ok(opts.body.length>100);
    sent++;
    return new Response(null,{status:201});
  });
  const output={};
  const form={querySelector:()=>output,elements:{probeTitle:{value:message.title},probeBody:{value:message.body}}};
  const click=action=>updatePushAdmin(form,'admin-probe-'+action,env.SECURITY_ADMIN_SECRET);
  for (const action of ['prepare','register','send']) await click(action);
  assert.match(output.textContent,/대기/);
  await runAdminPush(env);
  await click('status');
  assert.match(output.textContent,/접수 완료/);
  assert.equal(sent,1);
  assert.deepEqual(snapshot(),before);
});
