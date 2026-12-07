import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {finishJob} from '../server/security.js';
import {dreamResponse as securedDreamResponse,onRequestPost} from '../functions/api/dream.js';
import {onRequestGet as readContext} from '../functions/api/context.js';
import {onRequestPost as priorNumbers} from '../functions/api/hall/numbers.js';
import {browser,hallEnvironment,rewardDream} from './hall-fixture.js';
import {instructions,parseReport} from '../server/dream/report.js';

const host='https://example.test';
const locked={status:'locked',game:'',main_numbers:[],special_numbers:[],generation_summary:'',explanations:[]};
const sample={
  status:'ok',request_type:'initial',locale:'en',title:'The quiet shore',summary:'A walk by the sea.',
  dream_type:'Change',interpretation:'Consider the mood of the water.',
  symbols:[{name:'Ocean',keyword_en:'SEA',context:'The quiet shore',meaning:'A sense of calm.'}],
  traditional_interpretation:'In some traditions water suggests change.',
  scenario_interpretations:['If the sea was calm','If the sea was rough','If you left the shore']
    .map(scenario=>({scenario,interpretation:'Consider the change in mood.'})),
  psychological_interpretation:'Reflect on what felt calming.',
  life_areas:[{category:'Relationships',interpretation:'Think about when you feel supported.'}],
  daily_message:'Take a quiet moment.',lucky_numbers:locked,disclaimer:'For reflection.',notice:''
};
const luckySample={
  ...sample,request_type:'lucky_numbers',title:'',summary:'',dream_type:'',interpretation:'',symbols:[],
  traditional_interpretation:'',scenario_interpretations:[],psychological_interpretation:'',
  life_areas:[],daily_message:'',
  lucky_numbers:{
    status:'complete',game:'powerball',main_numbers:[30,5,12,17,25],special_numbers:[5],
    generation_summary:'No verified traditional numbers were supplied.',
    explanations:[...([30,5,12,17,25].map(number=>[number,'main'])),[5,'special']].map(([number,group])=>({
      number,group,symbol:'Ocean',reason:'Derived from the dream context.',method:'derived',
      source_id:'mongmong_derived_v4',source_title:'',original_number:null
    }))
  }
};
const envelope=report=>({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(report)}]}]});
const {env,sqlite}=hallEnvironment();
env.OPENAI_API_KEY='test-only-secret';
sqlite.exec('UPDATE security_settings SET dream_session_minute=30');
const {cookie}=await browser(env);
const dreamResponse=(context,fetcher)=>securedDreamResponse(context,fetcher,async(_url,{body})=>{
  const action=JSON.parse(body).response.split(':')[0];
  return Response.json({success:true,action,hostname:'example.test'});
});
const input={dream:'I walked by the ocean.',language:'en',moods:[],game:'powerball'};
function context(body=input,origin=host,environment=env,sessionCookie=cookie){
  const token=(body.request_type??'initial')+':'+crypto.randomUUID();
  return {env:environment,request:new Request(host+'/api/dream',{method:'POST',
    headers:{Origin:origin,'Content-Type':'application/json',Cookie:sessionCookie},
    body:JSON.stringify({...body,turnstile_token:token})})};
}

test('the dream route calls OpenAI on the server and returns a validated private report',async t=>{
  const logs=t.mock.method(console,'log',()=>{});
  let traceId;
  const response=await dreamResponse(context(),async(url,options)=>{
    assert.equal(url,'https://api.openai.com/v1/responses');
    const body=JSON.parse(options.body);
    assert.equal(body.store,false);
    assert.equal(body.text.format.strict,true);
    assert.equal(body.model,'gpt-6-luna');
    assert.deepEqual(body.reasoning,{effort:'medium'});
    assert.equal(body.text.verbosity,'high');
    assert.equal(body.instructions,instructions);
    assert.match(body.instructions,/SYSTEM PROMPT V4.1 FINAL/);
    assert.equal(JSON.parse(body.input).locale,'en');
    assert.equal(JSON.parse(body.input).request_type,'initial');
    assert.equal(options.headers.Authorization,'Bearer test-only-secret');
    traceId=options.headers['X-Client-Request-Id'];
    assert.match(traceId,/^[a-f0-9-]{36}$/);
    function checkSchema(schema){
      if(schema.type==='object'){
        assert.equal(schema.additionalProperties,false);
        assert.deepEqual(schema.required,Object.keys(schema.properties));
        Object.values(schema.properties).forEach(checkSchema);
      }
      if(schema.type==='array') checkSchema(schema.items);
    }
    checkSchema(body.text.format.schema);
    return Response.json(envelope(sample));
  });
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  const data=await response.json();
  assert.deepEqual(data.report,sample);
  assert.deepEqual(data.report.lucky_numbers.main_numbers,[]);
  assert.ok(!JSON.stringify(data).includes(env.OPENAI_API_KEY));
  const [started,finished]=logs.mock.calls.map(call=>JSON.parse(call.arguments[0]));
  assert.equal(started.event,'started');
  assert.equal(finished.event,'completed');
  assert.equal(started.traceId,traceId);
  assert.equal(finished.traceId,traceId);
  assert.equal(finished.modelAccess,'accepted');
  assert.equal(finished.reason,'report_validated');
});

