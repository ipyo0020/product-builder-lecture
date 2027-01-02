import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

async function setupView(fetcher,language='en',preview=false,storage){
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  let code=html.split('<script type="module">')[1].split('</script>')[0];
  code=(await readFile(new URL("../word-index.js",import.meta.url),"utf8"))+"\n"+code;
  code=code.replaceAll(/'(\/app\/[^']+)'/g,(_,path)=>JSON.stringify(new URL('..'+path,import.meta.url).href));
  code=code.replace('import {luckyShareControls,setupSharing}', 'import {luckyShareControls,setupSharing as attachSharing}');
  code+='\nfunction setupSharing(config){window.testSharing=config;attachSharing(config);}';
  const nodes=new Map();
  const handlers=new Map();
  const node=selector=>{
    if(!nodes.has(selector)) nodes.set(selector,{
      innerHTML:'',textContent:'',dataset:{},style:{},classList:{remove(){}},
      querySelector:node,querySelectorAll:()=>[],getAttribute(){},setAttribute(){},addEventListener(type,listener){if(type==='click')this.onClick=listener;},insertAdjacentHTML(){},remove(){},focus(){},showModal(){},close(){}
    });
    return nodes.get(selector);
  };
  globalThis.location={hostname:'localhost',href:'http://localhost/'+language+'/#home',pathname:'/'+language+'/',search:'',hash:'#home'};
  globalThis.window={scrollTo(){},matchMedia:()=>({matches:false,addEventListener(){}}),addEventListener:(event,fn)=>handlers.set("window:"+event,[...(handlers.get("window:"+event)??[]),fn])};
  globalThis.history={pushState:(_a,_b,hash)=>{location.hash=hash;}};
  globalThis.document={querySelector:node,querySelectorAll:()=>[],documentElement:{lang:language,hasAttribute:name=>preview && name==='data-preview'},head:{append(){}},createElement:()=>({}),
    addEventListener:(event,fn)=>handlers.set(event,[...(handlers.get(event)??[]),fn])};
  globalThis.fetch=fetcher;
  globalThis.localStorage=storage?.local??{getItem:()=>null};
  globalThis.sessionStorage=storage?.session;
  const dispatch=async (event,target,fields={})=>{
    if(target?.id==="dream") Object.assign(target,{style:{},scrollHeight:target.scrollHeight??128});
    for(const listener of handlers.get(event)??[]) await listener({target,preventDefault(){},...fields});
  };
  await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64')+'#'+crypto.randomUUID());
  await new Promise(resolve=>setImmediate(resolve));
  return {node,dispatch,cardResult:window.testSharing.getResult};
}

