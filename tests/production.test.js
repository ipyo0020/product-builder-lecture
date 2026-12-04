import {test} from 'node:test';
import assert from 'node:assert/strict';
test('production host disables simulated AI, ad rewards and demo lottery by default',async()=>{
  globalThis.location={hostname:'product-builder-lecture-5sa.pages.dev'};
  const {development,flags}=await import('../app/config.js');
  const {mockDream,testAd}=await import('../app/mock.js');
  assert.equal(development,false);
  for(const name of ['interpretation','followup','lucky','lottery','hall','rewarded','adsense','coupang','ownAds']) assert.equal(flags[name],false);
  await assert.rejects(mockDream.initial({}),/Test adapter unavailable/);
  await assert.rejects(testAd.prepare(),/Test adapter unavailable/);
  assert.throws(()=>testAd.complete('question'),/Test adapter unavailable/);
});

test('live API preview on localhost keeps simulated services disabled',async()=>{
  globalThis.location={hostname:'localhost'};
  globalThis.document={documentElement:{hasAttribute:name=>name==='data-live-preview'}};
  const {development,flags}=await import('../app/config.js?live-preview');
  assert.equal(development,false);
  assert.equal(flags.interpretation,false);
  assert.equal(flags.rewarded,false);
});
