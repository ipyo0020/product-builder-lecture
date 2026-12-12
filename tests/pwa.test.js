import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {onRequest} from '../functions/api/_middleware.js';

const source=await readFile(new URL('../app/pwa-update.js',import.meta.url),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const current='111111111111',target='222222222222';
function app() {
  const events={},storage=new Map(),navigations=[];
  const state={release:current,html:current,busy:false,editing:false,composer:false};
  const observe=(key,fn)=>{events[key]=fn;};
  const document={
    documentElement:{lang:'ko'},addEventListener:observe,
    querySelector:selector=>selector.startsWith('meta')?{content:current}:selector.startsWith('dialog') && state.composer,
    querySelectorAll:()=>[],body:{append(el){state.banner=el;}},
    createElement(){
      const buttons=[{},{}],text={};
      return {setAttribute(){},querySelectorAll:()=>buttons,querySelector:s=>s==='p'?text:buttons[0],
        remove(){state.banner=null;},buttons,text};
    }
  };
  const scope={document,window:{addEventListener:observe},navigator:{onLine:true},URL,AbortController,
    location:{href:'https://example.org/ko/?keep=1#hall',hash:'#hall',replace:url=>navigations.push(url)},
    sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    setTimeout(fn,ms){if(ms===10000)state.timeout=fn;},clearTimeout(){},setInterval(){},confirm:()=>false,
    fetch:async(url,opts)=>{
      assert.equal(opts.cache,'no-store');
      if(state.offline) throw Error('offline');
      if(String(url).startsWith('/version.json')) return Response.json({release:state.release});
      if(state.inputDuringFetch) events.input();
      return new Response('<meta name="mongmong-release" content="'+state.html+'">');
    }
  };
  runInNewContext(source.replace('export function','function')+';watchRelease(activity)',{
    ...scope,activity:{busy:()=>state.busy,editing:()=>state.editing}
  });
  return {state,events,navigations,storage,resume:async()=>{events.visibilitychange();await tick();}};
}

test('resume protects drafts, rechecks the edge and performs one navigation with query and hash intact',async()=>{
  const {state,navigations,resume}=app();
  await tick();
  assert.ok(!state.banner);
  state.release=target;
  await resume();
  const banner=state.banner;
  assert.match(banner.innerHTML,/몽몽이가 새로워졌어요!/);
  await resume();
  assert.equal(state.banner,banner);
  for(const key of ['busy','composer','editing','offline','inputDuringFetch']){
    state[key]=true;
    await banner.buttons[0].onclick();
    assert.equal(navigations.length,0,key);
    state[key]=false;
  }
  await banner.buttons[0].onclick();
  assert.equal(navigations.length,0);
  state.html=target;
  await Promise.all([banner.buttons[0].onclick(),banner.buttons[0].onclick()]);
  assert.deepEqual(navigations,['https://example.org/ko/?keep=1&mm_update='+target+'#hall']);
  assert.equal(state.banner,null);
});

test('a deferred release stays dismissed, later releases are distinct and stale pages cannot auto-loop',async()=>{
  const {state,navigations,resume,storage}=app();
  await tick();
  state.release=target;
  await resume();
  state.banner.buttons[1].onclick();
  await resume();
  assert.ok(!state.banner);
  state.release=state.html='333333333333';
  await resume();
  assert.ok(state.banner);
  storage.set('mongmong.pwa.attempt',state.release);
  await state.timeout();
  assert.equal(navigations.length,0);
  state.release=state.html='444444444444';
  await resume();
  await state.timeout();
  assert.equal(navigations.length,1);
});

test('activation only removes obsolete app caches; API bypass and offline notice are retained',async()=>{
  const events={},removed=[];
  const sw=await readFile(new URL('../pwa/sw.js',import.meta.url),'utf8');
  runInNewContext(sw,{URL,Response,self:{location:{origin:'https://example.org'},clients:{claim(){},matchAll:()=>[]},
    addEventListener:(key,fn)=>{events[key]=fn;}},
    caches:{keys:()=>['mongmong-static-v2','dream-cards','mongmong-settings','unrelated'],delete:k=>removed.push(k)},
    fetch:async()=>{throw Error('offline');}});
  let result;
  events.activate({waitUntil:p=>{result=p;}});
  await result;
  assert.deepEqual(removed,['mongmong-static-v2']);
  const run=path=>events.fetch({request:{method:'GET',mode:'navigate',url:'https://example.org'+path},respondWith:p=>{result=p;}});
  result=null;
  run('/api/context');
  assert.equal(result,null);
  run('/ko/');
  assert.equal((await result).status,503);
  assert.match(await (await result).text(),/인터넷/);
});

test('API errors are private while short public stats caching is preserved',async()=>{
  for(const policy of [null,'no-store','public, max-age=10']){
    const response=await onRequest({next:()=>new Response('ok',{headers:policy?{'Cache-Control':policy}:{}})});
    assert.equal(response.headers.get('Cache-Control'),policy??'no-store');
  }
});
