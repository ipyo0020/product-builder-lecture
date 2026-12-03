import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dreamResponse} from '../functions/api/dream.js';
import {parseReport} from '../server/dream/report.js';

const host='https://example.test';
const sample={title:'The quiet shore',summary:'A walk by the sea.',overview:'Consider the mood of the water.',traditional:'In some traditions water suggests change.',psychological:'Reflect on what felt calming.',elements:[{name:'Ocean',description:'The quiet shore felt safe.'}],areas:[{area:'relationships',description:'Think about when you feel supported.'}],message:'Take a quiet moment.',suggestions:['What did the water represent?','Why did I feel calm?','What changed in the final scene?']};
const envelope=report=>({status:'completed',output:[{type:'message',content:[{type:'output_text',text:JSON.stringify(report)}]}]});
const env={DREAM_AI_ENABLED:'true',OPENAI_API_KEY:'test-only-secret',DREAM_LUCKY_ENABLED:'true'};
const input={dream:'I walked by the ocean.',language:'en',moods:[],game:'powerball'};
function context(body=input,origin=host,environment=env){
  return {env:environment,request:new Request(host+'/api/dream',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(body)})};
}

test('the dream route calls OpenAI on the server and returns a validated private report',async()=>{
  const response=await dreamResponse(context(),async(url,options)=>{
    assert.equal(url,'https://api.openai.com/v1/responses');
    const body=JSON.parse(options.body);
    assert.equal(body.store,false);
    assert.equal(body.text.format.strict,true);
    assert.equal(JSON.parse(body.input).language,'en');
    assert.equal(options.headers.Authorization,'Bearer test-only-secret');
    return Response.json(envelope(sample));
  });
  assert.equal(response.status,200);
  assert.equal(response.headers.get('Cache-Control'),'no-store');
  const data=await response.json();
  assert.deepEqual(data.report,sample);
  assert.equal(data.entry.numbers.length,5);
  assert.ok(!JSON.stringify(data).includes(env.OPENAI_API_KEY));
});

test('the dream route rejects missing configuration, wrong origin, and invalid input without an upstream call',async()=>{
  const never=()=>assert.fail('unexpected upstream call');
  assert.equal((await dreamResponse(context(input,host,{}),never)).status,503);
  assert.equal((await dreamResponse(context(input,'https://example.invalid'),never)).status,403);
  assert.equal((await dreamResponse(context({...input,dream:'x'.repeat(2001)}),never)).status,400);
  assert.equal((await dreamResponse(context({...input,dream:'x'.repeat(14000)}),never)).status,400);
});

test('incomplete, refused, invalid and rate-limited replies are handled',async()=>{
  assert.throws(()=>parseReport({status:'incomplete'}),/incomplete/);
  assert.throws(()=>parseReport(envelope({...sample,suggestions:['same','same','same']})),/invalid/);
  const refusal={status:'completed',output:[{type:'message',content:[{type:'refusal',refusal:'test'}]}]};
  assert.equal((await dreamResponse(context(),async()=>Response.json(refusal))).status,422);
  const busy=await dreamResponse(context(),async()=>Response.json({}, {status:429}));
  assert.equal(busy.status,429);
  assert.deepEqual(await busy.json(),{error:'busy'});
});
