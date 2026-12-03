import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {interpretEnglish, interpretKorean, followupEnglish} from '../app/locales/readings.js';

test('both existing symbol interpretation engines retain dream context',()=>{
  assert.ok(interpretKorean({text:'달빛이 비치는 바다',moods:[]}).tags.includes('바다'));
  const reading=interpretEnglish({text:'I watched a snake on a path',moods:['불안함']});
  assert.ok(reading.tags.includes('Snake'));
  assert.match(followupEnglish(reading,'What does the snake mean?'),/approached it/);
});
test('test reward survives an answer failure and supports a second question with a new reward',async()=>{
  globalThis.location={hostname:'localhost'};
  const {mockDream,testAd}=await import('../app/mock.js');
  const {settings}=await import('../app/config.js');
  const input={text:'I saw a snake.',moods:[]};
  const session=await mockDream.initial({input,interpret:interpretEnglish,game:'powerball'});
  assert.equal(session.reward,null);
  assert.equal(session.entry.numbers.length,5);
  await assert.rejects(mockDream.reply({session,question:'snake?',interpret:()=> 'test'}),/Missing reward/);
  settings.adOutcome='adminNoAd';
  assert.equal(await testAd.prepare(),'adminNoAd');
  settings.adOutcome='adminNetwork';
  assert.equal(await testAd.prepare(),'adminNetwork');
  settings.adOutcome='normal';
  assert.equal(await testAd.prepare(),'normal');
  const question='What did the snake mean?';
  session.reward=testAd.complete(question);
  const reward=session.reward;
  settings.failReply=true;
  const request={session,question,interpret:q=>followupEnglish(session.result,q)};
  await assert.rejects(mockDream.reply(request),/Simulated reply failure/);
  assert.equal(session.reward,reward);
  assert.match(await mockDream.reply(request),/approached it/);
  await assert.rejects(mockDream.reply({...request,question:'A new question'},),/Missing reward/);
  assert.notEqual(testAd.complete('A new question').id,reward.id);
});
test('previously inserted analytics are gated behind consent markup',async()=>{
  const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
  const match=html.match(/<template id="optional-analytics">([\s\S]*?)<\/template>/);
  assert.ok(match);
  assert.match(match[1],/GTM-TRV8J7XW/);
  assert.match(match[1],/znf7jb02v2/);
  assert.doesNotMatch(html.replace(match[0],''),/googletagmanager\.com|clarity\.ms/);
});
