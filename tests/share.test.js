import {test} from 'node:test';
import assert from 'node:assert/strict';
import {luckyShareControls,makeShareIntent,makeShareUrl,prepareKakaoCardPreview,setupSharing,shareControls} from '../app/share.js';

test('links target official localized pages with fixed share attribution',()=>{
  const service=new URL(makeShareUrl('ko','copy','#result?dream=x'));
  assert.equal(service.origin,'https://mongmongai.com');
  assert.equal(service.pathname,'/ko/');
  assert.equal(service.hash,'');
  assert.deepEqual(Object.fromEntries(service.searchParams),{
    utm_source:'copy',utm_medium:'social',utm_campaign:'mongmong_share'
  });
  const article=new URL(makeShareUrl('en','x','/en/dictionary/snake/'));
  assert.equal(article.pathname,'/en/dictionary/snake/');
  assert.equal(article.searchParams.get('utm_source'),'x');
  assert.equal(new URL(makeShareUrl('en','private','/en/dictionary/snake/?dream=private/')).pathname,'/en/');
  assert.equal(new URL(makeShareUrl('en','private','/en/dictionary/%EB%B1%80/')).searchParams.get('utm_source'),'native');
  assert.equal(new URL(makeShareUrl('en','threads','/en/dictionary/%EB%B1%80/')).pathname,'/en/dictionary/%EB%B1%80/');
});

test('platform intents encode text and the link without introducing additional params',()=>{
  const data={message:'🌙 꿈 & dream?\n#Mongmong',url:makeShareUrl('ko','threads')};
  const threads=new URL(makeShareIntent('threads',data));
  const x=new URL(makeShareIntent('x',data));
  const facebook=new URL(makeShareIntent('facebook',data));
  assert.equal(threads.origin+threads.pathname,'https://www.threads.com/intent/post');
  assert.equal(x.origin+x.pathname,'https://x.com/intent/tweet');
  for(const intent of [threads,x]) assert.deepEqual(Object.fromEntries(intent.searchParams),{text:data.message,url:data.url});
  assert.deepEqual(Object.fromEntries(facebook.searchParams),{u:data.url});
  assert.equal(makeShareIntent('constructor',data),null);
});

test('result, homepage and article provide their intended controls',()=>{
  const result=shareControls('ko',{result:true});
  for (const action of ['kakao','instagram','threads','facebook','x','image','copy','native']) {
    assert.match(result,new RegExp(`data-share-action="${action}"`));
  }
  assert.match(result,/나의 꿈 이야기 공유하기/);
  assert.match(result,/data-share-action="image"[\s\S]*?<rect x="5" y="2\.5" width="14" height="19"/);
  assert.doesNotMatch(shareControls('ko',{compact:true}),/data-share-action="image"/);
  assert.match(shareControls('en',{article:true}),/Share this dream dictionary page/);
  const lucky=luckyShareControls('ko');
  assert.match(lucky,/class="primary lucky-card-cta"[\s\S]*?나만의 꿈 카드 만들기/);
  assert.match(lucky,/<details class="lucky-share-picker">[\s\S]*?공유하기/);
  assert.equal((lucky.match(/data-share-action="image"/g)??[]).length,1);
  for (const platform of ['kakao','instagram','threads','facebook','x','copy','native']) {
    assert.match(lucky,new RegExp(`data-share-action="${platform}"`));
  }
});

