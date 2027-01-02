import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {extname,resolve,sep} from 'node:path';

const {chromium,webkit,devices}=createRequire(import.meta.url)(process.argv[2]);
const dist=resolve('dist');
const {release}=JSON.parse(await readFile(resolve(dist,'version.json'),'utf8'));
let servedRelease=release;
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json',
  '.webmanifest':'application/manifest+json','.webp':'image/webp','.png':'image/png'};
const server=createServer(async (request,response)=>{
  const url=new URL(request.url,'http://127.0.0.1');
  if (url.pathname==='/api/context') {
    response.writeHead(200,{'Content-Type':'application/json'});
    return response.end('{}');
  }
  const file=resolve(dist,'.'+decodeURIComponent(url.pathname)+(url.pathname.endsWith('/')?'index.html':''));
  try {
    if (!file.startsWith(dist+sep)) throw Error('Invalid path');
    let body=await readFile(file);
    if (['.html','.js','.json'].includes(extname(file)) && servedRelease!==release) {
      body=body.toString().replaceAll(release,servedRelease);
    }
    if (url.pathname==='/sw.js' && servedRelease==='aaaaaaaaaaaa') {
      // The previous network-only worker did not notify open pages.
      body="self.oninstall=e=>e.waitUntil(self.skipWaiting()); self.onactivate=e=>e.waitUntil(self.clients.claim());";
    }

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
  return page.locator(selector).first().evaluate((target,{x,y,dx,dy})=>{
    const emit=(type,fraction)=>{
      const touch={identifier:1,clientX:x+dx*fraction,clientY:y+dy*fraction};
      const end=type==='touchend';
      const event=new Event(type,{bubbles:true,cancelable:true});
      Object.defineProperties(event,{touches:{value:end?[]:[touch]},changedTouches:{value:[touch]}});
      target.dispatchEvent(event);
    };
    emit('touchstart',0);
    emit('touchmove',0.5);
    const beforeRelease=document.querySelector('#page-swipe-surface').style.transform;
    emit('touchend',1);
    return beforeRelease;
  },{x,y,dx,dy});
}

const active=async (page,route,menu=route)=>{
  await page.waitForURL(origin+'/en/#'+route,{timeout:7000});
  await page.locator('#navigation a[href="#'+menu+'"][aria-current="page"]').waitFor({state:'attached'});
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),'https://mongmongai.com/en/');
};

async function clickNav(page,route){
  const link=page.locator('#navigation a[href="#'+route+'"]');
  if(!await link.isVisible()) await page.locator('.navigation-more-toggle').click();
  await link.click();
}

