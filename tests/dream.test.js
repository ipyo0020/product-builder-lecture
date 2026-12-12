import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {siteOrigin} from '../app/site.js';
import {allowPickleReading,getPickleSession} from '../server/pickle.js';
import {onRequestGet as pickleForm,onRequestPost as pickleLogin} from '../functions/api/pickle/login.js';
import {finishJob} from '../server/security.js';
import {dreamResponse as securedDreamResponse,onRequestPost} from '../functions/api/dream.js';
import {onRequestGet as readSecurity} from '../functions/api/security.js';
import {onRequestGet as readContext} from '../functions/api/context.js';
import {onRequestPost as priorNumbers} from '../functions/api/hall/numbers.js';
import {browser,hallEnvironment} from './hall-fixture.js';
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
  daily_message:'Take a quiet moment.',lucky_numbers:{...locked,status:'disabled'},disclaimer:'For reflection.',notice:''
};
const envelope=report=>({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(report)}]}]});
const {env,sqlite}=hallEnvironment();
sqlite.exec(readFileSync(new URL('../migrations/0006_service_hall.sql',import.meta.url),'utf8'));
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
  assert.deepEqual({...data.report,lucky_numbers:sample.lucky_numbers},sample);
  assert.equal(data.report.lucky_numbers.main_numbers.length,5);
  assert.ok(data.record.round>0);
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


test('free numbers are saved and recoverable only by the owning browser',async t=>{
  const {env,sqlite}=hallEnvironment();
  t.after(()=>sqlite.close());
  sqlite.exec(readFileSync(new URL('../migrations/0006_service_hall.sql',import.meta.url),'utf8'));
  Object.assign(env,{HALL_SESSION_SECRET:undefined,HALL_REWARD_SECRET:undefined,HALL_REWARDED_ADS_ENABLED:'false',DREAM_LUCKY_ENABLED:'false'});
  const {cookie:owner}=await browser(env);
  const result=await dreamResponse(context(input,host,env,owner),async()=>Response.json(envelope(sample)));
  assert.equal(result.status,200);
  const {hall,report,record}=await result.json();
  assert.ok(record.round>0 && record.management);
  const saved=sqlite.prepare('SELECT game,numbers,special FROM service_hall_us_issuances').get();
  assert.equal(saved.game,'powerball');
  assert.deepEqual(JSON.parse(saved.numbers),report.lucky_numbers.main_numbers);
  assert.deepEqual([saved.special],report.lucky_numbers.special_numbers);
  assert.match(sqlite.prepare('SELECT provider_event FROM hall_rewards').get().provider_event,/^free-reading:/);
  const recover=cookie=>priorNumbers({env,request:new Request(host+'/api/hall/numbers',{
    method:'POST',headers:{Origin:host,Cookie:cookie},body:JSON.stringify({receipt:hall.receipt})
  })});
  const restored=await recover(owner);
  assert.equal(restored.status,200);
  const data=await restored.json();
  assert.equal(data.record.round,record.round);
  const {verifyHall}=await import('../server/hall.js');
  assert.equal((await verifyHall(env,record.management)).kind,'management');
  assert.equal((await verifyHall({...env,HALL_SESSION_SECRET:'new-separate-key'},hall.receipt)).kind,'dream');
  assert.deepEqual(data.lucky.main_numbers,report.lucky_numbers.main_numbers);
  assert.equal((await recover((await browser(env)).cookie)).status,404);
  const never=()=>assert.fail('unexpected upstream call');
  assert.equal((await dreamResponse(context(input,host,env,owner),never)).status,409);
  const legacyRequest={...input,request_type:'lucky_numbers',receipt:hall.receipt};
  const replay=await dreamResponse(context(legacyRequest,host,env,owner),never);
  assert.equal(replay.status,200);
  assert.equal((await replay.json()).reused,true);
  assert.equal((await dreamResponse(context({...legacyRequest,receipt:'invalid'},host,env,owner),never)).status,403);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM service_hall_us_issuances').get().n,1);
});