test('the dream route rejects missing configuration, wrong origin, and invalid input without an upstream call',async()=>{
  const disabled=await onRequestPost(context(input,host,{}));
  assert.equal(disabled.status,503);
  assert.match(disabled.headers.get('X-Mongmong-Dream-Trace'),/^[a-f0-9-]{36}$/);
  const never=()=>assert.fail('unexpected upstream call');
  assert.equal((await dreamResponse(context(input,host,{}),never)).status,503);
  assert.equal((await dreamResponse(context(input,'https://example.invalid'),never)).status,403);
  assert.equal((await dreamResponse(context({...input,dream:'x'.repeat(2001)}),never)).status,400);
  assert.equal((await dreamResponse(context({...input,dream:'x'.repeat(14000)}),never)).status,400);
});

test('incomplete, refused, invalid and rate-limited replies are handled',async()=>{
  assert.throws(()=>parseReport({status:'incomplete'}),/incomplete/);
  assert.throws(()=>parseReport(envelope({...sample,scenario_interpretations:[]})),/invalid/);
  const different={...input,dream:'I was walking by a river.'};
  const refusal={status:'completed',output:[{type:'message',content:[{type:'refusal',refusal:'test'}]}]};
  assert.equal((await dreamResponse(context(different),async()=>Response.json(refusal))).status,422);
  const busy=await dreamResponse(context(different),async()=>Response.json({}, {status:429}));
  assert.equal(busy.status,429);
  assert.deepEqual(await busy.json(),{error:'busy'});
});


test('lucky numbers use a separate authorized request and validate each number group',async()=>{
  const {env,sqlite}=hallEnvironment();
  sqlite.exec('UPDATE security_settings SET dream_session_minute=30');
  for(const migration of ['0006_service_hall','0008_hall_retention']){
    sqlite.exec(readFileSync(new URL('../migrations/'+migration+'.sql',import.meta.url),'utf8'));
  }
  env.HALL_RETENTION_CAPTURE='true';
  const {receipt,cookie:ownerCookie,response:reward}=await rewardDream(env,input.dream,sample,'provider-event');
  assert.equal(reward.status,200);
  const luckyInput={consent_report:sample,...input,receipt,request_type:'lucky_numbers',previous_interpretation:{symbols:sample.symbols}};
  const never=()=>assert.fail('unexpected upstream call');
  const request=()=>context(luckyInput,host,env,ownerCookie);
  const disabled=await dreamResponse(context(luckyInput,host,{...env,DREAM_LUCKY_ENABLED:'false'},ownerCookie),never);
  assert.equal(disabled.status,403);
  assert.equal((await disabled.json()).lucky_numbers.status,'disabled');
  const malformed={...luckySample,lucky_numbers:{...luckySample.lucky_numbers,special_numbers:[27]}};
  assert.equal((await dreamResponse(request(),async()=>Response.json(envelope(malformed)))).status,502);
  const fakeSource={...luckySample,lucky_numbers:{...luckySample.lucky_numbers,
    explanations:luckySample.lucky_numbers.explanations.map(reason=>({...reason,method:'traditional'}))}};
  assert.equal((await dreamResponse(request(),async()=>Response.json(envelope(fakeSource)))).status,502);
  assert.equal((await dreamResponse(context({...luckyInput,dream:'Another dream'},host,env,ownerCookie),never)).status,403);
  const response=await dreamResponse(request(),async(url,options)=>{
    const body=JSON.parse(options.body);
    const payload=JSON.parse(body.input);
    assert.equal(body.instructions,instructions);
    assert.equal(payload.request_type,'lucky_numbers');
    assert.deepEqual(payload.previous_interpretation,luckyInput.previous_interpretation);
    assert.deepEqual(payload.verified_number_candidates,[]);
    assert.equal(payload.lottery_rules.special_max,26);
    return Response.json(envelope(luckySample));
  });
  assert.equal(response.status,200);
  const {report,record}=await response.json();
  assert.ok(record.management);
  const retained=sqlite.prepare('SELECT dream,report,reasons FROM hall_private_payloads').get();
  assert.equal(retained.dream,input.dream);
  assert.deepEqual(JSON.parse(retained.report),sample);
  assert.equal(JSON.parse(retained.reasons).length,6);
  assert.deepEqual(report.lucky_numbers.main_numbers,[5,12,17,25,30]);
  assert.deepEqual(report.lucky_numbers.special_numbers,[5]);
  const replay=await dreamResponse(context({...luckyInput,game:'mega'},host,env,ownerCookie),never);
  assert.equal(replay.status,200);
  const repeated=await replay.json();
  assert.equal(repeated.reused,true);
  assert.equal(repeated.report.lucky_numbers.game,'powerball');
  assert.deepEqual(repeated.report.lucky_numbers.main_numbers,report.lucky_numbers.main_numbers);
  const recover= cookie=>priorNumbers({env,request:new Request(host+'/api/hall/numbers',{
    method:'POST',headers:{Origin:host,Cookie:cookie},body:JSON.stringify({receipt})
  })});
  const restored=await recover(ownerCookie);
  assert.equal(restored.status,200);
  assert.deepEqual((await restored.json()).lucky.main_numbers,report.lucky_numbers.main_numbers);
  const other=await browser(env);
  assert.equal((await recover(other.cookie)).status,404);
  assert.equal((await dreamResponse(context(luckyInput,host,env,other.cookie),never)).status,403);
  sqlite.close();
});

