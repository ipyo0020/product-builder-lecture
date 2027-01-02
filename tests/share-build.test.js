import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cp,mkdtemp,readFile,readdir,rm,stat,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {featured} from '../editorial/featured-ko.js';
import {dictionaryEdits} from '../app/locales/dictionary-edits.js';

test('generated public pages expose localized metadata, discoverable content and share controls', async t=>{
  const cwd=await mkdtemp(join(tmpdir(),'mongmong-social-build-'));
  t.after(()=>rm(cwd,{recursive:true,force:true}));
  const sources=['app','editorial','pwa','scripts','words','word-index.js','index.html','package.json',
    'dream-sky.webp','mongmongi-mascot.webp','ads.txt',
    'node_modules/astronomy-engine','node_modules/korean-lunar-calendar'];
  await Promise.all(sources.map(file=>cp(file,join(cwd,file),{recursive:true})));
  const testKey='0'.repeat(32);
  const verification='<meta name="naver-site-verification" content="0425330e3c5b379f4ce9b7815bf184bff7c3c645" />';
  function verifyNaver(html){
    assert.ok(html.split('</head>')[0].includes(verification));
    assert.equal(html.split('name="naver-site-verification"').length,2);
  }
  const env={...process.env,KAKAO_JAVASCRIPT_KEY:'',CF_PAGES:'',CF_PAGES_BRANCH:'',COUPANG_ENABLED:'true'};
  execFileSync(process.execPath,['scripts/build.mjs'],{cwd,stdio:'inherit',env:{...env,KAKAO_JAVASCRIPT_KEY:testKey}});
  const read=path=>readFile(join(cwd,'dist',path),'utf8');
  assert.equal(await read('ads.txt'),'google.com, pub-4765606211957897, DIRECT, f08c47fec0942fa0\n');
  const adsenseTag='<meta name="google-adsense-account" content="ca-pub-4765606211957897">';
  const origin='https://mongmongai.com';
  const sitemap=await read('sitemap.xml');
  const urls=[...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match=>match[1]);
  assert.ok(urls.length>50 && urls.length<300,'Sitemap should contain substantive entry points rather than all supplementary readings');
  assert.equal(new Set(urls).size,urls.length);
  assert.ok(urls.includes(origin+'/'));
  assert.ok(!urls.some(url=>/\/api\//.test(url)));
  // Keep the old full-catalog quality/link checks for every published page,
  // including supplementary noindex content. Test inclusion in the sitemap separately.
  const publicFiles=(await readdir(join(cwd,'dist'),{recursive:true})).filter(path=>path==='index.html' || /^(ko|en)\/.*index\.html$/.test(path));
  const pages=new Map(await Promise.all(publicFiles.map(async file=>{
    const parsed=new URL('/'+file.replace(/index\.html$/,''),origin);
    assert.equal(parsed.origin,origin);
    assert.equal(parsed.search+parsed.hash,'');
    return [parsed.href,await read(file)];
  })));
  assert.ok(urls.every(url=>pages.has(url)));
  assert.ok(pages.size>300);
  assert.ok(urls.includes(origin+'/ko/guide/') && urls.includes(origin+'/en/guide/'));
  for(const language of ['ko','en']){
    assert.ok(urls.includes(origin+'/'+language+'/saju/'));
    assert.ok(urls.includes(origin+'/'+language+'/saju/compatibility/'));
    for(const path of ['saju/','saju/result/','saju/compatibility/','saju/compatibility/result/']){
      const html=pages.get(origin+'/'+language+'/'+path);
      assert.ok(html,path);
      assert.equal(urls.includes(origin+'/'+language+'/'+path),!path.endsWith('result/'));
      assert.doesNotMatch(html,/optional-analytics|adsbygoogle|analytics\.js/);
      assert.match(html,path.includes('compatibility')?/compatibility-ui\.js/:/saju-ui\.js/);
      assert.doesNotMatch(html,/class="reading-nav"|class="saju-footer"/);
      assert.ok(html.includes('href="/'+language+'/saju/" aria-current="page"'));
      const primary=html.match(/class="navigation-primary">([\s\S]*?)<\/div>/)?.[1]??'';
      assert.deepEqual([...primary.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['/'+language+'/#start','/'+language+'/#home','/'+language+'/saju/','/'+language+'/#dream-square','/'+language+'/#records']);
    }
  }
  const supplementary=origin+'/ko/dictionary/'+encodeURIComponent('편의점-영수증')+'/';
  assert.ok(pages.has(supplementary) && !urls.includes(supplementary));
  assert.ok(urls.includes(origin+'/ko/dictionary/snake/'));
  const titles=new Set();
  let dictionaryPages=0;
  for(const [url,html] of pages){
    assert.ok(html.includes(`rel="canonical" href="${url}"`));
    assert.equal(html.split('</head>')[0].split(adsenseTag).length-1,1,url);
    assert.doesNotMatch(html,/adsbygoogle\.js/);
    assert.match(html,/<meta name="description" content="[^"]+"/);
    assert.equal(/<meta name="robots" content="noindex"/.test(html),!urls.includes(url),url);
    if(!urls.includes(url))assert.ok(url.startsWith(origin+'/ko/dictionary/') || /\/(ko|en)\/saju\/(compatibility\/)?result\/$/.test(url),url);
    const visible=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g,'');
    assert.equal([...visible.matchAll(/<h1\b/g)].length,1,url);
    const title=html.match(/<title>([^<]+)<\/title>/)?.[1];
    assert.ok(title);
    assert.ok(!titles.has(title),'Duplicate page title: '+title);
    titles.add(title);
    if (/\/(ko|en)\/dictionary\/[^/]+\/$/.test(url)){
      dictionaryPages++;
      const slug=decodeURIComponent(new URL(url).pathname.split('/')[3]);
      const reviewed=url.includes('/ko/') && Object.hasOwn(featured,slug);
      assert.doesNotMatch(html,/ads-partners[.]coupang[.]com|adsbygoogle[.]js/,url);
      assert.match(html,/운영자 검토 전|Awaiting site operator review/,url);
      assert.ok(html.includes('/'+new URL(url).pathname.split('/')[1]+'/contact/'),url);
      if(reviewed){
        const entry=featured[slug];
        for(const text of [entry.lead,entry.feeling,entry.mind,...entry.scenes.flat()])assert.ok(visible.includes(text),url);
        for(const target of entry.related)assert.ok(visible.includes('/ko/dictionary/'+encodeURIComponent(target)+'/'),url);
      }
      const language=new URL(url).pathname.split('/')[1];
      assert.match(visible,/<section><h2>|class="dream-scenarios"/,url);
      assert.ok(visible.includes(`href="/${language}/#home"`),url);
      const scenarios=visible.match(/<section class="dream-scenarios">([\s\S]*?)<\/section>/)?.[1];
      assert.ok(scenarios,url);
      const readings=[...scenarios.matchAll(/<div><h3>([^<]+)<\/h3><p>([^<]+)<\/p><\/div>/g)];
      assert.ok(readings.length>=4 && readings.length<=6,url);
      for(const [,heading,body] of readings){
        const sentences=body.match(/[.!?](?:\s|$)/g)?.length??0;
        assert.ok(sentences>=2 && sentences<=3,url+' '+heading);
      }
      assert.ok(!visible.includes('2297-7007/156/8/484'));
      if(language==='ko')assert.ok(visible.includes('href="/ko/lab/"'));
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
  assert.equal(dictionaryPages,371);
  assert.match(pages.get(origin+'/en/'),/Recommended dream readings/);
  assert.match(pages.get(origin+'/en/'),/Three details to record about a dream/);
  assert.match(pages.get(origin+'/ko/'),/꿈을 기억하는 세 가지 단서/);
  const lab=pages.get(origin+'/ko/lab/');
  assert.ok(lab && pages.get(origin+'/ko/').includes('추천 꿈 해몽'));
  const posts=urls.filter(u=>u.includes('/ko/lab/')&&!u.endsWith('/lab/'));
  assert.equal(posts.length,6);
  for(const url of posts){
    const page=pages.get(url);
    assert.ok(lab.includes(new URL(url).pathname));
    assert.match(page,/검토 전/);
    assert.match(page,/<time datetime=/);
    assert.match(page,/참고 자료/);
    assert.doesNotMatch(page,/ads-partners|adsbygoogle/);
  }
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
      if(language!=='ko' || !Object.hasOwn(featured,slug)){
        for(const [heading] of entry[language].scenes)assert.ok(article.includes(heading),path);
      }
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
    assert.equal(Object.keys(featured).length,20);
    for(const slug of Object.keys(featured))assert.ok(pages.has(origin+'/ko/dictionary/'+encodeURIComponent(slug)+'/'));
    assert.ok(home.includes('id="readings-title"'));
    const about=await read(language+'/about/index.html');
    assert.doesNotMatch(home,/service-mascot-art|mongmong-sleeping|class="service-cards"/);
    assert.equal(about.match(/class="panel service-card"/g)?.length,4);
    assert.equal(about.match(/mongmong-sleeping.webp/g)?.length,1);
    assert.equal(about.split(language==='ko'?'몽몽이의 한마디':'A word from Mongmong').length,2);
    assert.equal(about.split(`href="/${language}/dictionary/"`).length,2);
    assert.match(about,/id="hall-guide"/);
    const navigation=home.match(/<nav class="navigation"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? '';
    assert.deepEqual([...navigation.matchAll(/href="([^"]+)"/g)].map(match=>match[1]),
      language==='ko'
        ? ['#start','#home','/ko/saju/','#dream-square','#records','/ko/dictionary/','#hall','#info']
        : ['#start','#home','/en/saju/','#dream-square','#records','/en/dictionary/','#hall','#info']);
    assert.match(navigation,/href="#start" aria-current="page"/);
    assert.match(home,/class="primary mm-hero-action" href="#home"/);
    assert.match(home,/class="mm-records"/);
    assert.doesNotMatch(home,/menu-toggle|navigation\.expanded/);
    assert.match(home,/grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/);
    assert.match(home,/class="site-footer" id="site-footer" hidden/);
    assert.ok(home.includes(`href="/${language}/dictionary/"`));
    assert.match(hub,/<nav class="page-breadcrumbs"/);
    const prefix=origin+'/'+language+'/dictionary/';
    for(const url of [...pages.keys()].filter(url=>url.startsWith(prefix)&&url!==prefix)){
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
  const reviewFile=join(cwd,'editorial/ad-reviewed.json');
  const reviewFixture=['/ko/dictionary/dog/','/en/dictionary/snake/'];
  await writeFile(reviewFile,JSON.stringify(reviewFixture));
  for(const changes of [{coupang:false},{dynamic:false,left:false},{right:false},{rightTop:false},{rightBottom:false}]){
    const flags={...all,...changes,adsense:false};
    await writeFile(settingsPath,JSON.stringify(flags));
    execFileSync(process.execPath,['scripts/build.mjs'],{cwd,stdio:'inherit',env:{...env,COUPANG_ENABLED:'true',CF_PAGES:'1',CF_PAGES_BRANCH:'main',ADSENSE_DISPLAY_APPROVED:'true',ADSENSE_DISPLAY_SLOT:'0000000000'}});
    const home=await read('ko/index.html');
    assert.doesNotMatch(home,/partner-rail|partner-space|class="coupang"|ads-partners|adsbygoogle[.]js/);
    for(const e of events.events){
      assert.ok(!home.includes(e.image) && !home.includes(e.url));
    }
    const dog=await read('ko/dictionary/dog/index.html');
    assert.equal(dog.includes('ads-partners.coupang.com/g.js'),flags.coupang && flags.dynamic);
    assert.doesNotMatch(await read('ko/dictionary/snake/index.html'),/ads-partners[.]coupang[.]com/);
    assert.doesNotMatch(dog,/adsbygoogle[.]js|<aside class="display-ad/);
    for(const section of ['ads','privacy']){
      assert.equal((await read('ko/'+section+'/index.html')).includes('쿠팡 파트너스'),flags.coupang && flags.dynamic);
    }
  }
  await writeFile(settingsPath,JSON.stringify({...all,coupang:false}));
  execFileSync(process.execPath,['scripts/build.mjs'],{
    cwd,stdio:'inherit',env:{...env,CF_PAGES:'1',CF_PAGES_BRANCH:'main',
      ADSENSE_DISPLAY_APPROVED:'true',ADSENSE_CMP_READY:'false',ADSENSE_DISPLAY_SLOT:'0000000000'}
  });
  assert.doesNotMatch(await read('ko/dictionary/dog/index.html'),/adsbygoogle[.]js/);
  // Build a fixture without opening a browser or requesting a real ad.
  execFileSync(process.execPath,['scripts/build.mjs'],{
    cwd,stdio:'inherit',env:{...env,CF_PAGES:'1',CF_PAGES_BRANCH:'main',
      ADSENSE_DISPLAY_APPROVED:'true',ADSENSE_CMP_READY:'true',ADSENSE_DISPLAY_SLOT:'0000000000'}
  });
  for(const [url] of pages){
    const path=decodeURIComponent(new URL(url).pathname);
    const expected=reviewFixture.includes(path);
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