test('interpretation ignores missing or malformed model numbers and the symbol catalog supplies a valid fallback',async()=>{
  const {dreamNumbers}=await import('../server/dream/lucky.js');
  const {games,ruleFor,validNumbers}=await import('../app/lottery.js');
  const {lucky_numbers,...withoutNumbers}=sample;
  assert.deepEqual(parseReport(envelope(withoutNumbers)),sample);
  assert.deepEqual(parseReport(envelope({...sample,lucky_numbers:{status:'complete',main_numbers:[99]}})),sample);
  for (const game of Object.keys(games)) {
    const failed=dreamNumbers(game,'reading-id','파도가 일던 바다를 걸었어요.',sample,()=>{throw Error('generator');});
    const malformed=dreamNumbers(game,'reading-id','파도가 일던 바다를 걸었어요.',sample,()=>({numbers:[99],special:99}));
    assert.deepEqual(failed,malformed);
    const rule=ruleFor(games[game]);
    assert.ok(validNumbers(failed.main_numbers,rule.count,rule.max));
    assert.ok(validNumbers(failed.special_numbers,rule.special==='ball'?1:0,rule.specialMax));
  }
});

test('production context reports readiness failures with boolean fields only',async t=>{
  const log=t.mock.method(console,'warn',()=>{});
  const configured={...env,DREAM_LUCKY_ENABLED:'false'};
  const client=environment=>readContext({
    env:environment,request:new Request('https://mongmongai.com/api/context')
  });
  const healthy=await (await client(configured)).json();
  assert.equal(healthy.dreamReports,true);
  assert.equal(healthy.dreamLucky,true);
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

test('unavailable reading totals do not affect results or the duplicate guard',async t=>{
  const {env,sqlite}=hallEnvironment();
  t.after(()=>sqlite.close());
  t.mock.method(console,'log',()=>{});
  const warning=t.mock.method(console,'warn',()=>{});
  const {cookie}=await browser(env);
  const origin='https://mongmongai.com';
  const request=()=>({env,request:new Request(origin+'/api/dream',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie:cookie},
    body:JSON.stringify({...input,game:'lotto645',turnstile_token:crypto.randomUUID()})
  })});
  const turnstile=async()=>Response.json({success:true,action:'initial',hostname:'mongmongai.com'});
  const success=await securedDreamResponse(request(),async()=>Response.json(envelope(sample)),turnstile);
  assert.equal(success.status,200);
  const data=await success.json();
  assert.deepEqual({...data.report,lucky_numbers:sample.lucky_numbers},sample);
  assert.equal(data.report.lucky_numbers.main_numbers.length,6);
  assert.equal(warning.mock.callCount(),1);
  const duplicate=await securedDreamResponse(request(),async()=>assert.fail('Duplicate request reached OpenAI'),turnstile);
  assert.equal(duplicate.status,409);
});