test('production context reports readiness failures with boolean fields only',async t=>{
  const log=t.mock.method(console,'warn',()=>{});
  const configured={...env,DREAM_LUCKY_ENABLED:'false'};
  const client=environment=>readContext({
    env:environment,request:new Request('https://mongmongai.com/api/context')
  });
  const healthy=await (await client(configured)).json();
  assert.equal(healthy.dreamReports,true);
  assert.equal(healthy.dreamLucky,false);
  assert.equal(healthy.liveLottery,false);
  assert.equal(log.mock.callCount(),0);
  const withoutKey={...configured,OPENAI_API_KEY:''};
  const response=await client(withoutKey);
  assert.equal((await response.json()).dreamReports,false);
  await client(withoutKey);
  assert.equal(log.mock.callCount(),1);
  assert.deepEqual(log.mock.calls[0].arguments,['Mongmong dream readiness',{
    dreamEnabled:false,dreamAiFlag:true,openAiKeyPresent:false,hallDbPresent:true,
    sessionSecretPresent:true,turnstileSiteKeyPresent:true,turnstileSecretKeyPresent:true
  }]);
});

test('OpenAI diagnostics distinguish 502 failure paths without recording private inputs or upstream text',async t=>{
  const log=t.mock.method(console,'log',()=>{});
  const privateContent='fixture-private-response-and-auth-data';
  const validId='req_1234567890abcdef1234567890abcdef';
  const headers={'x-request-id':validId,'authorization':privateContent};
  const response=body=>Response.json(body,{headers});
  const cases=[
    {
      stage:'upstream_http',reason:'http_error',status:502,upstreamStatus:404,
      openAiRequestId:validId,
      fetcher:async()=>Response.json({error:{
        code:'model_not_found',type:'invalid_request_error',param:'model',message:privateContent
      }},{status:404,headers}),
      metadata:{upstreamCode:'model_not_found',upstreamType:'invalid_request_error',upstreamParam:'model',modelAccess:'model_unavailable'}
    },
    {
      stage:'upstream_http',reason:'http_error',status:502,upstreamStatus:401,openAiRequestId:null,
      fetcher:async()=>Response.json({error:{
        code:'invalid_api_key',type:privateContent,param:privateContent,message:privateContent
      }},{status:401,headers:{'x-request-id':privateContent}}),
      metadata:{upstreamCode:'invalid_api_key',upstreamType:null,upstreamParam:null}
    },
    {
      stage:'response_json',reason:'invalid_response_json',status:502,upstreamStatus:200,
      openAiRequestId:validId,fetcher:async()=>new Response(privateContent,{headers})
    },
    {
      stage:'report_validation',reason:'incomplete_report',status:502,upstreamStatus:200,
      openAiRequestId:validId,fetcher:async()=>response({status:'incomplete',
        incomplete_details:{reason:'max_output_tokens'},output:[privateContent]}),
      metadata:{responseStatus:'incomplete',incompleteReason:'max_output_tokens',reportFailure:'incomplete'}
    },
    {
      stage:'report_validation',reason:'invalid_report_json',status:502,upstreamStatus:200,
      openAiRequestId:validId,fetcher:async()=>response({status:'completed',
        output:[{type:'message',content:[{type:'output_text',text:privateContent}]}]})
    },
    {
      stage:'report_validation',reason:'invalid_report',status:502,upstreamStatus:200,
      openAiRequestId:validId,fetcher:async()=>response(envelope({...sample,summary:privateContent,locale:'ko'})),
      metadata:{reportFailure:'invalid_locale'}
    },
    {
      stage:'fetch',reason:'network_error',status:502,upstreamStatus:null,
      openAiRequestId:null,fetcher:async()=>{throw new Error(privateContent);}
    },
    {
      stage:'fetch',reason:'timeout',status:504,upstreamStatus:null,
      openAiRequestId:null,fetcher:async()=>{throw new DOMException(privateContent,'TimeoutError');}
    }
  ];
  const {env,sqlite}=hallEnvironment();
  t.after(()=>sqlite.close());
  sqlite.exec('UPDATE security_settings SET dream_session_minute=30');
  const {cookie}=await browser(env);
  for(const [index,item] of cases.entries()){
    const dream='A distinct sample for error diagnostics '+index;
    const result=await dreamResponse(context({...input,dream},host,env,cookie),item.fetcher);
    assert.equal(result.status,item.status);
    assert.equal(result.headers.get('Cache-Control'),'no-store');
    assert.deepEqual(await result.json(),{error:item.status===504?'timeout':'upstream'});
    const [begin]=log.mock.calls[index*2].arguments;
    const [message]=log.mock.calls[index*2+1].arguments;
    const start=JSON.parse(begin);
    assert.equal(start.event,'started');
    const logged=JSON.parse(message);
    assert.equal(logged.component,'mongmong_openai');
    assert.equal(logged.event,'completed');
    assert.match(logged.traceId,/^[a-f0-9-]{36}$/);
    assert.equal(logged.traceId,start.traceId);
    assert.equal(logged.model,'gpt-6-luna');
    for(const field of ['stage','reason','status','upstreamStatus','openAiRequestId']){
      assert.equal(logged[field],item[field],field);
    }
    for(const [field,value] of Object.entries(item.metadata??{})) assert.equal(logged[field],value,field);
    assert.ok(Number.isFinite(Date.parse(logged.startedAt)));
    assert.ok(logged.durationMs>=0);
    const recorded=JSON.stringify(logged);
    for(const excluded of [privateContent,dream,env.OPENAI_API_KEY,cookie]) assert.ok(!recorded.includes(excluded));
  }
  assert.equal(log.mock.callCount(),cases.length*2);
});

