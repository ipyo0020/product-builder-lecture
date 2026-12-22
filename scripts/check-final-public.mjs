import assert from 'node:assert/strict';
const origin='https://mongmongai.com';
const results=[];
async function get(path,type='text') {
  const response=await fetch(origin+path,{method:'GET',cache:'no-store',signal:AbortSignal.timeout(20000)});
  assert.ok(response.ok,'HTTP '+response.status+' at '+path);
  return type==='json'?response.json():response.text();
}
async function verify(name,fn) {
  try {await fn();results.push(true);console.log('PASS:',name);}
  catch(error){results.push(false);console.error('FAIL:',name,error.message);}
}
await verify('Current production language pages and search access',async()=>{
  for(const path of ['/','/ko/','/en/','/ko/dictionary/','/en/dictionary/','/ko/privacy/']){
    const html=await get(path);
    assert.match(html,/<h1[\s>]/i);
    assert.doesNotMatch(html,/<meta name="robots" content="noindex"/i);
  }
  assert.match(await get('/robots.txt'),/Sitemap:\s*https:\/\/mongmongai\.com\/sitemap\.xml/i);
  const sitemap=await get('/sitemap.xml');
  assert.match(sitemap,/<loc>https:\/\/mongmongai\.com\/ko\/<\/loc>/);
  assert.match(sitemap,/<loc>https:\/\/mongmongai\.com\/en\/<\/loc>/);
  assert.match(await get('/ads.txt'),/google\.com,\s*pub-\d{16},\s*DIRECT/i);
});
await verify('Current service readiness (no dream submitted)',async()=>{
  const info=await get('/api/context','json');
  assert.equal(info.dreamReports,true);
  assert.equal(info.dreamLucky,true);
  assert.equal(info.liveLottery,true);
});
for(const game of ['lotto645','powerball','mega'])await verify('Current Hall and official draw public API: '+game,async()=>{
  const hall=await get('/api/hall?game='+game+'&lang=ko','json');
  assert.equal(hall.active,true);
  assert.ok(Array.isArray(hall.records) && Number.isSafeInteger(hall.stats?.generated));
  const draws=await get('/api/lottery?game='+game,'json');
  assert.ok(['ok','stale','delayed'].includes(draws.status) && draws.draws?.length>0);
  console.log('Official draw freshness:',game,draws.status);
});
await verify('Current Dream Square feed (no post created)',async()=>{
  for(const lang of ['ko','en']){
    const data=await get('/api/dream-square?lang='+lang,'json');
    assert.ok(Array.isArray(data.items) && Number.isSafeInteger(data.total));
  }
});
await verify('Current PWA and anonymous push endpoint',async()=>{
  for(const lang of ['ko','en']){
    const manifest=await get('/manifest-'+lang+'.webmanifest','json');
    assert.equal(manifest.start_url,'/'+lang+'/');
  }
  assert.match(await get('/sw.js'),/addEventListener\(/);
  const push=await get('/api/push','json');
  assert.equal(push.active,null);
  assert.ok(push.key===null || typeof push.key==='string');
  console.log('Public push subscription available:',Boolean(push.key));
});
await verify('Current public GTM marker',async()=>{
  const html=await get('/ko/');
  assert.match(html,/GTM-TRV8J7XW/);
});
if(results.includes(false))process.exitCode=1;
