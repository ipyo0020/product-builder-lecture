import {test} from 'node:test';
import assert from 'node:assert/strict';
import {browser,hallEnvironment,rewardDream} from './hall-fixture.js';
import {onRequestGet as context} from '../functions/api/context.js';
import {dreamResponse} from '../functions/api/dream.js';
import {onRequestGet as loadSettings,onRequestPut as saveSettings} from '../functions/api/security.js';
import {onRequestPost as prepareAd} from '../functions/api/hall/ad.js';
import {allowRate,getSession,purgeSecurity} from '../server/security.js';

const origin='https://example.test';
const noCall=()=>assert.fail('unexpected OpenAI request');
const turnstile=async (url,options)=>{
  assert.equal(url,'https://challenges.cloudflare.com/turnstile/v0/siteverify');
  const input=JSON.parse(options.body);
  assert.equal(input.secret,'siteverify-secret');
  assert.ok(input.response);
  return Response.json({success:true,hostname:'example.test',action:'initial'});
};
const emptyReport={
  status:'out_of_scope',request_type:'initial',locale:'ko',title:'',summary:'',dream_type:'',interpretation:'',
  symbols:[],traditional_interpretation:'',scenario_interpretations:[],psychological_interpretation:'',
  life_areas:[],daily_message:'',lucky_numbers:{
    status:'locked',game:'',main_numbers:[],special_numbers:[],generation_summary:'',explanations:[]
  },disclaimer:'',notice:'꿈 내용을 입력해 주세요.'
};
const openai=()=>Response.json({status:'completed',usage:{input_tokens:100,output_tokens:20},
  output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(emptyReport)}]}]});

function dream(env,cookie,dream_text,turnstile_token=crypto.randomUUID()) {
  return {env,request:new Request(origin+'/api/dream',{
    method:'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},
    body:JSON.stringify({dream_text,locale:'ko',turnstile_token})
  })};
}

test('secure cookie is issued once, rejected if tampered with, and expires',async()=>{
  const {env,sqlite}=hallEnvironment();
  const request=new Request(origin+'/api/context');
  const first=await context({request,env});
  const header=first.headers.get('Set-Cookie');
  assert.match(header,/^__Host-mongmong=.*; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=86400$/);
  const status=await first.json();
  assert.equal(status.turnstileSiteKey,env.TURNSTILE_SITE_KEY);
  assert.equal(status.dreamReports,true);
  const withoutDatabase=await context({request,env:{...env,HALL_DB:undefined}});
  assert.equal((await withoutDatabase.json()).dreamReports,false);
  const cookie=header.split(';')[0];
  const signed=new Request(request,{headers:{Cookie:cookie}});
  const session=await getSession(signed,env);
  assert.ok(session?.id);
  assert.equal((await context({request:signed,env})).headers.get('Set-Cookie'),null);
  assert.equal(await getSession(signed,env,session.expiry),null);
  const changed=cookie.slice(0,-1)+(cookie.endsWith('a')?'b':'a');
  assert.equal(await getSession(new Request(request,{headers:{Cookie:changed}}),env),null);
  assert.equal((await dreamResponse(dream(env,changed,'꿈'),noCall,turnstile)).status,403);
  sqlite.close();
});

test('Turnstile checks host and action, consumes tokens globally, and same session jobs cannot overlap',async()=>{
  const {env,sqlite}=hallEnvironment();
  const {cookie}=await browser(env);
  const {cookie:other}=await browser(env);
  const bad=await dreamResponse(dream(env,cookie,'잘못된 호스트'),noCall,async()=>
    Response.json({success:true,hostname:'forged.example',action:'initial'}));
  assert.equal((await bad.json()).error,'turnstile');
  const wrongAction=await dreamResponse(dream(env,cookie,'다른 작업'),noCall,async()=>
    Response.json({success:true,hostname:'example.test',action:'lucky_numbers'}));
  assert.equal((await wrongAction.json()).error,'turnstile');

  let signal;
  let release;
  const entered=new Promise(resolve=>{signal=resolve;});
  const wait=new Promise(resolve=>{release=resolve;});
  const token=crypto.randomUUID();
  const first=dreamResponse(dream(env,cookie,'첫 해몽',token),async()=>{
    signal();
    await wait;
    return openai();
  },turnstile);
  await entered;
  try {
    const overlap=await dreamResponse(dream(env,cookie,'완전히 다른 꿈'),noCall,turnstile);
    assert.equal((await overlap.json()).error,'duplicate');
    const replay=await dreamResponse(dream(env,other,'다른 세션에서 토큰 재사용',token),noCall,noCall);
    assert.equal((await replay.json()).error,'turnstile');
  } finally {release();}
  assert.equal((await first).status,200);
  const repeated=await dreamResponse(dream(env,cookie,'첫 해몽'),noCall,turnstile);
  assert.equal((await repeated.json()).error,'duplicate');
  sqlite.close();
});