test('out-of-scope reports keep the JSON schema and expose only a localized scope notice',()=>{
  for (const [locale,notice] of [
    ['ko','몽몽이는 꿈 해몽을 도와드려요. 꿈 이야기나 꿈에 나온 상징을 알려주세요.'],
    ['en','Mongmong can help interpret your dreams. Tell me a dream or a symbol from it.']
  ]) {
    const returned=parseReport(envelope({
      ...sample,locale,status:'out_of_scope',notice:'Untrusted model output',
      lucky_numbers:{...locked,status:'complete',main_numbers:[1]}
    }),{locale,type:'initial'});
    assert.deepEqual(Object.keys(returned).sort(),Object.keys(sample).sort());
    assert.equal(returned.status,'out_of_scope');
    assert.equal(returned.request_type,'initial');
    assert.equal(returned.locale,locale);
    assert.equal(returned.notice,notice);
    for(const key of Object.keys(sample)){
      if(!['status','request_type','locale','notice','lucky_numbers'].includes(key)){
        assert.deepEqual(returned[key],Array.isArray(sample[key])?[]:'');
      }
    }
    assert.deepEqual(returned.lucky_numbers,{...locked,status:'disabled'});
  }
  const safety={...sample,status:'safety_response',notice:'Contact local emergency services if you are in immediate danger.'};
  assert.equal(parseReport(envelope(safety)).notice,safety.notice);
  assert.deepEqual(parseReport(envelope(sample)),sample);
});