for (const enabled of [false,true]) test('single match text publication '+enabled+' for all three games',async t=>{
  const {sqlite,env}=hallEnvironment();
  t.after(()=>sqlite.close());
  t.mock.method(console,'log',()=>{});
  for(const migration of ['0005_service_readings','0006_service_hall','0007_lottery_sync','0008_hall_retention','0009_hall_anonymous_publication','0011_hall_story_choices']){
    sqlite.exec(readFileSync(new URL('../migrations/'+migration+'.sql',import.meta.url),'utf8'));
  }
  Object.assign(env,{HALL_RETENTION_CAPTURE:'true',HALL_ANONYMOUS_PUBLICATION:'true'});
  const {syncKorea}=await import('../server/hall.js');
  const {onRequestGet:viewHall}=await import('../functions/api/hall.js');
  const {readHallStats,syncServiceHallDraws}=await import('../server/stats-hall.js');
  const {compareUsIssuances,hallRetentionStatus}=await import('../server/hall-retention.js');
  const combinations={};
  if (enabled) env.HALL_STORY_APPROVAL='text-v1';
  const {reconcileChoices}=await import('../server/hall-choices.js');
  const {onRequestPost:manage}=await import('../functions/api/hall/manage.js');
  const codes={};
  const choose=(code,action='accept-story')=>manage({env,request:new Request(host+'/api/hall/manage',{
    method:'POST',headers:{Origin:host},body:JSON.stringify({code,action,notice:'text-v1'})
  })});

  for (const game of ['lotto645','powerball','mega']) {
    const {cookie}=await browser(env);
    const source='I walked by the quiet ocean.';
    const issued=await dreamResponse(context({...input,dream:source,game,story_notice:'text-v1',hall_notice:'anonymous-hall-v3',hall_public_consent:game!=='mega'},host,env,cookie),
      async(_url,{body})=>{
        const schema=JSON.parse(body).text.format.schema;
        assert.equal(schema.required.includes('public_safety'),enabled);
        if (enabled) return Response.json(envelope({...sample,public_safety:'safe',
          public_dream_title:'A walk by the ocean',public_dream_keywords:['ocean','quiet','walk'],
          public_dream_summary:'A walk by the quiet ocean.',public_interpretation_summary:'A theme of change.'}));
        return Response.json(envelope(sample));
      });
    assert.equal(issued.status,200);
    const {report,record,generalGuide}=await issued.json();
    codes[game]=record.management;
    assert.equal(record.story,undefined);
    assert.equal(generalGuide,undefined);
    assert.ok(record.management && record.round>0);
    assert.ok(!Object.keys(report).some(field=>field.startsWith('public_')));
    const {main_numbers:numbers,special_numbers:special}=report.lucky_numbers;
    combinations[game]={numbers,special};
    const stored=sqlite.prepare(`SELECT p.dream,p.report,p.reasons,e.round,e.cutoff,e.numbers
      FROM hall_private_payloads p JOIN (
        SELECT id,round,cutoff,numbers FROM hall_entries UNION ALL
        SELECT id,round,cutoff,numbers FROM service_hall_us_issuances
      ) e ON e.id=p.id WHERE p.game=?`).get(game);
    assert.equal(stored.dream,source);
    assert.deepEqual(JSON.parse(stored.report),sample);
    assert.deepEqual(JSON.parse(stored.numbers),numbers);
    assert.equal(JSON.parse(stored.reasons).length,6);
    assert.ok(stored.round>0 && Number.isFinite(Date.parse(stored.cutoff)));
  }
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS total FROM hall_stories').get().total,0);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS total FROM hall_anonymous_publications').get().total,0);

  const kr=sqlite.prepare('SELECT round,cutoff FROM hall_entries').get();
  const koreanDate=kr.cutoff.slice(0,10);
  const korean={ltEpsd:kr.round,ltRflYmd:koreanDate.replaceAll('-',''),bnsWnNo:Array.from({length:45},(_,i)=>i+1).find(n=>!combinations.lotto645.numbers.includes(n)),
    ...Object.fromEntries(combinations.lotto645.numbers.map((number,index)=>['tm'+(index+1)+'WnNo',number]))};
  const comparisonTime=new Date(Date.now()+8*86_400_000);
  const official=async url=>{
    if (url.hostname==='www.dhlottery.co.kr') return Response.json({data:{list:[korean]}});
    const game=url.pathname.includes('d6yy-54nr')?'powerball':'mega';
    const {round}=sqlite.prepare('SELECT round FROM service_hall_us_issuances WHERE game=?').get(game);
    const ymd=String(round);
    const date=ymd.slice(0,4)+'-'+ymd.slice(4,6)+'-'+ymd.slice(6);
    const {numbers,special}=combinations[game];
    return Response.json([{draw_date:date+'T00:00:00',
      winning_numbers:(game==='powerball'?[...numbers,...special]:numbers).join(' '),mega_ball:String(special[0])}]);
  };
  await reconcileChoices(env);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM hall_story_choices WHERE published IS NOT NULL').get().n,0);
  await syncKorea(env.HALL_DB,comparisonTime,official);
  await syncServiceHallDraws(env.HALL_DB,comparisonTime,official);
  await compareUsIssuances(env.HALL_DB,comparisonTime);
  const stats=await readHallStats(env.HALL_DB);
  assert.equal(stats.matches,3);
  for (const game of Object.keys(combinations)) assert.equal(stats.byGame[game].byTier[1],1);

  for (const game of Object.keys(combinations)) {
    const response=await viewHall({env,request:new Request(host+'/api/hall?game='+game+'&lang=en')});
    assert.equal(response.status,200);
    const page=await response.json();
    assert.equal(page.stats.matches,1);
    assert.equal(page.records[0].tier,1);
    assert.deepEqual(page.records[0].numbers,combinations[game].numbers);
    assert.equal(page.records[0].summary,null);
    assert.equal(page.records[0].generalGuide,undefined);
    assert.equal(page.hasPublishedStories,false);
    assert.doesNotMatch(JSON.stringify(page),/The quiet shore|I walked by the quiet ocean|free-reading:/);
    for (const key of ['dream','report','reasons','owner_key','revealed_at']) assert.ok(!(key in page.records[0]));
  }
  assert.equal(sqlite.prepare("SELECT COUNT(*) AS total FROM sqlite_master WHERE name='hall_public_cards'").get().total,0);
  const preview=await hallRetentionStatus(env.HALL_DB,comparisonTime);
  assert.equal(preview.queue.reduce((total,row)=>total+row.scheduled,0),3);
  assert.equal(preview.log.length,0);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS total FROM hall_private_payloads').get().total,3);

  if (enabled) {
    const page=async game=>(await viewHall({env,request:new Request(host+'/api/hall?game='+game+'&lang=en')})).json();
    await reconcileChoices(env);
    await reconcileChoices(env);
    for (const game of Object.keys(codes)) {
      const records=(await page(game)).records;
      assert.equal(records.length,1);
      assert.ok(records.every(row=>row.summary));
      const item=records[0];
      assert.deepEqual(item.summary.keywords,['ocean','quiet','walk']);
      const koreanPage=await (await viewHall({env,request:new Request(host+'/api/hall?game='+game+'&lang=ko')})).json();
      assert.match(koreanPage.records[0].summary.title,/바다/);
      assert.match(item.summary.interpretation,/change/);
      assert.deepEqual(Object.keys(item.summary),['title','keywords','content','interpretation']);
      const stored=sqlite.prepare('SELECT summary_en FROM hall_story_choices WHERE game=?').get(game);
      assert.deepEqual(item.summary,JSON.parse(stored.summary_en));
      sqlite.prepare("UPDATE hall_story_choices SET summary_en='secret' WHERE game=?").run(game);
      assert.equal((await page(game)).records[0].summary,null);
      sqlite.prepare('UPDATE hall_story_choices SET summary_en=? WHERE game=?').run(stored.summary_en,game);
      assert.doesNotMatch(JSON.stringify(item),/I walked|owner_key|management/);
      delete env.HALL_STORY_APPROVAL;
      assert.equal((await page(game)).records[0].summary,null);
      env.HALL_STORY_APPROVAL='text-v1';
      assert.equal((await choose(codes[game],'withdraw')).status,200);
      assert.equal((await page(game)).records[0].summary,null);
      assert.equal((await choose(codes[game])).status,400);
    }
  } else assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM hall_story_choices').get().n,0);
});