async function open(browser,options,{standalone=false}={}) {
  const page=await browser.newPage(options);
  if (standalone) {
    await page.addInitScript(()=>{
      const matchMedia=window.matchMedia.bind(window);
      window.matchMedia=query=>query==='(display-mode: standalone)' ? matchMedia('all') : matchMedia(query);
      Object.defineProperty(navigator,'standalone',{value:true});
    });
  }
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
    await active(page,'dream-square');
    await swipe(page,{selector:'#dream-square'});
    await active(page,'dream-square');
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

async function testSwipeScroll(browser,device,{standalone=false}={}) {
  const page=await open(browser,device,{standalone});
  const setScroll=position=>page.evaluate(top=>window.scrollTo({top,behavior:'instant'}),position);
  const waitForScroll=async position=>{
    try {
      await page.waitForFunction(y=>Math.abs(scrollY-y)<=1,position,{timeout:5000});
    } catch (error) {
      const details=await page.evaluate(()=>({hash:location.hash,y:scrollY,calls:window.swipeScrollCalls}));
      throw Error('Expected scroll position '+position+', observed '+JSON.stringify(details),{cause:error});
    }
  };
  const clickMenu=route=>page.locator('#navigation a[href="#'+route+'"]').evaluate(link=>link.click());
  const maxScroll=()=>page.evaluate(()=>document.scrollingElement.scrollHeight-document.scrollingElement.clientHeight);
  try {
    if (standalone) {
      assert.equal(await page.locator('#app-install').isHidden(),true);
      const manifest=await page.evaluate(async()=>{
        const response=await fetch(document.querySelector('link[rel="manifest"]').href);
        return response.json();
      });
      assert.equal(manifest.display,'standalone');
      assert.equal(manifest.start_url,'/en/');
      await page.waitForFunction(()=>Boolean(navigator.serviceWorker?.controller));
    }
    await page.locator('#dream').fill('A draft to preserve.');
    await page.locator('#dream').blur();
    // Shorter pages no longer contain the large footer. Keep the restoration
    // test meaningful with an intentionally tall dream content fixture.
    if(await maxScroll()<360)await page.addStyleTag({content:'#content.view-dream{min-height:150vh}'});
    await setScroll(360);
    await waitForScroll(360);
    await page.evaluate(()=>{
      window.swipeScrollCalls=[];
      const scrollTo=window.scrollTo.bind(window);
      window.scrollTo=(...args)=>{
        const [x,y]=args;
        window.swipeScrollCalls.push(typeof x==='object' ? x.top : y);
        const scroll=document.scrollingElement;
        window.swipeMaxAtRestore=scroll.scrollHeight-scroll.clientHeight;
        scrollTo(...args);
      };
    });
    const transform=await swipe(page);
    if (device.reducedMotion!=='reduce') assert.match(transform,/^translateX\(-/);
    else assert.equal(transform,'');
    await active(page,'dictionary');
    await waitForScroll(360);
    const calls=await page.evaluate(()=>window.swipeScrollCalls);
    assert.ok(calls.length>0 && calls.every(y=>y!==0),'Swipe must never request the top position.');
    await setScroll(720);
    await waitForScroll(720);
    await swipe(page,{x:100,dx:165});
    await active(page,'home');
    await waitForScroll(360);
    assert.equal(await page.locator('#dream').inputValue(),'A draft to preserve.');
    await swipe(page);
    await active(page,'dictionary');
    await waitForScroll(720);
    await page.goBack();
    await active(page,'home');
    await waitForScroll(360);

    await clickMenu('dictionary');
    await active(page,'dictionary');
    await waitForScroll(0);
    await setScroll(450);
    await waitForScroll(450);
    await clickMenu('dictionary');
    await waitForScroll(0);

    await clickMenu('dream-square');
    await active(page,'dream-square');
    const shortPageMax=await maxScroll();
    assert.ok(shortPageMax>=0);
    await clickMenu('hall');
    await active(page,'hall');
    await page.locator('#content').evaluate(content=>{
      const spacer=document.createElement('div');
      spacer.style.height='200vh';
      content.append(spacer);
    });
    await setScroll(shortPageMax+240);
    await waitForScroll(shortPageMax+240);
    await swipe(page);
    await active(page,'dream-square');
    // Mobile emulation can resize the viewport while the destination renders.
    const maxAtRestore=await page.evaluate(()=>window.swipeMaxAtRestore);
    assert.ok(maxAtRestore>=0);
    await waitForScroll(Math.min(shortPageMax+240,maxAtRestore));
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

async function verifyMatchAura(card) {
  await card.locator('.lotto-numbers li').first().waitFor();
  const states=await card.locator('.lotto-numbers li').evaluateAll(balls=>balls.map(ball=>({
    matched:ball.classList.contains('matched'),
    fixed:getComputedStyle(ball).transform==='none' && getComputedStyle(ball).scale==='none',
    aura:getComputedStyle(ball,'::before').animationName,
    stars:getComputedStyle(ball,'::after').animationName
  })));
  assert.ok(states.some(ball=>ball.matched) && states.some(ball=>!ball.matched));
  assert.ok(states.every(ball=>ball.fixed));
  for(const ball of states) {
    assert.equal(ball.aura,ball.matched?'lottery-aura-turn, lottery-aura-pulse':'none');
    assert.equal(ball.stars,ball.matched?'lottery-aura-stars':'none');
  }
}

async function testHallTabs(browser,options) {
  const page=await browser.newPage(options);
  await page.route('**/*',route=>route.request().url().startsWith(origin+'/') ? route.continue() : route.abort());
  await page.route('**/api/context',route=>route.fulfill({json:{liveLottery:true}}));
  let finishFirstDraw, firstDrawPending;
  const firstDrawGate=new Promise(resolve=>{finishFirstDraw=resolve;});
  const firstDrawRequested=new Promise(resolve=>{firstDrawPending=resolve;});
  let firstDraw=true;
  await page.route('**/api/lottery?*',async route=>{
    const game=new URL(route.request().url()).searchParams.get('game');
    if(firstDraw){firstDraw=false;firstDrawPending();await firstDrawGate;}
    return route.fulfill({json:{kind:'official',status:'ok',updatedAt:'2026-12-05T13:00:00Z',draws:[
      {id:game+'-latest',date:'2026-12-05',numbers:[1,2,3,4,5]},
      {id:game+'-older',date:'2026-11-28',numbers:[8,9,10,11,12]}
    ]}});
  });
  await page.route('**/api/hall?*',route=>{
    const game=new URL(route.request().url()).searchParams.get('game');
    const korea=game==='lotto645';
    const matched=korea?[1,2,3,4,5]:[1,2,3,4];
    const record={round:korea?1254:20261212,tier:3,date:'2026-12-12',matched,
      numbers:[...matched,8],winning:[...matched,6],special:korea?null:7,bonus:7,bonus_matched:!korea};
    if (game==='lotto645') record.summary={title:'Dreaming of a golden snake',keywords:['snake','golden','encounter'],content:'The dream featured a golden snake.',interpretation:'The reading explored opportunity.'};
    return route.fulfill({json:{game,stats:{matches:1},records:[record],hasPublishedStories:game==='lotto645'}});
  });
  try {
    await page.goto(origin+'/en/#hall');
    await page.locator('#hall-tab-lotto645[aria-selected="true"]').waitFor();
    await firstDrawRequested;
    assert.equal(await page.locator('#global-lottery .lotto-numbers').count(),0,
      'Do not show archived draw numbers during the initial live request');
    await page.locator('#global-lottery [role="status"]').waitFor();
    finishFirstDraw();
    await page.getByText('lotto645-latest',{exact:false}).waitFor();
    await verifyMatchAura(page.locator('.hall-celebration'));
    await verifyMatchAura(page.locator('.hall-cards .hall-card'));
    const storedCard=page.locator('.hall-cards .hall-dream-card');
    await storedCard.waitFor();
    const text=await storedCard.innerText();
    for (const expected of ['Dreaming of a golden snake','The dream featured a golden snake.','The reading explored opportunity.']) assert.ok(text.includes(expected));
    assert.equal(await page.locator('.hall-empty-story,.hall-fiction-label').count(),0);
    assert.equal(await page.locator('.hall-cards [data-guide],.hall-guide-note').count(),0);
    await page.emulateMedia({reducedMotion:'reduce'});
    const still=await page.locator('.hall-celebration .matched').first().evaluate(ball=>
      [getComputedStyle(ball,'::before').animationName,getComputedStyle(ball,'::after').animationName]);
    assert.deepEqual(still,['none','none']);
    await page.emulateMedia({reducedMotion:'no-preference'});
    await page.getByRole('button',{name:'Older draws',exact:true}).click();
    await page.getByText('lotto645-older',{exact:false}).waitFor();
    await page.getByRole('button',{name:'Close previous draws'}).click();
    assert.equal(await page.locator('#draw-history').isHidden(),true);
    await page.locator('#hall-tab-powerball').click();
    await page.getByText('powerball-latest',{exact:false}).waitFor();
    assert.equal(await page.locator('#hall-game-panel [data-stat-value="powerball.9"]').count(),1);
    assert.equal(await page.locator('#hall-game-panel [data-stat-value="lotto645.1"]').count(),0);
    await verifyMatchAura(page.locator('.hall-celebration'));
    await verifyMatchAura(page.locator('.hall-cards .hall-card'));
    assert.equal(await page.locator('.hall-empty-story,.hall-fiction-label').count(),0);
    assert.equal(await page.locator('.hall-cards [data-guide],.hall-guide-note').count(),0);
    await page.locator('#hall-tab-mega').click();
    await page.getByText('mega-latest',{exact:false}).waitFor();
    await page.locator('.hall-cards .hall-card').first().waitFor();
    await verifyMatchAura(page.locator('.hall-cards .hall-card'));
    assert.equal(await page.locator('.hall-empty-story,.hall-fiction-label').count(),0);
    assert.equal(await page.locator('.hall-cards [data-guide],.hall-guide-note').count(),0);
    const nav=await page.locator('.navigation-primary').evaluate(el=>({position:getComputedStyle(el).position,bottom:el.getBoundingClientRect().bottom,height:innerHeight}));
    if (options.isMobile) {assert.equal(nav.position,'fixed');assert.ok(Math.abs(nav.bottom-nav.height)<=1);}
    else {assert.equal(nav.position,'fixed');assert.ok(nav.bottom<nav.height-100,'Desktop rail must not sit at the bottom');}
  } finally {finishFirstDraw();await page.close();}
}

async function testTypography(browser,options,language) {
  const page=await browser.newPage({...options,serviceWorkers:"block"});
  page.on("pageerror",error=>console.error(error.message));
  const fontHosts=new Set(['cdn.jsdelivr.net','hangeul.pstatic.net']);
  // Allow only local resources and the font CDNs during the design checks.
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.origin===origin || fontHosts.has(url.hostname) ? route.continue() : route.abort();
  });
  await page.route('**/api/context',route=>route.fulfill({json:{
    country:language==='ko'?'KR':'US',dreamReports:true,dreamLucky:true
  }}));
  const game=language==='ko'?'lotto645':'powerball';
  const numbers=language==='ko'?[1,8,17,24,33,41]:[2,13,27,41,66];
  let initialRequests=0;
  await page.route('**/api/dream',route=>{
    const input=route.request().postDataJSON();
    assert.equal(input.request_type,'initial');
    assert.equal(input.game,game);
    assert.ok(!('hall_public_consent' in input) && !('hall_notice' in input));
    initialRequests++;
    return route.fulfill({json:{report:{
      status:'ok',title:'A Dream',locale:language,summary:'A concise reading summary.',symbols:[],life_areas:[],
      scenario_interpretations:[],lucky_numbers:{
        status:'complete',game,main_numbers:numbers,special_numbers:game==='lotto645'?[]:[8]
      }
    },record:{management:'fixture-management-code',round:game==='lotto645'?1250:20261209},hall:{receipt:'test-receipt'},
      hallSummary:{status:'saved',summary:language==='ko'?{title:'달 꿈',keywords:['달','관찰'],content:'달이 등장했어요.',interpretation:'평온을 상징하는 것으로 풀이했어요.'}:{title:'Dreaming of the moon',keywords:['moon','watching'],content:'The dream featured the moon.',interpretation:'The reading explored calm.'}}}});
  });
  try {
    await page.goto(origin+'/'+language+'/#home');
    const display=language==='ko'?'Maru Buri':'Cormorant Garamond';
    const sample=language==='ko'?'꿈 해몽':'Dream reading';
    const displayWeight=language==='ko'?'400':'500';
    const faces=await page.evaluate(async({display,sample,displayWeight})=>{
      const load=async(name,weight)=>{
        try {
          const faces=await document.fonts.load(weight+' 18px "'+name+'"',sample);
          return faces.length>0 && faces.every(face=>face.status==='loaded');
        } catch {
          return false;
        }
      };
      return Promise.all([load(display,displayWeight),load('Pretendard Variable','400')]);
    },{display,sample,displayWeight});
    assert.deepEqual(faces,[true,true],language+' display and text webfonts must load');

    const usesFont=async (selector,family)=>{
      const computed=await page.locator(selector).first().evaluate(element=>getComputedStyle(element).fontFamily);
      assert.ok(computed.includes(family),selector+' uses '+computed);
    };
    for (const selector of ['#content h1','.composer-heading h2']) await usesFont(selector,'Pretendard Variable');
    for (const selector of ['#dream','.navigation a','.site-footer']) {
      await usesFont(selector,'Pretendard Variable');
    }
    // Measure rendered line breaks after the production fonts have loaded.
    const ko=language==='ko';
    const submit=page.locator('#dream-form button[type="submit"]');
    await page.waitForFunction(()=>!document.querySelector('#dream-form button[type="submit"]').disabled);
    assert.equal(await page.locator('.hero h1').textContent(),ko?'오늘은 어떤 꿈을 꾸셨나요?':'What did you dream about last night?');
    assert.equal((await submit.textContent()).trim(),ko?'✦ 몽몽이에게 무료로 꿈 이야기하기':'✦ Get your free dream reading');
    const breaks=await page.evaluate(()=>{
      const readLines=element=>{
        const lines=new Map(),walk=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
        const range=document.createRange();
        while(walk.nextNode()){
          const node=walk.currentNode;
          for(let i=0;i<node.length;i++){
            range.setStart(node,i);
            range.setEnd(node,i+1);
            const top=Math.round(range.getBoundingClientRect().top);
            lines.set(top,(lines.get(top)||'')+node.data[i]);
          }
        }
        return [...lines.values()].map(line=>line.trim()).filter(Boolean);
      };
      const title=document.querySelector('.hero h1'),sub=document.querySelector('.hero p');
      const field=document.querySelector('#dream'),style=getComputedStyle(field);
      const mirror=document.createElement('div');
      Object.assign(mirror.style,{position:'absolute',visibility:'hidden',fontFamily:style.fontFamily,
        fontSize:style.fontSize,letterSpacing:style.letterSpacing,wordBreak:getComputedStyle(field,'::placeholder').wordBreak,
        width:(field.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight))+'px'});
      mirror.textContent=field.placeholder;
      document.body.append(mirror);
      const hint=readLines(mirror);
      mirror.remove();
      const cta=document.querySelector('#dream-form button[type="submit"]');
      return {width:innerWidth,title:readLines(title),sub:readLines(sub),hint,cta:readLines(cta),
        fits:[title,sub,field,cta].every(el=>el.scrollWidth<=el.clientWidth+1)};
    });
    console.log('BRAND_LINES',language,JSON.stringify(breaks));
    assert.ok(breaks.fits && breaks.title.length<=2 && breaks.sub.length<=4 && breaks.hint.length<=3);
    assert.ok(breaks.title.length && breaks.sub.length>=1 && breaks.hint.length && breaks.cta.length===1);
    if (!ko) assert.equal(breaks.sub.join(' '),'Every dream has a story. Explore dream scenes, feelings and traditional interpretations with Mongmong.');
    assert.equal(await page.locator('#site-footer').isHidden(),true);
    await clickNav(page,'info');
    await page.locator('#site-footer').waitFor();
    const footer=await page.locator('.site-footer').evaluate(footer=>{
      const icons=[...footer.querySelectorAll('.share-circle')].map(element=>{
        const style=getComputedStyle(element);
        return [style.width,style.height,style.backgroundColor,style.borderColor];
      });
      const brand=footer.querySelector('.site-footer-brand').getBoundingClientRect();
      const service=footer.querySelector('#footer-service').getBoundingClientRect();
      return {icons,stacked:service.top>=brand.bottom,groups:footer.querySelectorAll('.site-footer-grid > nav').length};
    });
    assert.equal(footer.groups,3);
    assert.ok(footer.icons.length>=6);
    assert.ok(footer.icons.every(icon=>icon.join()===footer.icons[0].join() && icon[0]==='44px' && icon[1]==='44px'));
    assert.equal(footer.stacked,true);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
    await clickNav(page,'home');
    await page.locator('#dream-form').waitFor();

    await page.locator(`input[name="dream-game"][value="${game}"] + .lottery-choice-content`).click();
    assert.equal(await page.locator('input[name="dream-game"]:checked').count(),1);
    assert.equal(await page.locator('[name="hall-public-consent"]').count(),0);
    await page.locator('#hall-registration + button[type="submit"]').waitFor();
    const buttonBox=await submit.boundingBox();
    const lotteryBox=await page.locator('.lottery-choice').boundingBox();
    assert.ok(buttonBox.y+buttonBox.height<=lotteryBox.y);
    const notice=await page.locator('#hall-registration').innerText();
    assert.ok(notice.includes(language==='ko'?'번호 일치 기록':'Number matches are automatically published in the Hall of Fame.'));
    await page.locator('#dream').fill('A dream under a silver moon.');
    const requested=page.waitForResponse(response=>response.url()===origin+'/api/dream',{timeout:10000});
    await page.locator('#dream-form button[type="submit"]').click();
    try {
      assert.equal((await requested).status(),200);
      await page.waitForURL(origin+'/'+language+'/#result',{timeout:10000});
    } catch(error) {
      const status=await page.locator('#dream-error:not([hidden])').textContent({timeout:500}).catch(()=>null);
      throw new Error(language+' reading test stopped after '+initialRequests+' initial requests: '+(status??'no form error'),{cause:error});
    }
    const lucky=page.locator('.lucky-panel');
    await lucky.waitFor();
    const summary=page.locator('.result-next .hall-dream-card');
    await summary.waitFor();
    assert.ok((await summary.innerText()).includes(language==='ko'?'달이 등장했어요.':'The dream featured the moon.'));
    assert.match(await page.locator('.hall-summary-status').innerText(),language==='ko'?/저장 확인/:/saved at issuance/i);
    const tiles=lucky.locator('.lotto-numbers li');
    assert.deepEqual(await tiles.allTextContents(),Array(6).fill('?'));
    await page.evaluate(()=>{
      window.sawFirstLuckyBall=false;
      const probe=new MutationObserver(()=>{
        if(document.querySelectorAll('.lucky-panel .lotto-numbers li:not(.lucky-question)').length===1){
          window.sawFirstLuckyBall=true;
          probe.disconnect();
        }
      });
      probe.observe(document.querySelector('#content'),{childList:true,subtree:true});
    });
    await lucky.locator('[data-global="open-lucky"]').click();
    assert.equal(await lucky.locator('.lucky-reveal-status').textContent(),
      language==='ko'?'꿈속 행운이 하나씩 모습을 드러내요!':'A little magic. May luck find you!');
    assert.deepEqual(await tiles.allTextContents(),Array(6).fill('?'));
    await page.waitForFunction(()=>window.sawFirstLuckyBall===true);
    await lucky.locator('.lucky-disclaimer').waitFor();
    const displayed=(await tiles.allTextContents()).map(Number);
    assert.deepEqual(displayed,game==='lotto645'?numbers:[...numbers,8]);
    assert.equal(initialRequests,1);
    await clickNav(page,'records');
    await page.locator('.mm-history-card').first().waitFor();
    await page.locator('.mm-history-card [data-action="restore-reading"]').first().click();
    await page.waitForURL(origin+'/'+language+'/#result');
    await lucky.waitFor();
    assert.equal(await page.locator('[data-global="generate-lucky"], .lucky-locked, .display-ad').count(),0);
    assert.equal(await page.locator('#content [data-share-block="result"]').count(),1);
    assert.equal(await page.locator('#content [data-global="hall-copy-code"]').count(),0);
    const create=page.locator('.dream-card-invitation .lucky-card-cta');
    assert.equal((await create.textContent()).trim(),language==='ko'?'나만의 꿈 카드 만들기':'Create my dream card');
    if (language==='ko') assert.equal(await lucky.locator('.lucky-disclaimer').textContent(),
      '행운번호는 실제 복권 당첨을 예측하거나 보장하지 않아요.');
    const picker=page.locator('.dream-card-invitation .lucky-share-picker');
    assert.equal(await picker.locator('[data-share-action="kakao"]').isVisible(),false);
    await picker.locator('summary').click();
    for (const platform of ['kakao','instagram','threads','facebook','x','copy','native']) {
      assert.equal(await picker.locator('[data-share-action="'+platform+'"]').isVisible(),true);
    }
    await page.evaluate(()=>{window.open=url=>{window.testSharedUrl=url;};});
    await picker.locator('[data-share-action="facebook"]').click();
    assert.equal(new URL(await page.evaluate(()=>window.testSharedUrl)).hostname,'www.facebook.com');
    await picker.locator('summary').click();
    await create.click();
    const card=page.locator('.share-card-dialog');
    await card.waitFor();
    assert.equal(await card.locator('[data-card-summary-toggle]').getAttribute('aria-pressed'),'true');
    assert.equal(await card.locator('[data-card-lucky-toggle]').getAttribute('aria-pressed'),'true');
    let squareWrites=0;
    await page.route('**/api/dream-square?*',route=>{
      if(route.request().method()!=='GET'){squareWrites++;return route.abort();}
      const query=new URL(route.request().url()).searchParams;
      if(query.has('image'))return route.fulfill({path:resolve(dist,'pwa/icon-512.png'),contentType:'image/png'});
      if(query.has('parent'))return route.fulfill({json:{items:[{
        id:'fixture-reply',nickname:'Stardust Rabbit',avatar:'rabbit',body:'An attached card in a reply',
        created_at:'2026-12-08',likes:0,replies:0,image:true
      }],hasMore:false}});
      const filtered=query.get('filter')==='card'?2:12;
      const start=Number(query.get('page'))*10;
      const items=Array.from({length:Math.max(0,Math.min(10,filtered-start))},(_,i)=>({
        id:'fixture-'+(start+i),nickname:'Moonlit Fox',avatar:'fox',body:'Story '+(start+i+1),
        created_at:'2026-12-08',likes:0,replies:start+i===0?1:0,image:query.get('filter')==='card'||i===0
      }));
      return route.fulfill({json:{items,total:12,filtered,pageSize:10,hasMore:start+10<filtered,sitekey:'fixture'}});
    });
    await card.locator('[data-card-square]').click();
    await page.waitForURL(origin+'/'+language+'/#dream-square');
    const form=page.locator('.square-composer');
    await form.waitFor();
    assert.equal(await form.locator('textarea').inputValue(),'');
    assert.equal(await form.locator('textarea').evaluate(field=>field.required),false);
    assert.equal(await form.locator('[name="consent"]').isChecked(),false);
    await form.locator('.square-attachment img[src^="data:image/png"]').waitFor();
    assert.equal(squareWrites,0);
    await form.locator('[data-square-action="close-compose"]').click();
    assert.equal(await form.isHidden(),true);
    await page.locator('[data-square-feed] .square-card').nth(9).waitFor();
    assert.equal(await page.locator('[data-square-feed] .square-card').count(),10);
    const post=page.locator('[data-square-feed] > .square-card').first();
    await post.locator('[data-square-action="replies"]').click();
    const replyPreview=post.locator('.square-reply .square-card-image');
    await replyPreview.locator('img.square-card-thumbnail').waitFor();
    await page.waitForFunction(()=>document.querySelector('.square-reply .square-card-thumbnail')?.naturalWidth===512);
    const thumbnailWidth=(await replyPreview.locator('img').boundingBox()).width;
    await replyPreview.click();
    const enlarged=page.locator('.square-preview[open] img');
    await enlarged.waitFor();
    await page.waitForFunction(()=>document.querySelector('.square-preview[open] img')?.naturalWidth===512);
    assert.ok((await enlarged.boundingBox()).width>thumbnailWidth);
    assert.match(await enlarged.getAttribute('src'),/image=fixture-reply$/);
    await page.locator('.square-preview[open] button').click();
    await page.locator('.square-preview').waitFor({state:'hidden'});
    await page.locator('.square-pagination [data-page="1"]').first().click();
    await page.locator('.square-pagination [aria-current="page"][data-page="1"]').waitFor();
    assert.equal(await page.locator('[data-square-feed] .square-card').count(),2);
    await page.locator('[data-square-action="filter"][data-filter="card"]').click();
    await page.waitForFunction(()=>document.querySelector('.square-pagination').hidden &&
      document.querySelectorAll('[data-square-feed] .square-card-image').length===2);
    await clickNav(page,'info');
    await page.locator('#content [data-global="hall-manage"]').click();
    await page.locator('#modal [data-global="hall-copy-code"]').waitFor();
    assert.equal(await page.locator('#modal #hall-code').inputValue(),'fixture-management-code');

    await page.goto(origin+'/'+language+'/dictionary/');
    await usesFont('main h1',display);
    await usesFont('main p','Pretendard Variable');
    const canonical=await page.locator('link[rel="canonical"]').getAttribute('href');
    assert.equal(canonical,'https://mongmongai.com/'+language+'/dictionary/');

    await page.goto(origin+'/'+language+'/dictionary/dog/');
    await usesFont('.symbol-article h1',display);
    await page.locator('.symbol-article .symbol-notes').waitFor();
    assert.equal(await page.locator('.symbol-article h3').count(),5);
    assert.equal(await page.locator('.related-dreams a').count(),3);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth));
    await page.locator('.symbol-article .article-cta').click();
    await page.waitForURL(origin+'/'+language+'/#home');
  } finally {
    await page.close();
  }
}