test('Korean dashboard contains the reading cards and stats, with no live ads on dynamic screens',async()=>{
  const {node,dispatch}=await setupView(async()=>Response.json({country:'KR'}),'ko',true);
  location.hash='#start';
  await dispatch('window:hashchange',node('#content'));
  const html=node('#content').innerHTML;
  assert.match(html,/class="mm-dashboard/);
  assert.match(html,/class="home-readings"/);
  assert.match(html,/data-service-stats/);
  assert.doesNotMatch(html,/id="dream-form"/);
  for(const slug of ['teeth','snake','pig'])assert.ok(html.includes('/ko/dictionary/'+slug+'/'));
  for(const view of ['start','records','home','hall','dream-square','result','dictionary']){
    location.hash='#'+view;
    await dispatch('window:hashchange',node('#content'));
    assert.doesNotMatch(node('#content').innerHTML,/class="coupang"|partner-rail|adsbygoogle|ads-partners/);
    assert.equal(node('#site-footer').hidden,true,view);
  }
});

test('browser entry module renders development home, creates a result, and keeps a cancelled question',async()=>{
  const {node,dispatch}=await setupView(async()=>Response.json({country:'US',liveLottery:false}));
  assert.match(node('#content').innerHTML,/What did you dream about/);
  assert.match(node('#app-install').innerHTML,/Install Android shortcut/);
  const footer=node('#site-footer').innerHTML;
  assert.match(footer,/id="footer-service"/);
  assert.match(footer,/id="footer-support"/);
  assert.match(footer,/id="footer-policy"/);
  assert.match(footer,/data-key="cookies"/);
  assert.match(footer,/data-action="clear-legacy"/);
  assert.match(footer,/hreflang="ko"/);
  assert.match(node('#app-install').innerHTML,/Install iPhone shortcut/);
  await dispatch('window:appinstalled');
  assert.equal(node('#app-install').hidden,true);
  assert.match(node('#navigation').innerHTML,/href="#hall">[^\n]*Hall of Fame/);
  assert.match(node('#navigation').innerHTML,/Try the demo/);
  assert.doesNotMatch(node('#content').innerHTML,/id="global-lottery"/);
  location.hash='#hall';
  await dispatch('window:hashchange',node('#content'));
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(node('#content').innerHTML,/Mongmong Hall of Fame/);
  assert.match(node('#content').innerHTML,/id="global-lottery"/);
  assert.match(node('#content').innerHTML,/Fictional example/);
  const example=node('#content').innerHTML.match(/<article[^>]*lottery-match-emphasis[\s\S]*?<\/article>/)?.[0];
  assert.ok(example);
  const rows=[...example.matchAll(/<ul class="lotto-numbers">([\s\S]*?)<\/ul>/g)];
  assert.equal(rows.length,2);
  for(const [,row] of rows) {
    const highlights=[...row.matchAll(/<li class="[^"]*\bmatched\b[^"]*"[^>]*>(\d+)<\/li>/g)].map(match=>Number(match[1]));
    assert.deepEqual(highlights,[4,11,18,26,32]);
  }
  assert.match(example,/5 main numbers matched/);

  assert.doesNotMatch(node('#content').innerHTML,/data-global="hall-manage"/);
  location.hash='#info';
  await dispatch('window:hashchange',node('#content'));
  assert.match(node('#content').innerHTML,/Privacy management/);
  assert.equal(node('#site-footer').hidden,false);
  assert.match(node('#content').innerHTML,/data-global="hall-manage"/);
  location.hash='#hall';
  await dispatch('window:hashchange',node('#content'));
  assert.match(node('#content').innerHTML,/id="hall-tab-lotto645"[^>]*aria-selected="true"/);
  await dispatch('click',{closest:selector=>selector==='[data-global]'?
    {dataset:{global:'hall-game',game:'powerball'}}:null});
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(node('#content').innerHTML,/id="hall-tab-powerball"[^>]*aria-selected="true"/);
  location.hash='#demo';
  await dispatch('window:hashchange',node('#content'));
  assert.match(node('#content').innerHTML,/data-action="demo-example"/);
  assert.match(node('#content').innerHTML,/Draw results and number matches/);
  await dispatch('change',{id:'demo-game',value:'lotto645'});
  const demo=node('#content').innerHTML;
  for(const [number,range] of [[1,1],[13,2],[22,3],[31,4],[44,5],[45,5]]) {
    assert.match(demo,new RegExp(`lotto-range-${range}"[^>]*>${number}</li>`));
  }
  assert.match(demo,/class="lotto-plus" aria-hidden="true">\+</);

  location.hash='#home';
  await dispatch('window:hashchange',node('#content'));
  await dispatch('input',{id:'dream',value:'I dreamed about a snake.'});
  await dispatch('submit',{id:'dream-form',querySelector:node});
  assert.equal(location.hash,'#result');
  assert.match(node('#content').innerHTML,/Dream meaning · Snake/);
  assert.match(node('#content').innerHTML,/Powerball/);
  const text='Why did I see a snake?';
  await dispatch('input',{id:'follow-question',value:text});
  await dispatch('submit',{id:'global-question',elements:{question:{value:text}}});
  assert.match(node('#modal').innerHTML,/Ready to continue/);
  const click=action=>dispatch('click',{closest:selector=>selector==='[data-global]'?{dataset:{global:action}}:null});
  await click('cancel');
  assert.match(node('#content').innerHTML,/value="Why did I see a snake\?"/);
  assert.match(node('#content').innerHTML,/Test ad cancelled/);
  await dispatch('submit',{id:'global-question',elements:{question:{value:text}}});
  await click('prepare');
  assert.match(node('#modal').innerHTML,/Test ad ready/);
  await click('complete');
  assert.match(node('#content').innerHTML,/<strong>Why did I see a snake\?<\/strong>/);

  const clickPage=action=>dispatch('click',{closest:selector=>selector==='[data-action]'?{dataset:{action}}:null});
  await clickPage('new-dream');
  assert.equal(location.hash,'#home');
  assert.match(node('#content').innerHTML,/<textarea[^>]+id="dream"[^>]*><\/textarea>/);
  assert.doesNotMatch(node('#content').innerHTML,/I dreamed about a snake/);
  await dispatch('input',{id:'dream',value:'I dreamed about the sea.'});
  await dispatch('submit',{id:'dream-form',querySelector:node});
  assert.equal(location.hash,'#result');
  assert.match(node('#content').innerHTML,/Dream meaning · Ocean/);
  assert.doesNotMatch(node('#content').innerHTML,/Why did I see a snake/);

});


test('second live dream keeps its text after a timeout and can be resubmitted',async()=>{
  const first='고요한 바다를 걸었어요.';
  const second='구름 사이를 날았어요.';
  const requests=[];
  const firstResponse=Promise.withResolvers();
  const {node,dispatch}=await setupView(async(path,options)=>{
    if(path==='/api/context') return Response.json({dreamReports:true});
    assert.equal(path,'/api/dream');
    const input=JSON.parse(options.body);
    requests.push(input.dream_text);
    assert.equal(input.request_type,'initial');
    if(requests.length===1) await firstResponse.promise;
    if(requests.length===2) return Response.json({error:'timeout'},{status:504});
    if(requests.length===4) return Response.json({report:{
      status:'out_of_scope',notice:'꿈 이야기나 꿈에 나온 상징을 알려주세요.',
      title:'Hidden report title',summary:'Hidden report summary',symbols:[],life_areas:[]
    }});
    return Response.json({report:{
      status:'ok',title:input.dream_text,summary:'꿈의 요약',symbols:[],life_areas:[],
      scenario_interpretations:Array.from({length:5},(_,index)=>({
        scenario:`상황 ${index+1}`,interpretation:`세부 해몽 ${index+1}`
      }))
    }});
  },'ko');
  assert.match(node('#content').innerHTML,/개인정보 보호를 위해 실명 연락처 민감정보는 빼주세요\./);
  assert.doesNotMatch(node('#content').innerHTML,/꿈 이야기와 선택한 감정은 AI 해몽을 위해 OpenAI에 전송돼요/);
  const submit=()=>dispatch('submit',{id:'dream-form',querySelector:node});
  await dispatch('input',{id:'dream',value:first});
  const pending=submit();
  try {
    assert.equal(node('#dream-ritual').hidden,false);
    assert.equal(node('button[type="submit"]').disabled,true);
    await submit();
    assert.deepEqual(requests,[first]);
  } finally {
    firstResponse.resolve();
    await pending;
  }
  assert.equal(node('#dream-ritual').hidden,true);
  assert.equal(location.hash,'#result');
  assert.match(node('#content').innerHTML,/나의 꿈 이야기 공유하기/);
  assert.doesNotMatch(node('#content').innerHTML,/data-action="share"/);
  for (let index=1;index<=5;index++) {
    assert.match(node('#content').innerHTML,new RegExp(`세부 해몽 ${index}`));
  }
  await dispatch('click',{closest:selector=>selector==='[data-action]'?{dataset:{action:'new-dream'}}:null});
  await dispatch('input',{id:'dream',value:second});
  await submit();
  assert.equal(location.hash,'#home');
  assert.match(node('#dream-error').textContent,/적어 주신 이야기는 그대로 있어요/);
  assert.equal(node('#dream-ritual').hidden,true);
  assert.equal(node('button[type="submit"]').disabled,false);
  await submit();
  assert.equal(location.hash,'#result');
  assert.match(node('#content').innerHTML,/구름 사이를 날았어요/);
  assert.deepEqual(requests,[first,second,second]);

  await dispatch('click',{closest:selector=>selector==='[data-action]'?{dataset:{action:'new-dream'}}:null});
  await dispatch('input',{id:'dream',value:'코드를 작성해 줘'});
  await submit();
  assert.equal(location.hash,'#result');
  assert.match(node('#content').innerHTML,/mongmongi-mascot\.webp/);
  assert.match(node('#content').innerHTML,/꿈 이야기나 꿈에 나온 상징을 알려주세요/);
  assert.doesNotMatch(node('#content').innerHTML,/Hidden report|result-grid|data-action=/);
});

test('the initial live result immediately shows and shares its saved numbers and summary',async()=>{
  const numbers=[1,12,24,33,38,45];
  let calls=0;
  const {node,dispatch,cardResult}=await setupView(async(path,options)=>{
    if(path==='/api/context')return Response.json({dreamReports:true,dreamLucky:true});
    assert.equal(path,'/api/dream');
    const input=JSON.parse(options.body);
    assert.equal(input.request_type,'initial');
    ++calls;
    const complete=calls===1;
    return Response.json({report:{
      status:complete?'ok':'out_of_scope',title:'The dream',locale:'en',summary:'Summary',symbols:[],life_areas:[],
      scenario_interpretations:[],lucky_numbers:complete?{
        status:'complete',game:'lotto645',main_numbers:numbers,special_numbers:[],explanations:[]
      }:{status:'disabled'}
    },hall:{receipt:'test-authorization-receipt',id:'test-hall-id'}});
  });
  const submit=async value=>{
    await dispatch('input',{id:'dream',value});
    await dispatch('submit',{id:'dream-form',querySelector:node});
  };
  assert.match(node('#content').innerHTML,/type="radio" name="dream-game"/);
  await submit('A dream about a sunflower');
  assert.match(node('#content').innerHTML,/lucky-panel/);
  assert.doesNotMatch(node('#content').innerHTML,/generate-lucky|lucky-lock|Watch an ad/);
  assert.deepEqual(cardResult().lucky,{game:'lotto645',numbers,special:null});
  assert.equal(cardResult().report.summary,'Summary');
  assert.doesNotMatch(JSON.stringify(cardResult()),/authorization-receipt|test-hall-id|sunflower/);
  await dispatch('click',{closest:selector=>selector==='[data-action]'?{dataset:{action:'new-dream'}}:null});
  await submit('A different dream');
  assert.equal(cardResult().lucky,undefined);
  assert.equal(calls,2);
});

for(const [language,advice,disclaimer] of [
  ['ko','몽몽이가 건네는 오늘의 한마디','미래 예측이나 심리 진단을 제공하지 않아요.'],
  ['en','Today’s advice from Mongmong','It does not predict events or diagnose mental health conditions.']
]){
  test(`the ${language} live result keeps advice and sharing, with privacy controls available separately`,async()=>{
    const {node,dispatch,cardResult}=await setupView(async path=>{
      if(path==='/api/context')return Response.json({country:'US',dreamReports:true,storyChoices:false});
      assert.equal(path,'/api/dream');
      return Response.json({report:{
        status:'ok',title:'Moonlight',locale:language,summary:'Summary',symbols:[],life_areas:[],
        scenario_interpretations:[],daily_message:'Take a quiet moment.',disclaimer:'An upstream disclaimer'
      }});
    },language);
    const home=node("#content").innerHTML;
    assert.ok(home.includes(`href="/${language}/privacy/"`));
    assert.ok(home.includes(language==='ko'?'향후 행운번호 일치 시 개인정보를 제거한 꿈 이야기와 해몽 요약이 명예의 전당에 공개될 수 있어요.' : 'In the future, if your lucky numbers match, summaries of your dream story and interpretation may appear in the Hall of Fame with personal information removed.'));
    assert.doesNotMatch(home,/내 꿈과 해몽은 비공개로 유지돼요|Your dream and reading stay private/);
    assert.match(home,language==="ko"?/개인정보 보호를 위해 실명 연락처 민감정보는 빼주세요\./:/sent to OpenAI for your reading/);
    await dispatch('input',{id:'dream',value:'A dream under the moon'});
    await dispatch('submit',{id:'dream-form',querySelector:node});
    const content=node('#content').innerHTML;
    const indices=[content.indexOf(advice),content.indexOf('data-share-block="result"'),content.indexOf('data-action="new-dream"')];
    assert.ok(indices[0]>=0&&indices[0]<indices[1]&&indices[1]<indices[2]);
    assert.match(content,/Take a quiet moment/);
    assert.doesNotMatch(content,/data-global="generate-lucky"|lucky-locked/);
    assert.ok(content.includes(disclaimer));
    assert.doesNotMatch(content,/24시간 유효|anonymous session cookie|An upstream disclaimer/);
    assert.ok(node('#site-footer').innerHTML.includes(`href="/${language}/privacy/"`));
    const press=(action,key)=>dispatch('click',{closest:selector=>selector==='[data-global]'?
      {dataset:{global:action,key}}:null});
    await press('legal','cookies');
    const options=node('#modal').innerHTML;
    for(const action of ['allow','decline','hall-manage','delete']){
      assert.ok(options.includes(`data-global="${action}"`));
    }
    assert.doesNotMatch(options,/24시간 유효|anonymous session cookie/);
    await press('delete');
    assert.equal(location.hash,'#home');
    assert.equal(cardResult(),null);
  });
}

test('Android prompt runs in the install click and hides after appinstalled',async()=>{
  const {node,dispatch}=await setupView(async()=>Response.json({}));
  const install=node('#app-install');
  let shown=0;
  let intercepted=false;
  await dispatch('window:beforeinstallprompt',null,{
    preventDefault(){intercepted=true;},
    async prompt(){shown++;return {outcome:'accepted'};}
  });
  assert.equal(intercepted,true);
  // The fake DOM supplies the installed button handler via a captured listener.
  await install.onClick({target:{closest:()=>({dataset:{install:'android'}})}});
  assert.equal(shown,1);
  await dispatch('window:appinstalled');
  assert.equal(install.hidden,true);
});


for (const language of ['ko','en']) test(language+' automatic publication notice without an extra selection',async()=>{
  let version;
  const {node,dispatch}=await setupView(async(path,options)=>{
    if (path==='/api/context') return Response.json({country:'US',dreamReports:true,dreamLucky:true,storyChoices:true});
    assert.equal(path,'/api/dream');
    const body=JSON.parse(options.body);
    assert.equal(body.request_type,'initial');
    assert.equal(body.locale,language);
    version=body.story_notice;
    return Response.json({report:{status:'ok',title:'Reading',locale:language,summary:'Summary',symbols:[],
      life_areas:[],scenario_interpretations:[],lucky_numbers:{status:'complete',game:'lotto645',
        main_numbers:[1,2,3,4,5,6],special_numbers:[],explanations:[]}}});
  },language);
  const html=()=>node('#content').innerHTML;
  assert.match(html(),language==='ko'?/번호 일치 기록이 명예의 전당에 자동으로 공개됩니다/:/the match automatically appears in the Hall of Fame/);
  assert.ok(html().includes(language==='ko'?'향후 행운번호 일치 시 개인정보를 제거한 꿈 이야기와 해몽 요약이 명예의 전당에 공개될 수 있어요.' : 'In the future, if your lucky numbers match, summaries of your dream story and interpretation may appear in the Hall of Fame with personal information removed.'));
  assert.ok(html().includes(`href="/${language}/privacy/"`));
  assert.doesNotMatch(html(),/accept-story/);
  assert.doesNotMatch(html(),/id="reading-only"|id="keep-reading"/);
  assert.match(html(),language==='ko'?/최근 10건까지 자동 저장/:/automatically saves your last 10/);
  await dispatch('input',{id:'dream',value:'A walk by the quiet ocean'});
  await dispatch('submit',{id:'dream-form',querySelector:node});
  assert.equal(version,'text-v1');
  assert.doesNotMatch(html(),/accept-story/);
});

for(const language of ['ko','en']){
  test(language+' compact home retains controls and grows with the input',async()=>{
    const {node,dispatch}=await setupView(async()=>Response.json({country:'KR'}),language);
    const html=node('#content').innerHTML;
    assert.equal(html.match(/<h1>/g)?.length,1);
    assert.ok(html.includes(language==='ko'?'오늘은 어떤 꿈을 꾸셨나요?':'What did you dream about last night?'));
    assert.match(html,/maxlength="2000"/);
    assert.equal(html.match(/data-action="mood"/g)?.length,6);
    assert.equal(html.match(/data-extra/g)?.length,3);
    assert.equal(html.match(/name="dream-game"/g)?.length,3);
    if(language==='ko'){
      assert.ok(html.includes('꿈에는 저마다의 이야기가 있어요.<br>몽몽이와 꿈속 장면, 감정, 전통 해몽의 의미를 살펴보세요.'));
      assert.match(html,/음성 입력<\/button>/);
      assert.match(html,/예시 입력<\/button>/);
    }
    assert.equal(html.match(/class="lottery-choice-content"><svg aria-hidden="true"/g)?.length,3);
    assert.equal(html.match(/class="lottery-choice-balls"/g)?.length,3);
    assert.equal(html.match(/<i>\d+<\/i>/g)?.length,9);
    const submit=html.indexOf('type="submit"');
    assert.ok(html.indexOf('id="hall-registration"')<submit);
    assert.ok(submit<html.indexOf('class="lottery-choice"'));
    const summary=html.split('id="hall-registration">')[1].split('<details>')[0];
    assert.match(summary,language==='ko'?/자동 공개.*꿈 이야기와 해몽 요약/:/automatically published.*dream story and reading summary/);
    const field={id:'dream',value:'dream '.repeat(100),scrollHeight:350};
    await dispatch('input',field);
    assert.equal(field.style.height,'350px');
    assert.match(node('#counter').textContent,/600/);
  });
}

test('static preview reveals each sample game and shares the same numbers without live requests',async()=>{
  for(const language of ['ko','en']) for(const game of ['lotto645','powerball','mega']){
    const requests=[];
    const {node,dispatch,cardResult}=await setupView(async (path,options)=>{
      requests.push([path,options?.method]);
      return Response.json({dreamReports:true,dreamLucky:false});
    },language,true);
    window.matchMedia=()=>({matches:true});
    const home=node('#content').innerHTML;
    assert.equal(home.match(/name="dream-game"/g)?.length,3);
    node('input[name="dream-game"]:checked').value=game;
    await dispatch('input',{id:'dream',value:language==='ko'?'꿈에서 뱀을 보았어요':'I dreamed of a snake.'});
    await dispatch('submit',{id:'dream-form',querySelector:node});
    const result=node('#content').innerHTML;
    assert.match(result,/data-global="open-lucky"/);
    assert.match(result,/data-share-action="image"/);
    assert.equal(result.match(/lucky-question/g)?.length,6);
    const lucky=cardResult().lucky;
    assert.equal(lucky.game,game);
    assert.equal(new Set(lucky.numbers).size,game==='lotto645'?6:5);
    assert.equal(lucky.special===null,game==='lotto645');
    const opening=dispatch('click',{closest:s=>s==='[data-global]'?{dataset:{global:'open-lucky'}}:null});
    await new Promise(resolve=>setImmediate(resolve));
    assert.match(node('.lucky-panel').innerHTML,/is-casting/);
    await opening;
    const revealed=node('.lucky-panel').innerHTML;
    assert.match(revealed,language==='ko'?/예시 번호/:/Sample numbers/);
    assert.match(revealed,/data-global="copy"/);
    assert.deepEqual([...revealed.matchAll(/<li [^>]*>(\d+)<\/li>/g)].map(m=>Number(m[1])),
      [...lucky.numbers,...(lucky.special===null?[]:[lucky.special])]);
    assert.deepEqual(requests.filter(([path,method])=>method==='POST'||/context|dream|hall/.test(path)),[]);
  }
});

test('automatic history restores numbers without another reading and supports deletion',async()=>{
  const store=()=>{
    const data=new Map();
    return {getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};
  };
  const storage={local:store(),session:store()};
  let calls=0;
  const fetcher=async path=>{
    if(path==='/api/context')return Response.json({dreamReports:true,dreamLucky:true});
    assert.equal(path,'/api/dream');
    calls++;
    return Response.json({report:{status:'ok',title:'Spider',locale:'en',summary:'A web',symbols:[],life_areas:[],
      scenario_interpretations:[],lucky_numbers:{status:'complete',game:'powerball',main_numbers:[1,2,3,4,5],special_numbers:[6]}},
      hall:{receipt:'private-token'}});
  };
  const start=()=>setupView(fetcher,'en',false,storage);
  const first=await start();
  await first.dispatch('input',{id:'dream',value:'Spider'});
  await first.dispatch('submit',{id:'dream-form',querySelector:first.node});
  const second=await start();
  assert.match(second.node('#content').innerHTML,/Recent dreams/);
  location.hash='#result';
  await second.dispatch('window:hashchange',second.node('#content'));
  assert.deepEqual(second.cardResult().lucky.numbers,[1,2,3,4,5]);
  assert.equal(calls,1);
  const key='mongmongi.readings.v1';
  assert.doesNotMatch(storage.local.getItem(key),/private-token/);
  const [saved]=JSON.parse(storage.local.getItem(key));
  assert.equal(saved.input.text,'Spider');
  assert.equal(saved.result.summary,'A web');
  const id=saved.createdAt;
  await second.dispatch('click',{closest:selector=>selector==='[data-action]'?{dataset:{action:'remove-reading',id}}:null});
  assert.equal(storage.local.getItem(key),undefined);
  assert.equal(storage.session.getItem(key),undefined);
  const {saveReading}=await import('../app/dream-history.js');
  for(let n=1;n<=11;n++)saveReading({...saved,createdAt:n});
  assert.deepEqual(JSON.parse(storage.local.getItem(key)).map(record=>record.createdAt),[11,10,9,8,7,6,5,4,3,2]);
  const click=action=>second.dispatch('click',{closest:selector=>selector==='[data-action]'?{dataset:{action,id:2}}:null});
  await click('restore-reading');
  assert.deepEqual(second.cardResult().lucky.numbers,[1,2,3,4,5]);
  assert.equal(calls,1);
  await click('confirm-clear');
  assert.equal(storage.local.getItem(key),undefined);
  assert.equal(storage.session.getItem(key),undefined);
});

test('English dictionary searches aliases and prefills a missing term without submitting',async()=>{
  const {node,dispatch}=await setupView(async path=>{
    assert.equal(path,'/api/context');
    return Response.json({dreamReports:true,dreamLucky:true});
  });
  location.hash='#dictionary';
  await dispatch('window:hashchange',node('#content'));
  assert.doesNotMatch(node('#content').innerHTML,/data-action="word-mode"/);
  await dispatch('input',{id:'symbol-search',value:'tarantula'});
  assert.match(node('#dictionary-list').innerHTML,/Spider/);
  await dispatch('input',{id:'symbol-search',value:'violet lighthouse'});
  assert.match(node('#dictionary-more').innerHTML,/custom-dream/);
  await dispatch('click',{closest:selector=>selector==='[data-action]'?{dataset:{action:'custom-dream'}}:null});
  assert.match(node('#content').innerHTML,/>violet lighthouse<\/textarea>/);
});

