// Start ../preview.py first. Pass an installed Playwright module path as argv[2].
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.argv[2]||'playwright');
const browser=await chromium.launch();
const results=[], errors=[];
await mkdir('screenshots',{recursive:true});
try {
  for(const lang of ['ko','en']) for(const [width,height] of [[360,800],[390,844],[430,932],[1280,800],[1440,900],[1920,1080]]) {
    const row={lang,width};
    for(const [version,port] of [['before',3001],['after',3000]]) {
      const page=await browser.newPage({viewport:{width,height},isMobile:width<761,hasTouch:width<761,
        reducedMotion:'reduce',locale:lang==='ko'?'ko-KR':'en-US',serviceWorkers:'block'});
      try {
        await page.goto(`http://127.0.0.1:${port}/${lang}/`);
        await page.waitForSelector('#dream');
        await page.evaluate(()=>document.fonts.ready);
        await page.waitForTimeout(1200);
        await page.screenshot({path:`screenshots/${lang}-${width}-${version}.png`,fullPage:true});
        row[version]=await page.evaluate(()=>({
          length:document.documentElement.scrollHeight,
          text:document.querySelector('main').innerText.replace(/\s/g,'').length,
          overflow:document.documentElement.scrollWidth-innerWidth
        }));
        if(version==='after'){
          assert.ok(row.after.overflow<=0);
          const field=page.locator('#dream');
          const h=(await field.boundingBox()).height;
          assert.ok(h>=120 && h<=150);
          await page.click('[data-action=sample-random]');
          assert.ok(await field.inputValue());
          await field.fill('dream '.repeat(150));
          assert.ok((await field.boundingBox()).height>h);
          await field.fill('');
          const more=page.locator('[data-action=more-moods]');
          await more.click();
          const extra=page.locator('[data-extra]').last();
          await extra.click();
          await page.locator('[data-action=mood]').first().click();
          await more.click();
          assert.ok(await extra.isVisible());
          assert.equal(await page.locator('.moods [aria-pressed=true]:visible').count(),2);
          assert.equal(await page.locator('.lottery-choice-card').count(),3);
          for(const card of await page.locator('.lottery-choice-card').all()){
            await card.click();
            assert.ok(await card.locator('input').isChecked());
          }
          await page.click('#hall-registration summary');
          assert.ok(await page.locator('#hall-registration a').isVisible());
        }
      } catch(e){ errors.push({lang,width,version,error:String(e)}); }
      finally { await page.close(); }
    }
    if(row.before && row.after) for(const k of ['length','text'])
      row[k+'ReductionPercent']=Math.round(100*(1-row.after[k]/row.before[k]));
    results.push(row);
  }
} finally { await browser.close(); }
await writeFile('screenshots/results.json',JSON.stringify({results,errors},null,2));
assert.deepEqual(errors,[]);