async function testRelease(browser,device,automatic=false) {
  // Also exercise the full release-aware worker, not just the legacy worker.
  servedRelease=automatic?'bbbbbbbbbbbb':'aaaaaaaaaaaa';
  if (automatic && process.env.GITHUB_ACTIONS==='true') {
    const live=await fetch('https://mongmongai.com/version.json',{cache:'no-store',signal:AbortSignal.timeout(8000)})
      .then(response=>response.json()).catch(()=>null);
    if (/^[0-9a-f]{12}$/.test(live?.release) && live.release!==release) servedRelease=live.release;
  }
  const previous=servedRelease;
  const page=await open(browser,device,{standalone:true});
  try {
    const values={'mongmongi.hallManagement':'fixture-code','dream-gyeol.records.v1':'[]','mongmongi.lottery':'mega'};
    await page.evaluate(values=>{
      for(const [key,value] of Object.entries(values)) localStorage.setItem(key,value);
    },values);
    if (browser.browserType().name()==='chromium') {
      await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller));
      await page.evaluate(async()=>{
        await caches.open('mongmong-static-v1');
        await caches.open('unrelated-cache');
      });
    }
    await page.waitForLoadState('networkidle');
    assert.equal(await page.locator('#pwa-update').count(),0);
    servedRelease=release;
    const resume=()=>page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await resume();
    const button=page.locator('#pwa-update button.primary');
    await button.waitFor({timeout:8000});
    if (!automatic) {
      await page.locator('#dream').fill('Keep this draft');
      await resume();
      assert.equal(await page.locator('#pwa-update').count(),1);
      assert.equal(await page.locator('#dream').inputValue(),'Keep this draft');
      await page.locator('#dream').fill('');
      await button.click();
    }
    await page.waitForFunction(id=>document.querySelector('meta[name="mongmong-release"]')?.content===id,release,{timeout:20000});
    await page.waitForLoadState('networkidle');
    await resume();
    assert.equal(await page.locator('#pwa-update').count(),0);
    assert.ok(!page.url().includes('mm_update='));
    assert.ok(await page.evaluate(id=>performance.getEntriesByType('resource').some(r=>r.name.endsWith('/app/install.js?v='+id)),release));
    if (browser.browserType().name()==='chromium') {
      await page.waitForFunction(async()=>!(await caches.has('mongmong-static-v1')));
      assert.equal(await page.evaluate(()=>caches.has('unrelated-cache')),true);
      console.log('Chromium cache migration passed: old app cache removed, unrelated storage preserved.');
    }
    await page.reload({waitUntil:'networkidle'});
    assert.equal(await page.locator('#pwa-update').count(),0);
    for(const [key,value] of Object.entries(values)) assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),value);
    console.log('PWA release transition passed:',browser.browserType().name(),automatic?'automatic':'button',previous,'to',release);
  } finally { servedRelease=release; await page.close(); }
}

