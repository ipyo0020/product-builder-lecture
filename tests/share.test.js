import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeShareIntent,makeShareUrl,setupSharing,shareControls} from '../app/share.js';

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
  assert.doesNotMatch(shareControls('ko',{compact:true}),/data-share-action="image"/);
  assert.match(shareControls('en',{article:true}),/Share this dream dictionary page/);
});

function useBrowser(t,{source='threads',consent=false,clipboard=true,native}={}) {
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
  const document={
    documentElement:{lang:'en'},
    addEventListener:(event,fn)=>listeners.set(event,fn),
    querySelector:selector=>({
      'link[rel="canonical"]':{href:article.href},
      'meta[property="og:title"]':{content:article.title}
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
    copied:clipboardWrites,opened,status,manual,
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
  assert.deepEqual(browser.track().at(-1),{
    event:'mongmong_share',share_action:'click',share_platform:'x',share_surface:'dictionary'
  });
});

test('unrecognized referral is ignored and unconfigured Kakao falls back to a copyable link',async t=>{
  const browser=useBrowser(t,{source:'private payload',consent:true,clipboard:false});
  setupSharing();
  assert.deepEqual(browser.track(),[]);
  await browser.click('kakao','result');
  assert.equal(browser.opened.length,0);
  assert.equal(browser.manual.hidden,false);
  assert.match(browser.status.textContent,/Select and copy/);
  assert.equal(browser.manual.value,'https://mongmongai.com/en/?utm_source=kakao&utm_medium=social&utm_campaign=mongmong_share');
});
