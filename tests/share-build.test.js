import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cp,mkdtemp,readFile,rm,stat,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {dictionaryEdits} from '../app/locales/dictionary-edits.js';

test('generated public pages expose localized metadata, discoverable content and share controls', async t=>{
  const cwd=await mkdtemp(join(tmpdir(),'mongmong-social-build-'));
  t.after(()=>rm(cwd,{recursive:true,force:true}));
  const sources=['app','editorial','pwa','scripts','words','word-index.js','index.html','package.json',
    'dream-sky.webp','mongmongi-mascot.webp','ads.txt'];
  await Promise.all(sources.map(file=>cp(file,join(cwd,file),{recursive:true})));
  const testKey='0'.repeat(32);
  const verification='<meta name="naver-site-verification" content="0425330e3c5b379f4ce9b7815bf184bff7c3c645" />';
  function verifyNaver(html){
    assert.ok(html.split('</head>')[0].includes(verification));
    assert.equal(html.split('name="naver-site-verification"').length,2);
  }
  const env={...process.env,KAKAO_JAVASCRIPT_KEY:'',CF_PAGES:'',CF_PAGES_BRANCH:''};
  execFileSync(process.execPath,['scripts/build.mjs'],{cwd,stdio:'inherit',env:{...env,KAKAO_JAVASCRIPT_KEY:testKey}});
  const read=path=>readFile(join(cwd,'dist',path),'utf8');
  assert.equal(await read('ads.txt'),'google.com, pub-4765606211957897, DIRECT, f08c47fec0942fa0\n');
  const adsenseTag='<meta name="google-adsense-account" content="ca-pub-4765606211957897">';
  const origin='https://mongmongai.com';
  const sitemap=await read('sitemap.xml');
  const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]);
  assert.ok(urls.length>300);
  assert.equal(new Set(urls).size,urls.length);
  assert.ok(urls.includes(origin+'/'));
  assert.ok(!urls.some(url=>/\/api\//.test(url)));
  const pages=new Map(await Promise.all(urls.map(async url=>{
    const parsed=new URL(url);
    assert.equal(parsed.origin,origin);
    assert.equal(parsed.search+parsed.hash,'');
    return [url,await read(decodeURIComponent(parsed.pathname).slice(1)+'index.html')];
  })));
  const titles=new Set();
  let dictionaryPages=0;
  for(const [url,html] of pages){
    assert.ok(html.includes(`rel="canonical" href="${url}"`));
    assert.equal(html.split('</head>')[0].split(adsenseTag).length-1,1,url);
    assert.doesNotMatch(html,/adsbygoogle\.js/);
    assert.match(html,/<meta name="description" content="[^"]+"/);
    assert.doesNotMatch(html,/<meta name="robots" content="noindex"/);
    const visible=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
    assert.equal([...visible.matchAll(/<h1\b/g)].length,1,url);
    const title=html.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(title);
    assert.ok(!titles.has(title),'Duplicate page title: '+title);
    titles.add(title);
    if (/\/(ko|en)\/dictionary\/[^/]+\/$/.test(url)){
      dictionaryPages++;
      const language=new URL(url).pathname.split('/')[1];
      assert.match(visible,/<section><h2>|class="dream-scenarios"/,url);
      assert.ok(visible.includes(`href="/${language}/#home"`),url);
      assert.match(visible,/https:\/\/www\.mdpi\.com\/2297-7007\/156\/8\/484/,url);
      const related=visible.match(/<section class="related-dreams">([\s\S]*?)<\/section>/)?.[1];
      assert.ok(related,url);
      for(const [,href] of related.matchAll(/href="([^"]+)"/g)){
        assert.ok(pages.has(new URL(href,origin).href),href);
      }
    }
    for(const match of html.matchAll(/<link rel="alternate" hreflang="(ko|en|x-default)" href="([^"]+)"/g)){
      const alternate=pages.get(match[2]);
      assert.ok(alternate,'Missing alternate: '+match[2]);
      if(match[1]!=='x-default'){
        assert.ok(alternate.includes(`<link rel="alternate" hreflang="${url.includes('/en/')?'en':'ko'}" href="${url==='https://mongmongai.com/'?origin+'/ko/':url}"`),
          'Missing reciprocal alternate for '+url);
      }
    }
  }
  assert.equal(dictionaryPages,370);
  const root=pages.get(origin+'/');
  assert.match(root,/<html lang="ko"/);
  assert.doesNotMatch(root,/location\.replace/);
  verifyNaver(root);
  assert.match(root,/"@type":"WebSite"/);
  assert.match(await read('404.html'),/name="robots" content="noindex"/);
  for(const language of ['ko','en']){
    for(const path of ['', 'contact/', 'terms/', 'privacy/']){
      assert.match(pages.get(`${origin}/${language}/${path}`),
        /href="mailto:support@mongmongai\.com">support@mongmongai\.com<\//);
    }
    const contact=pages.get(`${origin}/${language}/contact/`);
    assert.ok(contact);
    assert.ok(contact.includes(`<html lang="${language}">`));
    assert.match(pages.get(`${origin}/${language}/privacy/`), /https:\/\/policies\.google\.com\/technologies\/partner-sites/);
    assert.match(pages.get(`${origin}/${language}/privacy/`), /https:\/\/myadcenter\.google\.com\//);
    for(const [slug,entry] of Object.entries(dictionaryEdits)){
      const path=`/${language}/dictionary/${encodeURIComponent(slug)}/`;
      const article=pages.get(origin+path);
      assert.ok(article.includes('class="symbol-lead"'),path);
      assert.equal(article.match(/<h3>/g)?.length,entry[language].scenes.length,path);
      assert.ok(article.includes(`href="/${language}/#home"`),path);
      for(const related of entry.related){
        const link=`/${language}/dictionary/${encodeURIComponent(related)}/`;
        assert.ok(pages.has(origin+link) && article.includes(`href="${link}"`),path);
      }
    }
    for(const alternate of ['ko','en']){
      assert.ok(contact.includes(`hreflang="${alternate}" href="${origin}/${alternate}/contact/"`));
    }
  }
  assert.doesNotMatch(await read('_headers'),/X-Robots-Tag/i);
  assert.ok((await read('robots.txt')).includes('Sitemap: '+origin+'/sitemap.xml'));
  const art=await stat(join(cwd,'dist/app/mongmong-sleeping.webp'));
  assert.ok(art.size<200000);
  const png=await readFile(join(cwd,'dist/pwa/social-preview.png'));
  assert.equal(png.readUInt32BE(16),1200);
  assert.equal(png.readUInt32BE(20),630);
  for(const [language,heading] of [['ko','서비스'],['en','Service']]){
    const home=await read(language+'/index.html');
    const hub=pages.get(origin+'/'+language+'/dictionary/');
    const about=await read(language+'/about/index.html');
    assert.doesNotMatch(home,/service-mascot-art|mongmong-sleeping|class="service-cards"/);
    assert.equal(about.match(/class="panel service-card"/g)?.length,4);
    assert.equal(about.match(/mongmong-sleeping.webp/g)?.length,1);
    assert.equal(about.split(language==='ko'?'몽몽술사의 한마디':'A word from Mongmong').length,2);
    assert.equal(about.split(`href="/${language}/dictionary/"`).length,2);
    assert.match(about,/id="hall-guide"/);
    const navigation=home.match(/<nav class="navigation"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
    assert.deepEqual([...navigation.matchAll(/href="([^"]+)"/g)].map(match=>match[1]),
      ['#home',`/${language}/dictionary/`,'#hall','#dream-square','#info']);
    assert.match(navigation,/href="#home" aria-current="page"/);
    assert.doesNotMatch(home,/menu-toggle|navigation\.expanded/);
    assert.match(home,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
    assert.ok(home.includes(`href="/${language}/dictionary/"`));
    assert.match(hub,/<nav class="page-breadcrumbs"/);
    const prefix=origin+'/'+language+'/dictionary/';
    for(const url of urls.filter(url=>url.startsWith(prefix)&&url!==prefix)){
      assert.ok(hub.includes(`href="${new URL(url).pathname}"`),'Unlinked article: '+url);
    }
    const article=await read(language+'/dictionary/dog/index.html');
    assert.match(article,/"@type":"BreadcrumbList"/);
    assert.match(article,/class="related-dreams"/);
    assert.match(await read(language+'/dictionary/snake/index.html'),/class="dream-scenarios"/);
    const headline=language==='ko'?'꿈 이야기를 들려주세요':'Tell us about your dream';
    for(const page of [home,article]){
      assert.ok(page.includes('property="og:description" content="'+headline));
      assert.ok(page.includes('name="twitter:description" content="'+headline));
      assert.match(page,/name="twitter:card" content="summary_large_image"/);
      assert.match(page,/property="og:image" content="https:\/\/mongmongai\.com\/pwa\/social-preview\.png"/);
      assert.ok(page.includes('name="kakao-javascript-key" content="'+testKey+'"'));
    }
    assert.ok(home.includes(`id="footer-service">${heading}</h2>`));
    verifyNaver(home);
    assert.doesNotMatch(article,/naver-site-verification/);
    assert.match(home,/data-share-block="home"/);
    assert.match(article,/data-share-block="dictionary"/);
    assert.ok(article.includes('rel="canonical" href="https://mongmongai.com/'+language+'/dictionary/dog/"'));
  }
  execFileSync(process.execPath,['scripts/build.mjs'],{
    cwd,stdio:'inherit',env:{...env,CF_PAGES:'1',CF_PAGES_BRANCH:'preview-share-card'}
  });
  for (const path of ['index.html','ko/index.html','en/index.html']){
    const html=await read(path);
    assert.match(html,/<html[^>]+data-live-preview[ >]/);
    assert.match(html,/<meta name="robots" content="noindex"/);
    assert.doesNotMatch(html,/name="naver-site-verification"/);
    assert.doesNotMatch(html,/name="kakao-javascript-key"/);
  }
  await assert.rejects(read('ads.txt'),{code:'ENOENT'});
  assert.match(await read('_headers'),/X-Robots-Tag: noindex/);
  await assert.rejects(read('sitemap.xml'),{code:'ENOENT'});
  execFileSync(process.execPath,['scripts/build.mjs'],{
    cwd,stdio:'inherit',env:{...env,CF_PAGES:'1',CF_PAGES_BRANCH:'seo-review'}
  });
  assert.match(await read('en/contact/index.html'),/<meta name="robots" content="noindex"/);
  assert.match(await read('_headers'),/X-Robots-Tag: noindex/);
  assert.match(await read('robots.txt'),/Disallow: \//);
  assert.doesNotMatch(await read('en/index.html'),/google-adsense-account|optional-analytics/);
  assert.doesNotMatch(await read('ko/dictionary/dog/index.html'),/google-adsense-account|optional-analytics/);
  await assert.rejects(read('ads.txt'),{code:'ENOENT'});
  await assert.rejects(read('sitemap.xml'),{code:'ENOENT'});
  execFileSync(process.execPath,['scripts/build.mjs'],{
    cwd,stdio:'inherit',env:{...env,CF_PAGES:'1',CF_PAGES_BRANCH:'main'}
  });
  const productionRoot=await read('index.html');
  assert.match(productionRoot,/<meta name="kakao-javascript-key" content="[a-f0-9]{32}">/);
  assert.doesNotMatch(productionRoot,/data-live-preview/);
  assert.equal(await read('ads.txt'),'google.com, pub-4765606211957897, DIRECT, f08c47fec0942fa0\n');

  const settingsPath=join(cwd,'scripts/ad-settings.json');
  const switches=JSON.parse(await readFile(settingsPath,'utf8'));
  const all=Object.fromEntries(Object.keys(switches).map(key=>[key,true]));
  const events=JSON.parse(await readFile(join(cwd,'scripts/coupang-events.json'),'utf8'));
  for(const changes of [{coupang:false},{dynamic:false,left:false},{right:false},{rightTop:false},{rightBottom:false}]){
    const flags={...all,...changes,adsense:false};
    await writeFile(settingsPath,JSON.stringify(flags));
    execFileSync(process.execPath,['scripts/build.mjs'],{cwd,stdio:'inherit',env:{...env,COUPANG_ENABLED:'true',CF_PAGES:'1',CF_PAGES_BRANCH:'main',ADSENSE_DISPLAY_APPROVED:'true',ADSENSE_DISPLAY_SLOT:'0000000000'}});
    const home=await read('ko/index.html');
    for(const html of [home,await read('ko/dictionary/dog/index.html')]){
      assert.equal(html.includes('ads-partners.coupang.com/g.js'),flags.coupang && flags.dynamic);
      assert.doesNotMatch(html,/adsbygoogle[.]js|<aside class="display-ad/);
      if(!flags.coupang)assert.doesNotMatch(html,/partner-rail|partner-space|class="coupang"/);
    }
    for(const e of events.events){
      const shown=flags.coupang && events.enabled && !events.reserveForAdSense && e.enabled && flags[e.side] && flags[e.placement];
      assert.equal(home.includes(e.image),shown);
      assert.equal(home.includes(e.url),shown);
    }
  }
  await writeFile(settingsPath,JSON.stringify({...all,coupang:false}));
  // Build a fixture without opening a browser or requesting a real ad.
  execFileSync(process.execPath,['scripts/build.mjs'],{
    cwd,stdio:'inherit',env:{...env,CF_PAGES:'1',CF_PAGES_BRANCH:'main',
      ADSENSE_DISPLAY_APPROVED:'true',ADSENSE_DISPLAY_SLOT:'0000000000'}
  });
  for(const [url] of pages){
    const path=decodeURIComponent(new URL(url).pathname);
    const slug=path.split('/')[3];
    const expected=path.includes('/dictionary/') && Object.hasOwn(dictionaryEdits,slug);
    assert.equal((await read(path.slice(1)+'index.html')).includes('pagead/js/adsbygoogle.js'),expected,url);
  }

  execFileSync(process.execPath,['scripts/build.mjs'],{
    cwd,stdio:'inherit',env:{...env,CF_PAGES:'1',CF_PAGES_BRANCH:'preview-share-card',KAKAO_JAVASCRIPT_KEY:testKey}
  });
  for (const path of ['index.html','ko/index.html','en/index.html','ko/dictionary/dog/index.html']){
    const html=await read(path);
    assert.ok(html.includes('name="kakao-javascript-key" content="'+testKey+'"'));
  }

});