async function testCompatibility(browser){
  for(const language of ['ko','en']){
    const page=await browser.newPage({viewport:{width:language==='en'?320:390,height:900},serviceWorkers:'block',acceptDownloads:true});
    await page.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    const base=origin+'/'+language+'/saju/';
    await page.goto(base+'compatibility/');
    await page.locator('#compat-form[data-ready="true"]').waitFor();
    assert.equal(await page.locator('input[name="compat-kind"]').count(),6);
    await page.locator('input[name="compat-kind"][value="marriage"]').check();
    await page.locator('#person-a-name').fill('<A>');
    await page.locator('#person-a-date').fill('1990-05-14');
    await page.locator('#person-a-time').fill('10:30');
    await page.locator('#person-a-zone').selectOption(language==='en'?'America/New_York':'Asia/Seoul');
    await page.locator('#person-b-name').fill('<B>');
    await page.locator('#person-b-date').fill('1992-07-23');
    await page.locator('#person-b-unknown').check();
    await page.locator('#person-b-zone').selectOption(language==='en'?'America/Los_Angeles':'Asia/Seoul');
    await page.locator('#compat-form button[type="submit"]').click();
    await page.locator('.compat-score').waitFor();
    assert.equal(await page.locator('.compat-bar').count(),5);
    assert.equal(await page.locator('.compat-result-card').count(),4);
    assert.match(await page.locator('#compat-subtitle').textContent(),/<A>.*<B>/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const score=await page.locator('.compat-score-number').textContent();
    await page.reload();
    await page.locator('.compat-score').waitFor();
    assert.equal(await page.locator('.compat-score-number').textContent(),score);
    if(browser.browserType().name()==='chromium'){
      const download=page.waitForEvent('download');
      await page.locator('#compat-download').click();
      assert.match((await download).suggestedFilename(),/\.png$/);
    }
    await page.locator('#navigation a[href="/'+language+'/#records"]').click();
    await page.locator('[data-action="restore-compatibility"]').waitFor();
    await page.locator('[data-action="restore-compatibility"]').click();
    await page.locator('.compat-score').waitFor();
    assert.equal(await page.locator('.compat-score-number').textContent(),score);
    await page.locator('#navigation a[href="/'+language+'/#records"]').click();
    await page.locator('[data-action="remove-compatibility"]').click();
    await page.locator('.mm-record-empty').waitFor();
    if(language==='en'){
      await page.goto(base);
      await page.locator('#saju-form[data-ready="true"]').waitFor();
      await page.locator('#saju-name').fill('Alex');
      await page.locator('#saju-date').fill('1980-05-14');
      await page.locator('#saju-time').fill('10:00');
      await page.locator('#saju-zone').selectOption('America/Los_Angeles');
      await page.locator('input[name="direction"][value="male"]').check();
      await page.locator('#saju-form button[type="submit"]').click();
      await page.locator('.saju-chart').waitFor();
      assert.match(await page.locator('h1').textContent(),/Alex.*Four Pillars/);
      assert.equal(await page.locator('.saju-story-chapter').count(),7);
      assert.equal(await page.locator('.saju-month').count(),12);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.locator('#navigation a[href="/en/#records"]').click();
      await page.locator('[data-action="restore-saju"]').click();
      await page.locator('.saju-chart').waitFor();
      assert.ok(page.url().endsWith('/en/saju/result/'));
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
}
async function testReadings(browser){
  for(const language of ['ko','en']) for(const width of [320,390,1440]){
    const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
    let requests=0;
    await page.route('**/*',route=>{
      const url=route.request().url();
      if(url.includes('ads-partners.coupang.com'))requests++;
      return url.startsWith(origin+'/') ? route.continue() : route.abort();
    });
    await page.goto(origin+'/'+language+'/#start');
    await page.locator('.home-readings').waitFor();
    await page.locator('.mm-hero-action').waitFor();
    assert.equal(await page.locator('#dream-form').count(),0);
    assert.equal(await page.locator('#navigation .navigation-primary a').count(),5);
    assert.equal(await page.locator('#navigation .navigation-primary a[href="#dream-square"]').isVisible(),true);
    assert.equal(await page.locator('#site-footer').isHidden(),true);
    if(width>=1056){
      const boxes=await page.locator('#navigation .navigation-primary a').evaluateAll(links=>links.map(link=>{
        const b=link.getBoundingClientRect();return [b.x,b.y,b.width,b.height];
      }));
      assert.ok(boxes.every((b,i)=>b[2]>=160&&(!i||b[1]>=boxes[i-1][1]+boxes[i-1][3])));
    }
    await page.locator('.mm-hero-action').click();
    await page.locator('#dream-form').waitFor();
    await clickNav(page,'records');
    await page.locator('.mm-record-empty').waitFor();
    assert.equal(await page.locator('#site-footer').isHidden(),true);
    await clickNav(page,'dream-square');
    await page.locator('#dream-square').waitFor();
    assert.equal(await page.locator('#site-footer').isHidden(),true);
    await clickNav(page,'info');
    await page.locator('#site-footer').waitFor();
    await clickNav(page,'start');
    await page.locator('.mm-dashboard').waitFor();
    const links=page.locator('.home-readings > div > a');
    assert.equal(await links.count(),3);
    const first=await links.first().boundingBox();
    const second=await links.nth(1).boundingBox();
    assert.equal(first.y===second.y,width>=760);
    const overflow=await page.evaluate(()=>({viewport:innerWidth,width:document.documentElement.scrollWidth,
      elements:[...document.body.querySelectorAll('*')].filter(el=>{const b=el.getBoundingClientRect();return b.width>0&&b.right>innerWidth+1}).slice(0,12).map(el=>[el.className?.baseVal??el.className,Math.round(el.getBoundingClientRect().right)])}));
    assert.ok(overflow.width<=overflow.viewport,JSON.stringify(overflow));
    assert.equal(requests,0);
    if(process.env.BROWSER_EVIDENCE_DIR) {
      await mkdir(process.env.BROWSER_EVIDENCE_DIR,{recursive:true});
      await page.screenshot({path:resolve(process.env.BROWSER_EVIDENCE_DIR,`${browser.browserType().name()}-${language}-${width}-home.png`),fullPage:true});
    }
    await page.locator('.home-reading-guide').waitFor();
    await page.locator('.home-reading-guide a[href="/'+language+'/guide/"]').click();
    await page.locator('#worksheet-copy').waitFor();
    assert.equal(await page.locator('.worksheet-step textarea').count(),4);
    const count=await page.evaluate(()=>localStorage.length);
    await page.locator('#dream-note-0').fill('Private dream memo - test only');
    assert.equal(await page.locator('.worksheet-print-note').first().textContent(),'Private dream memo - test only');
    assert.equal(await page.evaluate(()=>localStorage.length),count);
    assert.equal(await page.locator('meta[name="robots"][content="noindex"]').count(),0);
    assert.equal(await page.locator('script[src*="analytics"],#optional-analytics,.display-ad').count(),0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.goto(origin+'/'+language+'/#start');
    if (language==='ko') {
      await page.locator('.mm-saju a').click();
      await page.locator('#saju-form[data-ready="true"]').waitFor();
      const assertSajuNavigation=async()=>{
        assert.equal(await page.locator('#navigation .navigation-primary a').count(),5);
        assert.equal(await page.locator('#navigation .navigation-primary a[href="/ko/#dream-square"]').isVisible(),true);
        assert.equal(await page.locator('#navigation a[href="/ko/saju/"][aria-current="page"]').count(),1);
        assert.equal(await page.locator('.reading-nav,.saju-footer,.site-footer').count(),0);
        const nav=await page.locator('.navigation-primary').evaluate(el=>({position:getComputedStyle(el).position,bottom:el.getBoundingClientRect().bottom,height:innerHeight}));
        assert.equal(nav.position,'fixed');
        if(width<1056)assert.ok(Math.abs(nav.bottom-nav.height)<=2);
      };
      await assertSajuNavigation();
      const sajuErrors=[];
      page.on('pageerror',err=>sajuErrors.push(err.message));
      await page.locator('#saju-name').fill('<테스트>');
      await page.locator('#saju-date').fill('20240210');
      await page.locator('#saju-time').fill('09:00');
      await page.locator('input[name="direction"][value="male"]').check();
      // Observe the actual on-screen transition before submission. Playwright's
      // click can resolve after navigation on slower CI machines, so polling
      // for a two-second loader after click is inherently racy.
      await page.evaluate(()=>{
        const loader=document.getElementById('saju-loader');
        const key='__saju-test-intro-evidence';
        sessionStorage.removeItem(key);
        let seenAt=null, evidence=null;
        const observer=new MutationObserver(()=>{
          if(seenAt!==null || loader.hidden)return;
          const box=loader.getBoundingClientRect();
          const visible=box.width>0&&box.height>0&&getComputedStyle(loader).display!=='none';
          if(!visible)return;
          seenAt=performance.now();
          evidence={visible,text:loader.textContent,formHidden:document.getElementById('saju-form').getClientRects().length===0};
        });
        observer.observe(loader,{attributes:true,attributeFilter:['hidden']});
        window.addEventListener('pagehide',()=>{
          if(evidence)sessionStorage.setItem(key,JSON.stringify({...evidence,elapsed:performance.now()-seenAt}));
          observer.disconnect();
        },{once:true});
      });
      await page.locator('#saju-form button[type="submit"]').click();
      await page.locator('.saju-chart').waitFor();
      await assertSajuNavigation();
      const introEvidence=await page.evaluate(()=>{
        const key='__saju-test-intro-evidence';
        const evidence=JSON.parse(sessionStorage.getItem(key)??'null');
        sessionStorage.removeItem(key);
        return evidence;
      });
      assert.ok(introEvidence?.visible,'Mascot loader must visibly render before results');
      assert.equal(introEvidence.formHidden,true);
      assert.match(introEvidence.text,/몽몽이가 사주를 살펴보고 있어요/);
      assert.ok(introEvidence.elapsed>=1800,'Mascot loader must remain visible for the presentation interval');
      assert.equal(await page.locator('#saju-loader').isVisible(),false);
      assert.equal(await page.locator('#saju-result').getAttribute('aria-busy'),'false');
      assert.ok(page.url().endsWith('/ko/saju/result/'));
      assert.match(await page.locator('h1').textContent(),/<테스트>/);
      assert.equal(await page.locator('.saju-pillar').count(),4);
      assert.equal(await page.locator('.saju-story-chapter').count(),7);
      assert.match(await page.locator('[data-story="childhood"] h3').textContent(),/자랄까/);
      assert.match(await page.locator('[data-story="relationship"] h3').textContent(),/가족이나 친구/);
      assert.ok(await page.locator('[data-story="preferences"] li').count()>=6);
      assert.match(await page.locator('.saju-story-note').textContent(),/실제 성격이나 어린 시절/);

      assert.equal(await page.locator('.saju-month').count(),12);
      assert.equal(await page.locator('.saju-luck > div').count(),9);
      assert.equal(await page.locator('.saju-life-stage').count(),6);
      assert.equal(await page.locator('.saju-life-stage[aria-current="step"]').count(),1);
      assert.ok(await page.locator('.saju-life-stage .life-period').count()>0);
      assert.equal(await page.locator('.saju-life-stage[data-stage="childhood"] h3').textContent(),'유년기');
      assert.equal(await page.locator('.saju-life-stage[data-stage="later-life"] h3').textContent(),'노년기');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.equal(await page.locator('#optional-analytics,script[src*="analytics"],.display-ad').count(),0);
      if(await page.locator('.saju-month').first().getAttribute('open')===null)await page.locator('.saju-month summary').first().click();
      assert.ok(await page.locator('.saju-month').first().locator('p').count()>=3);
      assert.equal(await page.locator('.saju-month .saju-personal-period').count(),12);
      assert.equal(await page.locator('#saju-annual .saju-personal-period').count(),1);
      assert.match(await page.locator('#saju-annual .saju-detail-fields').textContent(),/공부·놀이.*용돈·물건/);
      assert.doesNotMatch(await page.locator('.saju-insights').last().locator('h3').allTextContents().then(x=>x.join(' ')),/연애|직업|재물/);
      assert.equal(await page.locator('.saju-month').first().locator('dd').count(),5);
      assert.equal(await page.locator('.saju-month').first().getAttribute('open'),'');
      await page.reload();
      await page.locator('.saju-chart').waitFor();
      // Include a synthetic, local-only dream entry to ensure the new records
      // screen shows the two reading types together without overwriting either.
      await page.evaluate(()=>localStorage.setItem('mongmongi.readings.v1',JSON.stringify([{
        createdAt:Date.now()-86400000,source:'mock',input:{text:'Local test dream',moods:[]},
        result:{title:'Local test dream',tags:[],areas:[],elements:[]},entry:{numbers:[1,2,3,4,5,6]}
      }])));
      await page.locator('#navigation a[href="/ko/#records"]').click();
      await page.locator('[data-action="restore-saju"]').waitFor();
      assert.match(await page.locator('.mm-history-card').first().innerText(),/<테스트>님의 사주/);
      assert.equal(await page.locator('[data-action=restore-reading]').count(),1);
      assert.equal(await page.locator('.mm-history-card').count(),2);
      assert.equal(await page.locator('#site-footer').isHidden(),true);
      await page.locator('[data-action="restore-saju"]').click();
      await page.locator('.saju-chart').waitFor();
      assert.match(await page.locator('h1').textContent(),/<테스트>/);
      await assertSajuNavigation();
      assert.equal(await page.locator('#saju-loader').isVisible(),false);
      assert.equal(await page.locator('.saju-life-stage').count(),6);
      await page.locator('#saju-delete').click();
      await page.locator('#saju-form[data-ready="true"]').waitFor();
      assert.equal(await page.evaluate(()=>sessionStorage.getItem('mongmong-saju-session-v1')),null);
      assert.equal(await page.evaluate(()=>localStorage.getItem('mongmongi.saju.readings.v1')),null);
      assert.ok(await page.evaluate(()=>localStorage.getItem('mongmongi.readings.v1')));
      // Verify the actual rendered future-only timeline using a 46-47 year-old
      // test profile; both current and remaining life bands must be age-specific.
      await page.locator('#saju-date').fill('1980-05-14');
      await page.locator('#saju-time').fill('10:30');
      await page.locator('input[name="direction"][value="male"]').check();
      assert.equal(await page.locator('#saju-date').inputValue(),'1980-05-14');
      assert.equal(await page.locator('#saju-time').inputValue(),'10:30');
      await page.locator('#saju-form button[type="submit"]').click();
      try{await page.locator('.saju-chart').waitFor({timeout:15000});}
      catch(e){
        console.error('Adult saju transition:',{url:page.url(),text:(await page.locator('main').innerText()).slice(0,1200),errors:sajuErrors});
        throw e;
      }
      assert.equal(await page.locator('.saju-life-stage').count(),3);
      assert.equal(await page.locator('.saju-story-chapter').count(),7);
      assert.match(await page.locator('[data-story="childhood"] h3').textContent(),/어떤 아이였을까/);
      assert.match(await page.locator('[data-story="relationship"] h3').textContent(),/연애/);
      assert.ok((await page.locator('.saju-story-chapters').textContent()).length>1000);
      assert.match(await page.locator('#saju-annual .saju-personal-period').textContent(),/올해 내 사주와 연결되는 이야기/);
      assert.match(await page.locator('#saju-annual .saju-detail-fields').textContent(),/일·활동.*돈·생활/);

      assert.equal(await page.locator('.saju-life-stage').first().getAttribute('data-stage'),'midlife');
      assert.match(await page.locator('.life-now').textContent(),/현재 만 4[5-9]세/);
      assert.equal(await page.locator('.saju-life-stage[aria-current="step"]').count(),1);
      assert.ok(await page.locator('.life-period.active-period').count()===1);
      assert.equal(await page.locator('.saju-life-stage[data-stage="childhood"]').count(),0);
      assert.ok(await page.locator('.saju-detail-fields dt').count()>12);
      assert.ok(await page.locator('.saju-insights').last().textContent().then(s=>s.length>350));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.locator('#saju-delete').click();
      await page.locator('#saju-form[data-ready="true"]').waitFor();

      await page.locator('input[name="calendar"][value="lunar"]').check();
      await page.locator('#saju-leap').check();
      await page.locator('#saju-date').fill('20250601');
      await page.locator('#saju-unknown').check();
      await page.locator('#saju-form button[type="submit"]').click();
      await page.locator('.saju-chart').waitFor();
      assert.match(await page.locator('#saju-result-subtitle').textContent(),/2025-07-25.*윤달/);
      assert.match(await page.locator('.saju-pillar').last().textContent(),/시간 모름/);
      assert.equal(await page.locator('.saju-life-stage').count(),6);
      assert.equal(await page.locator('.life-period').count(),0);
      assert.match(await page.locator('.saju-life-stage[data-stage="later-life"]').textContent(),/출생시각을 몰라/);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(sajuErrors,[]);
      if(process.env.BROWSER_EVIDENCE_DIR) await page.screenshot({path:resolve(process.env.BROWSER_EVIDENCE_DIR,`${browser.browserType().name()}-ko-${width}-saju.png`),fullPage:true});
      await page.locator('#saju-delete').click();
      await page.locator('#saju-form[data-ready="true"]').waitFor();
      await page.goto(origin+'/ko/saju/result/');
      await page.locator('#saju-result a.article-cta').waitFor();
      await page.goto(origin+'/ko/#start');
      await page.locator('.home-lab header a').click();
      await page.locator('.lab-grid a').first().click();
      await page.locator('.lab time').waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    }
    await page.goto(origin+'/'+language+'/#start');
    await links.first().click();
    await page.locator('.dream-scenarios').waitFor();
    assert.equal(await page.locator('article h3').count(),5);
    assert.equal(await page.locator('.editorial-links a').count(),4);
    await page.locator('.editorial-note').waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(process.env.BROWSER_EVIDENCE_DIR) {
      await page.screenshot({path:resolve(process.env.BROWSER_EVIDENCE_DIR,`${browser.browserType().name()}-${language}-${width}-article.png`),fullPage:true});
    }
    await page.locator('.editorial-links a[href="/'+language+'/privacy/"]').click();
    await page.locator('a[href="https://myadcenter.google.com/"]').waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.goto(origin+'/'+language+'/dictionary/'+(language==='ko'?encodeURIComponent('눈'):'dog')+'/');
    assert.equal(await page.locator('.coupang').count(),0);
    assert.equal(await page.locator('.display-ad').count(),0);
    console.log('Content, navigation and policy checks passed:',browser.browserType().name(),language,width);
    await page.close();
  }
}

// Exercise the real production-origin consent path with all traffic kept on this test runner.
async function testAnalyticsConsent(browser) {
  const page=await browser.newPage({serviceWorkers:'block'});
  const production='https://mongmongai.com';
  let tagRequests=0;
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin===production) {
      if(url.pathname==='/api/stats/visit')return route.fulfill({status:200,json:{}});
      return route.fulfill({response:await route.fetch({url:origin+url.pathname+url.search})});
    }
    if(url.hostname==='www.googletagmanager.com' && url.pathname==='/gtm.js'){
      tagRequests++;
      return route.fulfill({status:200,contentType:'text/javascript',body:'window.testGtmLoaded=true;'});
    }
    return route.abort();
  });
  try {
    await page.goto(production+'/ko/#home');
    await page.locator('#dream').waitFor();
    assert.equal(tagRequests,0);
    await clickNav(page,'info');
    await page.locator('#site-footer').waitFor();
    await page.locator('footer button[data-global="legal"][data-key="cookies"]').click();
    await page.locator('#modal [data-global="allow"]').click();
    await page.waitForFunction(()=>window.testGtmLoaded===true);
    assert.equal(tagRequests,1);
    const consent=await page.evaluate(()=>window.dataLayer.filter(entry=>entry[0]==='consent').map(entry=>[entry[1],entry[2]]));
    assert.deepEqual(consent.map(([mode,state])=>[mode,state.analytics_storage]),[['default','denied'],['update','granted']]);
    assert.ok(consent.every(([,state])=>['ad_storage','ad_user_data','ad_personalization'].every(key=>state[key]==='denied')));
    await clickNav(page,'dictionary');
    await page.waitForFunction(()=>window.dataLayer.some(entry=>entry[0]==='event' && entry[1]==='page_view' &&
      entry[2].send_to==='G-H1V2FT25BX' && entry[2].page_location==='https://mongmongai.com/ko/dictionary/'));
    // The withdrawal reloads the document. Preserve evidence in test-only session storage.
    await page.evaluate(()=>{
      const original=window.dataLayer.push;
      window.dataLayer.push=function(...entries){
        for(const entry of entries)if(entry[0]==='consent' && entry[1]==='update' && entry[2].analytics_storage==='denied')
          sessionStorage.setItem('testAnalyticsRevoked','yes');
        return original.apply(this,entries);
      };
    });
    await clickNav(page,'info');
    await page.locator('#site-footer').waitFor();
    await page.locator('footer button[data-global="legal"][data-key="cookies"]').click();
    await page.locator('#modal [data-global="decline"]').click();
    await page.waitForFunction(()=>sessionStorage.getItem('testAnalyticsRevoked')==='yes' &&
      localStorage.getItem('mongmongi.analytics')==='decline');
    console.log('Production-origin browser analytics consent, sanitized GA4 navigation, and withdrawal passed (no live analytics requests).');
  } finally {
    await page.close();
  }
}

try {
  browsers.push(await chromium.launch(),await webkit.launch());
  const sitemap=await readFile(resolve(dist,'sitemap.xml'),'utf8');
  assert.ok(sitemap.includes('/ko/guide/') && sitemap.includes('/en/guide/'));
  const core=await readFile(resolve(dist,'ko/dictionary/snake/index.html'),'utf8');
  const draft=await readFile(resolve(dist,'ko/dictionary/편의점-영수증/index.html'),'utf8');
  assert.doesNotMatch(core,/<meta name="robots" content="noindex">/);
  assert.match(draft,/<meta name="robots" content="noindex">/);
  assert.ok(sitemap.includes('/ko/dictionary/snake/'));
  assert.ok(!sitemap.includes(encodeURIComponent('편의점-영수증')));
  console.log('Search publishing scope verified: primary, supplementary and bilingual worksheet.');
  for(const browser of browsers)await testReadings(browser);
  for(const browser of browsers)await testCompatibility(browser);
  await testAnalyticsConsent(browsers[0]);
  await testRelease(browsers[0],devices['Pixel 7']);
  await testRelease(browsers[1],devices['iPhone 13']);
  await testRelease(browsers[0],{viewport:{width:1366,height:900}},true);
  await testMobile(browsers[0],devices['Pixel 7']);
  await testNativeTouch(browsers[0]);
  await testSwipeScroll(browsers[0],devices['Pixel 7'],{standalone:true});
  await testMobile(browsers[1],{...devices['iPhone 13'],reducedMotion:'reduce'});
  await testSwipeScroll(browsers[1],{...devices['iPhone 13'],reducedMotion:'reduce'});
  const desktop=await open(browsers[0],{});
  await swipe(desktop);
  await active(desktop,'home');
  await clickNav(desktop,'dictionary');
  await active(desktop,'dictionary');
  await testTypography(browsers[1],devices['iPhone 13'],'ko');
  await testTypography(browsers[0],{viewport:{width:1366,height:900}},'ko');
  await testTypography(browsers[0],devices['Pixel 7'],'en');
  await testTypography(browsers[0],{viewport:{width:1366,height:900}},'en');
  await testHallTabs(browsers[0],devices['Pixel 7']);
  await testHallTabs(browsers[0],{viewport:{width:1280,height:900}});
  console.log('Mobile and desktop navigation, typography, and footer checks passed.');
} finally {
  await Promise.allSettled(browsers.map(browser=>browser.close()));
  server.close();
}
