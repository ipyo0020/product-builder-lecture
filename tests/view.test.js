import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('browser entry module renders development home, creates a result, and keeps a cancelled question',async()=>{
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  let code=html.split('<script type="module">')[1].split('</script>')[0];
  code=code.replaceAll(/'(\/app\/[^']+)'/g,(_,path)=>JSON.stringify(new URL('..'+path,import.meta.url).href));
  const nodes=new Map();
  const handlers=new Map();
  const node=selector=>{
    if(!nodes.has(selector)) nodes.set(selector,{
      innerHTML:'',textContent:'',dataset:{},classList:{remove(){}},
      querySelector:node,querySelectorAll:()=>[],setAttribute(){},addEventListener(){},insertAdjacentHTML(){},remove(){},focus(){},showModal(){},close(){}
    });
    return nodes.get(selector);
  };
  globalThis.location={hostname:'localhost',pathname:'/en/',hash:'#home'};
  globalThis.window={scrollTo(){},addEventListener:(event,fn)=>handlers.set("window:"+event,[...(handlers.get("window:"+event)??[]),fn])};
  globalThis.history={pushState:(_a,_b,hash)=>{location.hash=hash;}};
  globalThis.document={querySelector:node,querySelectorAll:()=>[],documentElement:{},head:{append(){}},createElement:()=>({}),
    addEventListener:(event,fn)=>handlers.set(event,[...(handlers.get(event)??[]),fn])};
  globalThis.fetch=async()=>Response.json({country:'US',liveLottery:false});
  globalThis.localStorage={getItem:()=>null};
  const dispatch=async (event,target)=>{
    for(const listener of handlers.get(event)??[]) await listener({target,preventDefault(){}});
  };
  await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
  assert.match(node('#content').innerHTML,/What did you dream about/);
  assert.match(node('#navigation').innerHTML,/href="#lottery"/);
  assert.match(node('#navigation').innerHTML,/Try the demo/);
  const home=node('#content').innerHTML;
  assert.ok(home.indexOf('id="global-lottery"')<home.indexOf('id="dream-form"'));
  assert.match(node('#global-lottery').innerHTML,/<option value="mega" selected>/);
  assert.match(node('#global-lottery').innerHTML,/2026-12-01/);
  location.hash='#demo';
  await dispatch('window:hashchange',node('#content'));
  assert.match(node('#content').innerHTML,/data-action="demo-example"/);
  assert.match(node('#content').innerHTML,/Draw results and number matches/);
  location.hash='#home';
  await dispatch('window:hashchange',node('#content'));
  await dispatch('input',{id:'dream',value:'I dreamed about a snake.'});
  await dispatch('submit',{id:'dream-form',querySelector:node});
  assert.equal(location.hash,'#result');
  assert.match(node('#content').innerHTML,/Dream meaning · Snake/);
  assert.match(node('#content').innerHTML,/Mega Millions/);
  assert.match(node('#content').innerHTML,/Mega Ball/);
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
});