function useBrowser(t,{source='threads',consent=false,clipboard=true,native,kakao,kakaoKey}={}) {
  const names=['location','localStorage','sessionStorage','window','document','navigator'];
  const previous=Object.fromEntries(names.map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
  t.after(()=>{
    for(const name of names) {
      if(previous[name]) Object.defineProperty(globalThis,name,previous[name]);
      else delete globalThis[name];
    }
  });
  const listeners=new Map();
  const stored=new Map();
  const clipboardWrites=[];
  const opened=[];
  const status={};
  const manual={focus(){},select(){}};
  const article={
    title:'The dream meaning of a snake',href:'https://mongmongai.com/en/dictionary/snake/?private=1#result'
  };
  const scripts=[];
  const document={
    documentElement:{lang:'en'},
    createElement:()=>({remove(){}}),
    head:{append(script){
      scripts.push(script);
      queueMicrotask(()=>{
        if(kakao){browser.window.Kakao=kakao;script.onload();}
        else script.onerror();
      });
    }},
    addEventListener:(event,fn)=>listeners.set(event,fn),
    querySelector:selector=>({
      'link[rel="canonical"]':{href:article.href},
      'meta[property="og:title"]':{content:article.title},
      'meta[name="kakao-javascript-key"]':kakaoKey?{content:kakaoKey}:undefined
    }[selector])
  };
  let allowed=consent;
  const navigator={
    ...(clipboard?{clipboard:{writeText:async value=>clipboardWrites.push(value)}}:{}),
    ...(native?{share:native}:{})
  };
  const location={
    origin:'https://mongmongai.com',
    pathname:'/en/',
    search:new URLSearchParams({utm_source:source,utm_medium:'social',utm_campaign:'mongmong_share',private:'sensitive'}).toString()
  };
  const browser={
    document,navigator,location,
    localStorage:{getItem:()=>allowed?'allow':'deny'},
    sessionStorage:{getItem:key=>stored.get(key),setItem:(key,value)=>stored.set(key,value)},
    window:{open:(...values)=>opened.push(values)}
  };
  for(const name of names) Object.defineProperty(globalThis,name,{configurable:true,writable:true,value:browser[name]});
  return {
    track:()=>browser.window.dataLayer??[],
    allow(){allowed=true;listeners.get('mongmong:analytics-ready')();},
    referral(platform){
      const params=new URLSearchParams(location.search);
      params.set('utm_source',platform);
      location.search=params.toString();
      listeners.get('mongmong:analytics-ready')();
    },
    copied:clipboardWrites,opened,status,manual,scripts,
    click(action,surface) {
      const block={
        dataset:{shareBlock:surface},
        querySelector:selector=>selector==='[data-share-status]'?status:manual
      };
      const button={dataset:{shareAction:action},closest:()=>block};
      return listeners.get('click')({target:{closest:()=>button}});
    }
  };
}

test('referral is recorded once after consent using only an allowlisted source',async t=>{
  const browser=useBrowser(t);
  setupSharing();
  assert.deepEqual(browser.track(),[]);
  browser.allow();
  browser.allow();
  assert.deepEqual(browser.track(),[{event:'mongmong_share_referral',share_platform:'threads'}]);
  browser.referral('facebook');
  browser.referral('threads');
  assert.deepEqual(browser.track().map(event=>event.share_platform),['threads']);
  await browser.click('x','dictionary');
  assert.equal(browser.opened.length,1);
  const target=new URL(browser.opened[0][0]);
  assert.equal(target.searchParams.get('url'),'https://mongmongai.com/en/dictionary/snake/?utm_source=x&utm_medium=social&utm_campaign=mongmong_share');
  assert.match(target.searchParams.get('text'),/What lottery numbers might be hidden in your dream\?/);
  assert.match(target.searchParams.get('text'),/The dream meaning of a snake/);
  assert.match(target.searchParams.get('text'),/No sign-up required/);
  assert.deepEqual(browser.track().at(-1),{
    event:'mongmong_share',share_action:'click',share_platform:'x',share_surface:'dictionary'
  });
});

test('unrecognized referral is ignored and unconfigured Kakao falls back to a copyable link',async t=>{
  const browser=useBrowser(t,{source:'private payload',consent:true,clipboard:false});
  setupSharing();
  assert.deepEqual(browser.track(),[]);
  await browser.click('kakao','home');
  assert.equal(browser.opened.length,0);
  assert.equal(browser.manual.hidden,false);
  assert.match(browser.status.textContent,/Select and copy/);
  assert.equal(browser.manual.value,'https://mongmongai.com');
});

test('the official Kakao SDK receives the branded feed and copies the homepage link on failure',async t=>{
  const initialized=[];
  const messages=[];
  let fails=false;
  const kakao={
    isInitialized:()=>initialized.length>0,
    init:key=>initialized.push(key),
    Share:{sendDefault:message=>{
      if(fails)throw new Error('SDK rejected the share');
      messages.push(message);
    }}
  };
  const browser=useBrowser(t,{kakao,kakaoKey:'public-test-js-key'});
  setupSharing({getResult:()=>{assert.fail('Kakao link sharing must not access the dream result');}});
  await browser.click('kakao','home');
  assert.deepEqual(initialized,['public-test-js-key']);
  assert.equal(browser.scripts.length,1);
  assert.match(browser.scripts[0].src,/^https:\/\/t1\.kakaocdn\.net\/kakao_js_sdk\//);
  assert.match(browser.scripts[0].integrity,/^sha384-/);
  const link={webUrl:'https://mongmongai.com',mobileWebUrl:'https://mongmongai.com'};
  assert.deepEqual(messages[0],{
    objectType:'feed',
    content:{title:'몽몽이 무료 AI 꿈 해몽',description:'당신의 꿈에는 어떤 로또번호가 숨어 있을까요? 꿈 이야기 · 무료 AI 해몽 · 꿈에서 떠올린 로또번호. 회원가입 없이 이용하세요.',
      imageUrl:'https://mongmongai.com/pwa/social-preview.png',imageWidth:1200,imageHeight:630,link},
    buttons:[{title:'무료 꿈 해몽 받기',link}]
  });
  await browser.click('kakao','dictionary');
  assert.match(messages[1].content.link.webUrl,/\/en\/dictionary\/snake\//);
  fails=true;
  await browser.click('kakao','home');
  assert.deepEqual(browser.copied,['https://mongmongai.com']);
  assert.match(browser.status.textContent,/Share link copied/);
});


test('dream result image targets do not open a promotional intent',async t=>{
  const browser=useBrowser(t);
  let requests=0;
  setupSharing({getResult:()=>{requests++;return null;}});
  for(const action of ['instagram','threads','kakao','native']) await browser.click(action,'result');
  assert.equal(requests,4);
  assert.deepEqual(browser.opened,[]);
});

test('the Kakao preview uploads the PNG with a FileList and returns an explicit send action',async t=>{
  const uploads=[];
  const messages=[];
  const original=Object.getOwnPropertyDescriptor(globalThis,'DataTransfer');
  Object.defineProperty(globalThis,'DataTransfer',{configurable:true,value:class{
    files=[];
    items={add:file=>this.files.push(file)};
  }});
  t.after(()=>original?Object.defineProperty(globalThis,'DataTransfer',original):delete globalThis.DataTransfer);
  const kakao={
    isInitialized:()=>true,
    Share:{
      uploadImage:async ({file})=>{uploads.push(file[0]);return {infos:{original:{url:'https://mud-kage.kakao.com/dn/dream.png'}}};},
      sendDefault:message=>messages.push(message)
    }
  };
  useBrowser(t,{kakao,kakaoKey:'public-test-js-key'});
  window.Kakao=kakao;
  const file=new File(['card'],'mongmong-feed.png',{type:'image/png'});
  const send=await prepareKakaoCardPreview(file,'en',{width:1080,height:1350});
  assert.deepEqual(uploads,[file]);
  assert.deepEqual(messages,[]);
  await send();
  assert.equal(messages[0].content.imageUrl,'https://mud-kage.kakao.com/dn/dream.png');
  assert.match(messages[0].content.link.webUrl,/^https:\/\/mongmongai\.com\/en\/\?utm_source=kakao/);
});