test('Pickle browser login grants only initial dream readings and can be revoked', async t=>{
  t.mock.method(console,'log',()=>{});
  const warnings=t.mock.method(console,'warn',()=>{});
  const {env,sqlite}=hallEnvironment();
  env.HALL_RETENTION_CAPTURE='true';
  const key='ab'.repeat(32);
  const now=Math.floor(Date.now()/1000);
  env.PICKLE_CREDENTIAL=key+'.'+(now+365*86400);
  const loginUrl=siteOrigin+'/api/pickle/login';
  const contextUrl=siteOrigin+'/api/context';
  const login=(value,origin=siteOrigin,url=loginUrl)=>pickleLogin({env,request:new Request(url,{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({key:value})
  })});
  const page=pickleForm({request:new Request(loginUrl)});
  assert.equal(page.status,200);
  assert.match(page.headers.get('Content-Security-Policy'),/frame-ancestors 'none'/);
  assert.equal(page.headers.get('Referrer-Policy'),'same-origin');
  assert.match(await page.text(),/type="password"/);
  for (const response of await Promise.all([
    login('ef'.repeat(32)),login(key,'https://example.test'),login(key,'null'),
    login(key,siteOrigin,'https://preview.pages.dev/api/pickle/login')
  ])) {
    assert.equal(response.status,403);
    assert.equal(response.headers.has('Set-Cookie'),false);
  }
  assert.equal((await login('a'.repeat(257))).status,400);
  const reasons=()=>warnings.mock.calls.map(({arguments:[line]})=>JSON.parse(line).reason);
  for (const reason of ['host','origin_mismatch','origin_null','key_mismatch']) {
    assert.ok(reasons().includes(reason));
  }

  const signedIn=await login(key);
  assert.equal(signedIn.status,303);
  assert.equal(signedIn.headers.get('Location'),'/ko/');
  const setCookie=signedIn.headers.get('Set-Cookie');
  assert.match(setCookie,/Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=86400$/);
  assert.ok(!setCookie.includes(key));
  const cookie=setCookie.split(';')[0];
  const contextRequest=new Request(contextUrl,{headers:{Cookie:cookie}});
  const publicContext=await readContext({env,request:new Request(contextUrl)});
  assert.equal((await publicContext.json()).turnstileSiteKey,env.TURNSTILE_SITE_KEY);
  const pickleContext=await readContext({env,request:contextRequest});
  assert.equal(pickleContext.headers.has('Set-Cookie'),false);
  const info=await pickleContext.json();
  assert.equal(info.dreamReports,true);
  assert.equal(info.dreamLucky,true);
  assert.equal(info.turnstileSiteKey,null);
  assert.equal(info.retentionCapture,false);
  const adminRequest=new Request(siteOrigin+'/api/security',{headers:{Cookie:cookie,Authorization:'Bearer '+key}});
  assert.equal((await readSecurity({env,request:adminRequest})).status,403);
  const firstSession=await getPickleSession(contextRequest,env);
  assert.ok(await getPickleSession(contextRequest,env,firstSession.expiry-1));
  assert.equal(await getPickleSession(contextRequest,env,firstSession.expiry),null);
  const forged=contextRequest.clone();
  forged.headers.set('Cookie',cookie+'f');
  assert.equal(await getPickleSession(forged,env),null);

  const request=(body,session=cookie)=>new Request(siteOrigin+'/api/dream',{
    method:'POST',headers:{Origin:siteOrigin,Cookie:session,'Content-Type':'application/json'},
    body:JSON.stringify(body)
  });
  const unexpected=()=>assert.fail('unexpected upstream call');
  const fetchReport=async (_url,{body})=>{
    assert.equal(JSON.parse(JSON.parse(body).input).lottery_enabled,false);
    return Response.json(envelope(sample));
  };
  const reading=await securedDreamResponse({env,request:request({...input,game:'lotto645'})},fetchReport,unexpected);
  assert.equal(reading.status,200);
  const issued=await reading.json();
  const lucky=issued.report.lucky_numbers;
  assert.equal(lucky.status,'complete');
  assert.equal(lucky.main_numbers.length,6);
  const saved=await priorNumbers({env,request:new Request(siteOrigin+'/api/hall/numbers',{
    method:'POST',headers:{Origin:siteOrigin,Cookie:cookie},body:JSON.stringify({receipt:issued.hall.receipt})
  })});
  assert.equal(saved.status,200);
  assert.deepEqual((await saved.json()).lucky.main_numbers,lucky.main_numbers);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM hall_entries').get().n,1);
  assert.equal((await securedDreamResponse({env,request:request({...input,request_type:'lucky_numbers'})},
    unexpected,unexpected)).status,403);
  assert.equal(sqlite.prepare("SELECT hits FROM security_rate WHERE scope='pickle:dream'").get().hits,1);
  assert.equal((await securedDreamResponse({env,request:request(input,(await browser(env)).cookie)},
    unexpected,unexpected)).status,403);

  const attempts=await Promise.all(Array.from({length:35},()=>allowPickleReading(env.HALL_DB,now)));
  assert.equal(attempts.filter(Boolean).length,29);
  const secondLogin=await pickleLogin({env,request:new Request(loginUrl,{
    method:'POST',headers:{Origin:siteOrigin,'CF-Connecting-IP':'203.0.113.2','User-Agent':'Browser Two'},
    body:new URLSearchParams({key})
  })});
  const newCookie=secondLogin.headers.get('Set-Cookie').split(';')[0];
  const secondRequest=new Request(contextUrl,{headers:{
    Cookie:newCookie,'CF-Connecting-IP':'203.0.113.2','User-Agent':'Browser Two'
  }});
  assert.notEqual((await getPickleSession(secondRequest,env)).id,firstSession.id);
  assert.deepEqual(await getPickleSession(contextRequest,env),firstSession);
  assert.equal((await securedDreamResponse({env,request:request(input,newCookie)},unexpected,unexpected)).status,429);
  assert.equal(await allowPickleReading(env.HALL_DB,now+86400),true);

  env.PICKLE_CREDENTIAL='cd'.repeat(32)+'.'+(now+365*86400);
  assert.equal(await getPickleSession(contextRequest,env),null);
  assert.equal(await getPickleSession(secondRequest,env),null);
  assert.equal((await login(key)).status,403);
  const rotated=await login('cd'.repeat(32));
  assert.equal(rotated.status,303);
  const rotatedRequest=new Request(contextUrl,{headers:{Cookie:rotated.headers.get('Set-Cookie').split(';')[0]}});
  assert.ok(await getPickleSession(rotatedRequest,env));
  env.PICKLE_CREDENTIAL=key+'.'+(now-1);
  assert.equal((await login(key)).status,403);
  assert.ok(reasons().includes('expired_credential'));
  delete env.PICKLE_CREDENTIAL;
  assert.equal(await getPickleSession(rotatedRequest,env),null);
  assert.equal(await getPickleSession(contextRequest,env),null);
  assert.equal((await securedDreamResponse({env,request:request(input)},unexpected,unexpected)).status,403);
});

