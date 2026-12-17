import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {siteOrigin} from '../app/site.js';
import {validNumbers} from '../app/lottery.js';

const {chromium,devices}=createRequire(import.meta.url)(process.argv[2]);
const browser=await chromium.launch({headless:false});
const pickleKey=(process.env.PICKLE_CREDENTIAL??'').split('.')[0];
let page;
let stage='open_public_form';
try {
  page=await browser.newPage({...devices['Pixel 7'],serviceWorkers:'block'});
  let initialCount=0;
  await page.route('**/*',async route=>{
    const request=route.request();
    const url=new URL(request.url());
    if (url.origin===siteOrigin && url.pathname==='/api/dream' && request.method()==='POST') {
      const input=request.postDataJSON();
      assert.equal(input.request_type,'initial');
      initialCount++;
      // Exercise the public flow without enrolling the test dream for publication.
      delete input.hall_notice;
      delete input.story_notice;
      return route.continue({postData:JSON.stringify(input)});
    }
    if (url.origin===siteOrigin || url.hostname==='challenges.cloudflare.com') return route.continue();
    return route.abort();
  });
  if (/^[a-f0-9]{64}$/.test(pickleKey)) {
    stage='configured_pickle_login';
    const login=siteOrigin+'/api/pickle/login';
    await page.goto(login,{waitUntil:'domcontentloaded',timeout:25000});
    await page.locator('input[name="key"]').fill(pickleKey);
    const [loggedIn]=await Promise.all([
      page.waitForResponse(response=>response.url()===login && response.request().method()==='POST',{timeout:15000}),
      page.locator('button[type="submit"]').click()
    ]);
    assert.equal(loggedIn.status(),303);
    console.log('Using a scoped Pickle browser session for the live test.');
  }
  await page.goto(siteOrigin+'/ko/',{waitUntil:'domcontentloaded',timeout:25000});
  await page.locator('label:has(input[name="dream-game"][value="lotto645"])').click({timeout:15000});
  await page.locator('#dream').fill('달빛이 비치는 조용한 호수에서 작은 나무배를 타고 있었어요. 물결이 잔잔해서 마음이 평온했어요.');
  stage='public_challenge_and_initial_request';
  const posted=page.waitForResponse(response=>response.url()===siteOrigin+'/api/dream' &&
    response.request().method()==='POST',{timeout:185000});
  const formError=page.locator('#dream-error:not([hidden])').waitFor({timeout:185000}).then(()=>null);
  await page.locator('#dream-form button[type="submit"]').click();
  const response=await Promise.race([posted,formError]);
  if (!response) throw Error('The form reported an error before the reading response');
  if (response.status()!==200) {
    const trace=await response.headerValue('x-mongmong-dream-trace');
    console.error('Initial reading HTTP '+response.status()+(/^[a-f0-9-]{36}$/.test(trace??'')?' (trace '+trace+')':''));
  }
  assert.equal(response.status(),200);
  stage='numbers_visible_in_initial_result';
  const result=await response.json();
  const lucky=result.report?.lucky_numbers;
  assert.equal(result.report?.status,'ok');
  assert.ok(result.report.summary?.trim());
  assert.equal(lucky?.status,'complete');
  assert.equal(lucky.game,'lotto645');
  assert.ok(validNumbers(lucky.main_numbers,6,45));
  assert.equal(lucky.special_numbers.length,0);
  assert.equal(initialCount,1);
  assert.ok(Number.isInteger(result.record?.round));
  assert.ok(result.hall?.receipt);
  const panel=page.locator('.lucky-panel');
  await panel.waitFor({timeout:10000});
  assert.equal(await panel.locator('h2').textContent(),'꿈에서 찾은 행운번호');
  const tiles=panel.locator('.lotto-numbers li');
  assert.deepEqual(await tiles.allTextContents(),Array(6).fill('?'));
  assert.equal(await panel.locator('.lucky-reveal-status').textContent(),'몽몽이가 당신의 꿈속 행운을 모으고 있어요');
  stage='open_and_reveal_saved_numbers';
  await panel.getByRole('button',{name:'행운번호 열어보기'}).click();
  assert.equal(await panel.locator('.lucky-reveal-status').textContent(),'꿈속 행운이 하나씩 모습을 드러내요!');
  assert.deepEqual(await tiles.allTextContents(),Array(6).fill('?'));
  await page.waitForFunction(()=>document.querySelectorAll('.lucky-panel .lotto-numbers li:not(.lucky-question)').length===1);
  assert.equal((await tiles.allTextContents()).filter(value=>value==='?').length,5);
  await panel.locator('.lucky-disclaimer').waitFor();
  assert.equal(await panel.locator('.lucky-reveal-status').textContent(),'몽몽이가 전하는 오늘의 행운번호예요');
  assert.deepEqual((await tiles.allTextContents()).map(Number),lucky.main_numbers);
  assert.equal(initialCount,1);
  assert.equal(await page.locator('[data-global="generate-lucky"], .lucky-locked').count(),0);

  stage='persisted_numbers_readback';
  const stored=await page.evaluate(async receipt=>{
    const response=await fetch('/api/hall/numbers',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({receipt}),
      signal:AbortSignal.timeout(10000)
    });
    const body=await response.json();
    return {status:response.status,game:body.lucky?.game,numbers:body.lucky?.main_numbers,round:body.record?.round};
  },result.hall.receipt);
  assert.equal(stored.status,200);
  assert.equal(stored.game,lucky.game);
  assert.deepEqual(stored.numbers,lucky.main_numbers);
  assert.equal(stored.round,result.record.round);
  console.log('One live reading displayed the closed card, spell, and sequential numbers. D1 read-back matched the display and round.');
} catch {
  console.error('Production verification stopped at '+stage+'.');
  if (stage==='public_challenge_and_initial_request') {
    const errorVisible=await page.locator('#dream-error').isVisible().catch(()=>false);
    if (errorVisible) console.error('Public UI: '+(await page.locator('#dream-error').textContent()).trim().slice(0,180));
    const challengeVisible=await page.locator('#turnstile-host').isVisible().catch(()=>false);
    console.error('Public form error visible: '+errorVisible+'. Turnstile host visible: '+challengeVisible+'.');
  }
  process.exitCode=1;
} finally {
  await browser.close();
}
