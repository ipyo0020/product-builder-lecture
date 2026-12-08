import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {extname,resolve,sep} from 'node:path';

const {chromium,webkit,devices}=createRequire(import.meta.url)(process.argv[2]);
const dist=resolve('dist');
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json',
  '.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png'};
const server=createServer(async (request,response)=>{
  const url=new URL(request.url,'http://127.0.0.1');
  if (url.pathname==='/api/context') {
    response.writeHead(200,{'Content-Type':'application/json'});
    return response.end('{}');
  }
  const file=resolve(dist,'.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''));
  try {
    if (!file.startsWith(dist+sep)) throw Error('Invalid path');
    const body=await readFile(file);
    response.writeHead(200,{'Content-Type':types[extname(file)]??'application/octet-stream'});
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end();
  }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port;
const browsers=[];

async function swipe(page,{selector='#content',x=305,y=350,dx=-165,dy=0}={}) {
  await page.locator(selector).first().evaluate((target,{x,y,dx,dy})=>{
    const emit=(type,fraction)=>{
      const touch={identifier:1,clientX:x+dx*fraction,clientY:y+dy*fraction};
      const end=type==='touchend';
      const event=new Event(type,{bubbles:true,cancelable:true});
      Object.defineProperties(event,{touches:{value:end?[]:[touch]},changedTouches:{value:[touch]}});
      target.dispatchEvent(event);
    };
    emit('touchstart',0);
    emit('touchmove',0.5);
    emit('touchend',1);
  },{x,y,dx,dy});
}

const active=async (page,route,menu=route)=>{
  await page.waitForURL(origin+'/en/#'+route,{timeout:7000});
  await page.locator('#navigation a[href="#'+menu+'"][aria-current="page"]').waitFor();
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),'https://mongmongai.com/en/');
};

async function open(browser,options) {
  const page=await browser.newPage(options);
  await page.route('**/*',route=>route.request().url().startsWith(origin+'/') ? route.continue() : route.abort());
  await page.goto(origin+'/en/#home');
  await page.locator('#dream').waitFor();
  return page;
}

async function testMobile(browser,device) {
  const page=await open(browser,device);
  try {
    await page.locator('#dream').fill('I dreamed about a snake.');
    await swipe(page,{selector:'#dream'});
    await active(page,'home');
    await swipe(page,{x:12,dx:170});
    await active(page,'home');
    await swipe(page,{dx:-34,dy:-165});
    await active(page,'home');

    await swipe(page);
    await active(page,'dictionary');
    await page.evaluate(()=>{
      const slider=document.createElement('div');
      slider.id='test-horizontal-slider';
      slider.style.cssText='width:100px;overflow-x:auto';
      slider.innerHTML='<div style="width:300px">Image rail</div>';
      document.querySelector('#content').append(slider);
    });
    await swipe(page,{selector:'#test-horizontal-slider div'});
    await active(page,'dictionary');
    await swipe(page);
    await active(page,'hall');
    await swipe(page);
    await active(page,'info');
    await swipe(page);
    await active(page,'info');
    await page.goBack();
    await active(page,'hall');
    await page.goBack();
    await active(page,'dictionary');

    await page.locator('#navigation a[href="#home"]').click();
    await active(page,'home');
    assert.equal(await page.locator('#dream').inputValue(),'I dreamed about a snake.');
    await page.locator('#dream-form button[type="submit"]').click();
    await active(page,'result','home');
    const before=await page.locator('#content h1').textContent();
    await swipe(page);
    await active(page,'dictionary');
    await swipe(page,{x:100,dx:165});
    await active(page,'result','home');
    assert.equal(await page.locator('#content h1').textContent(),before);
  } finally {
    await page.close();
  }
}

async function testNativeTouch(browser) {
  const page=await open(browser,devices['Pixel 7']);
  try {
    const cdp=await page.context().newCDPSession(page);
    const drag=async (x,y,dx,dy)=>{
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
      for (let step=1;step<=8;step++) {
        await cdp.send('Input.dispatchTouchEvent',{
          type:'touchMove',touchPoints:[{x:x+dx*step/8,y:y+dy*step/8}]
        });
      }
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    };
    const heading=await page.locator('#content h1').boundingBox();
    await drag(Math.round(heading.x+heading.width*0.75),Math.round(heading.y+heading.height/2),-160,0);
    await active(page,'dictionary');
    await page.locator('#navigation a[href="#home"]').click();
    await active(page,'home');
    await drag(180,430,0,-190);
    await page.waitForFunction(()=>scrollY>30);
    await active(page,'home');
  } finally {
    await page.close();
  }
}

try {
  browsers.push(await chromium.launch(),await webkit.launch());
  await testMobile(browsers[0],devices['Pixel 7']);
  await testNativeTouch(browsers[0]);
  await testMobile(browsers[1],{...devices['iPhone 13'],reducedMotion:'reduce'});
  const desktop=await open(browsers[0],{});
  await swipe(desktop);
  await active(desktop,'home');
  await desktop.locator('#navigation a[href="#dictionary"]').click();
  await active(desktop,'dictionary');
  console.log('Android Chromium, iPhone WebKit, and desktop navigation checks passed.');
} finally {
  await Promise.allSettled(browsers.map(browser=>browser.close()));
  server.close();
}