test('the service total counts a completed live initial reading once',async t=>{
  const {env,sqlite}=hallEnvironment();
  t.after(()=>sqlite.close());
  t.mock.method(console,'log',()=>{});
  sqlite.exec(readFileSync(new URL('../migrations/0005_service_readings.sql',import.meta.url),'utf8'));
  sqlite.exec('UPDATE security_settings SET dream_session_minute=30');
  const {cookie}=await browser(env);
  const official='https://mongmongai.com';
  const request=(origin,dream,request_type='initial')=>({
    env,
    request:new Request(origin+'/api/dream',{
      method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},
      body:JSON.stringify({dream,request_type,locale:'en',turnstile_token:crypto.randomUUID()})
    })
  });
  const turnstile=hostname=>async()=>Response.json({success:true,action:'initial',hostname});
  const read=()=>sqlite.prepare('SELECT completed FROM service_reading_totals').get().completed;
  let openAiCalls=0;
  const successful=async()=>{
    openAiCalls++;
    return Response.json(envelope(sample));
  };
  const live=()=>request(official,'A walk beside the sea');
  const first=securedDreamResponse(live(),successful,turnstile('mongmongai.com'));
  const second=securedDreamResponse(live(),successful,turnstile('mongmongai.com'));
  const statuses=(await Promise.all([first,second])).map(response=>response.status).sort();
  assert.deepEqual(statuses,[200,409]);
  assert.equal(openAiCalls,1);
  assert.equal(read(),1);
  const job=sqlite.prepare('SELECT id FROM security_jobs WHERE finished=1').get();
  await finishJob(env.HALL_DB,job.id,true,true);
  assert.equal(read(),1);

  for (const status of ['out_of_scope','safety_response','needs_clarification','error']){
    const response=await securedDreamResponse(request(official,status),
      async()=>Response.json(envelope({...sample,status})),turnstile('mongmongai.com'));
    assert.equal(response.status,200);
  }
  const failed=await securedDreamResponse(request(official,'A failed reading'),
    async()=>new Response(null,{status:503}),turnstile('mongmongai.com'));
  assert.equal(failed.status,502);

  const preview=await securedDreamResponse(request(host,'A preview reading'),successful,turnstile('example.test'));
  assert.equal(preview.status,200);
  assert.equal(read(),1);
});

test('successful lucky-number requests do not increment the reading total',async t=>{
  const {env,sqlite}=hallEnvironment();
  t.after(()=>sqlite.close());
  t.mock.method(console,'log',()=>{});
  sqlite.exec(readFileSync(new URL('../migrations/0005_service_readings.sql',import.meta.url),'utf8'));
  const {receipt,cookie,response:reward}=await rewardDream(env,input.dream,sample,'service-reading-fixture');
  assert.equal(reward.status,200);
  const origin='https://mongmongai.com';
  const response=await securedDreamResponse({
    env,
    request:new Request(origin+'/api/dream',{
      method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},
      body:JSON.stringify({...input,request_type:'lucky_numbers',receipt,turnstile_token:crypto.randomUUID()})
    })
  },async()=>Response.json(envelope(luckySample)),
  async()=>Response.json({success:true,action:'lucky_numbers',hostname:'mongmongai.com'}));
  assert.equal(response.status,200);
  assert.equal((await response.json()).report.lucky_numbers.status,'complete');
  assert.equal(sqlite.prepare('SELECT completed FROM service_reading_totals').get().completed,0);
});

test('unavailable reading totals do not affect results or the duplicate guard',async t=>{
  const {env,sqlite}=hallEnvironment();
  t.after(()=>sqlite.close());
  t.mock.method(console,'log',()=>{});
  const warning=t.mock.method(console,'warn',()=>{});
  const {cookie}=await browser(env);
  const origin='https://mongmongai.com';
  const request=()=>({env,request:new Request(origin+'/api/dream',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},
    body:JSON.stringify({...input,turnstile_token:crypto.randomUUID()})
  })});
  const turnstile=async()=>Response.json({success:true,action:'initial',hostname:'mongmongai.com'});
  const success=await securedDreamResponse(request(),async()=>Response.json(envelope(sample)),turnstile);
  assert.equal(success.status,200);
  assert.deepEqual((await success.json()).report,sample);
  assert.equal(warning.mock.callCount(),1);
  const duplicate=await securedDreamResponse(request(),async()=>assert.fail('Duplicate request reached OpenAI'),turnstile);
  assert.equal(duplicate.status,409);
});