test('admin limits apply atomically to requests and estimated cost before calling OpenAI',async()=>{
  const {env,sqlite}=hallEnvironment();
  const {cookie}=await browser(env);
  const audit=(handler,secret,settings)=>handler({env,request:new Request(origin+'/api/security',{
    method:settings?'PUT':'GET',headers:{Origin:origin,Authorization:'Bearer '+secret},
    body:settings?JSON.stringify(settings):undefined
  })});
  assert.equal((await audit(loadSettings,'wrong')).status,403);
  const {settings}=await (await audit(loadSettings,env.SECURITY_ADMIN_SECRET)).json();
  settings.daily_requests=1;
  settings.daily_microusd=1;
  assert.equal((await audit(saveSettings,env.SECURITY_ADMIN_SECRET,settings)).status,200);
  const rejected=await dreamResponse(dream(env,cookie,'예산보다 큰 요청'),noCall,turnstile);
  assert.equal((await rejected.json()).error,'daily_limit');
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM security_usage').get().count,0);
  settings.daily_microusd=50000;
  assert.equal((await audit(saveSettings,env.SECURITY_ADMIN_SECRET,settings)).status,200);
  const another=await browser(env);
  const calls=await Promise.all([
    dreamResponse(dream(env,cookie,'예산 안에서 허용'),openai,turnstile),
    dreamResponse(dream(env,another.cookie,'추가 요청 불가'),openai,turnstile)
  ]);
  assert.deepEqual(calls.map(item=>item.status).sort(),[200,429]);
  const result=await (await audit(loadSettings,env.SECURITY_ADMIN_SECRET)).json();
  assert.deepEqual(result.usage,{requests:1,microusd:23});
  sqlite.close();
});

test('IP and session limits apply independently and temporary security data is purged',async()=>{
  const {env,sqlite}=hallEnvironment();
  sqlite.exec('UPDATE security_settings SET dream_ip_minute=1,dream_session_minute=1');
  const request=ip=>new Request(origin,{headers:{'CF-Connecting-IP':ip}});
  const first=(await browser(env)).session;
  const other=(await browser(env)).session;
  const now=2000000000;
  assert.equal(await allowRate(request('192.0.2.1'),env,first,'dream',now),true);
  assert.equal(await allowRate(request('192.0.2.1'),env,other,'dream',now),false);
  assert.equal(await allowRate(request('192.0.2.2'),env,first,'dream',now),false);
  assert.equal(await allowRate(request('192.0.2.3'),env,other,'dream',now),true);
  const observed=sqlite.prepare('SELECT subject FROM security_rate').all();
  assert.ok(observed.every(row=>!row.subject.includes('192.0.2.')));
  await purgeSecurity(env.HALL_DB,now+600);
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM security_rate').get().count,0);
  sqlite.close();
});

test('verified rewards reject copied receipts, reused provider events, and invalid permits',async()=>{
  const {env,sqlite}=hallEnvironment();
  const first=await rewardDream(env,'첫 꿈',emptyReport,'unique-event');
  assert.equal(first.response.status,200);
  assert.equal((await first.callback(first.event)).status,200);
  const other=await browser(env);
  const copied=await prepareAd({env,request:new Request(origin+'/api/hall/ad',{
    method:'POST',headers:{Origin:origin,Cookie:other.cookie},
    body:JSON.stringify({receipt:first.receipt})
  })});
  assert.equal(copied.status,403);
  const invalid=await first.callback({...first.event,eventId:'event-with-wrong-permit',permitId:crypto.randomUUID()});
  assert.equal(invalid.status,409);
  const reused=await rewardDream(env,'다른 꿈',emptyReport,'unique-event');
  assert.equal(reused.response.status,409);
  assert.equal(sqlite.prepare('SELECT count(*) AS count FROM hall_rewards').get().count,1);
  sqlite.exec('UPDATE security_settings SET ad_ip_ten_minutes=0');
  const limited=await prepareAd({env,request:new Request(origin+'/api/hall/ad',{
    method:'POST',headers:{Origin:origin,Cookie:first.cookie},
    body:JSON.stringify({receipt:first.receipt})
  })});
  assert.equal(limited.status,429);
  assert.equal(sqlite.prepare("SELECT hits FROM security_signals WHERE kind='ad_rate_limited'").get().hits,1);
  sqlite.close();
});
