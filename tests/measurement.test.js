import test from 'node:test';
import assert from 'node:assert/strict';

test('production consent, sanitized routes, repeated renders and action allowlist',async()=>{
  const origin='https://mongmongai.com';
  globalThis.location={origin,hostname:'mongmongai.com',pathname:'/ko/',hash:'',search:'?auth=SECRET'};
  let consent='deny',preview=false;
  globalThis.localStorage={getItem:()=>consent};
  const template={dataset:{},content:{querySelectorAll:()=>[]}};
  globalThis.document={documentElement:{hasAttribute:()=>preview},querySelector:()=>template,
    dispatchEvent(){},title:'SECRET',referrer:'https://example.org/?dream=SECRET'};
  globalThis.window={dataLayer:[],matchMedia:()=>({matches:true})};
  const {analytics}=await import('../app/analytics.js');
  const {measure,screenView}=await import('../app/measurement.js');
  analytics();
  consent='allow';
  for(location.origin of ['http://localhost','https://test.github.dev','https://x.pages.dev',origin+'.example.org']){
    analytics();
  }
  location.origin=origin;
  preview=true;
  analytics();
  preview=false;
  location.hash='#admin';
  analytics();
  assert.equal(window.dataLayer.length,0);
  location.hash='';
  analytics();
  analytics();
  assert.equal(window.dataLayer.length,1);
  for(location.hash of ['#hall','#hall','#dream-square','#dictionary','#home']){
    screenView();
    analytics();
  }
  location.pathname='/en/';
  screenView();
  location.pathname='/en/dictionary/SECRET/';
  screenView();
  const actions=['dream_start','dream_complete','lucky_number_issued','dream_card_share','pwa_install','push_subscribe'];
  for(const name of [...actions,'SECRET']) measure(name,{text:'SECRET'});
  consent='deny';
  measure('dream_start');
  const events=window.dataLayer.filter(item=>item[0]==='event');
  assert.deepEqual(events.filter(item=>item[1]==='page_view').map(item=>item[2].page_location),
    ['ko/hall/','ko/dream-square/','ko/dictionary/','ko/','en/','en/article/'].map(path=>origin+'/'+path));
  assert.deepEqual(events.filter(item=>item[1]!=='page_view').map(item=>item[1]),['dictionary_use','dictionary_use',...actions]);
  assert.ok(events.every(item=>item[2].send_to==='G-H1V2FT25BX' && item[2].app_mode==='standalone'));
  assert.doesNotMatch(JSON.stringify(window.dataLayer),/SECRET/);
});