test('old clients, unsafe readings, unmatched drafts and expired choices cannot publish',async t=>{
  const {sqlite,env}=hallEnvironment();
  t.after(()=>sqlite.close());
  t.mock.method(console,'log',()=>{});
  for (const name of ['0005_service_readings','0006_service_hall','0008_hall_retention','0011_hall_story_choices']) {
    sqlite.exec(readFileSync(new URL('../migrations/'+name+'.sql',import.meta.url),'utf8'));
  }
  const {reconcileChoices}=await import('../server/hall-choices.js');
  const {onRequestPost:manage}=await import('../functions/api/hall/manage.js');
  env.HALL_STORY_APPROVAL='text-v1';
  const count=()=>sqlite.prepare('SELECT COUNT(*) AS n FROM hall_story_choices').get().n;
  for (const mode of ['old','unsafe','expire','withdraw','pending']) {
    const {cookie}=await browser(env);
    const issue=await dreamResponse(context({...input,game:'lotto645',
      dream:'I walked by the quiet ocean.'+(mode==='unsafe'?' My phone 01234':''),
      story_notice:mode==='old'?undefined:'text-v1'},host,env,cookie),async(url,{body})=>{
        const proposed=JSON.parse(body).text.format.schema.required.includes('public_safety');
        assert.equal(proposed,mode!=='old');
        return Response.json(envelope(proposed?{...sample,public_safety:'safe',public_dream_title:'Ocean walk',
          public_dream_keywords:['ocean','walk','quiet'],public_dream_summary:'A quiet ocean walk.',
          public_interpretation_summary:'A theme of change.'}:sample));
      });
    assert.equal(issue.status,200);
    const {record}=await issue.json();
    const act=action=>manage({env,request:new Request(host+'/api/hall/manage',{method:'POST',
      headers:{Origin:host},body:JSON.stringify({code:record.management,action,notice:'text-v1'})})});
    if (mode==='old'||mode==='unsafe') {
      assert.equal(record.story,undefined);
      assert.equal((await act('accept-story')).status,400);
    } else {
      assert.equal(count(),1);
      const saved=sqlite.prepare('SELECT summary_en,summary_ko FROM hall_story_choices').get();
      assert.match(JSON.parse(saved.summary_en).content,/quiet ocean/);
      assert.match(JSON.parse(saved.summary_ko).title,/바다/);
      assert.doesNotMatch(JSON.stringify(saved),/I walked by|The quiet shore/);
      if (mode==='withdraw') assert.equal((await act('delete')).status,200);
      if (mode==='pending') {

        await reconcileChoices(env);
        assert.equal(sqlite.prepare('SELECT published FROM hall_story_choices').get().published,null);
      }
      await reconcileChoices(env,Date.now()+15*86400000);
    }
    assert.equal(count(),0);
  }
});
