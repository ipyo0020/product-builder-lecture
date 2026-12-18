import {lotteryChoice} from '../app/lottery-choice.js';
import {createHash} from 'node:crypto';
import {cp,mkdir,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {siteOrigin as origin,socialCaption,socialPreviewAlt,supportEmail} from '../app/site.js';
import ko from '../app/locales/ko.js';
import en from '../app/locales/en.js';
import {articles} from '../app/locales/symbol-pages.js';
import {faq,interpretations,references} from '../app/locales/editorial.js';
import {symbolGuides} from '../app/locales/symbol-guides.js';
import {dictionaryEdits} from '../app/locales/dictionary-edits.js';
import {dictionaryCulture} from '../editorial/dictionary-culture.js';
import {policies} from '../app/locales/policies.js';
import {symbols,englishSymbols,categoryNames} from '../app/locales/symbol-data.js';
import legacyKo from '../app/locales/legacy-ko.js';
import legacyEn from '../app/locales/legacy-en.js';
import {homeHero} from '../app/home.js';
import {serviceIntroduction} from '../app/service-introduction.js';
import {symbolSlug} from '../app/dictionary-links.js';
import {siteFooter} from '../app/footer.js';
import {shareControls} from '../app/share.js';
import {homeStats} from '../app/service-stats.js';
const languages={ko,en};
const dictionaries={ko:symbols,en:englishSymbols};
const localLivePreview=process.argv.includes('--live-preview');
const localPreview=localLivePreview || process.argv.includes('--preview');
const pagesCardPreview=process.env.CF_PAGES==='1' && process.env.CF_PAGES_BRANCH==='preview-share-card';
const livePreview=localLivePreview || pagesCardPreview;
const preview=localPreview || pagesCardPreview;
// Pages publishes all Git builds through dist. Keep its SEO mode independent of UI preview flags.
const noindex=preview || (process.env.CF_PAGES==='1' && process.env.CF_PAGES_BRANCH!=='main');
const output=localPreview ? 'dist-preview' : 'dist';
const template=await readFile('index.html','utf8');
const version=content=>createHash('sha256').update(content).digest('hex').slice(0,12);
// Both jobs in a release must produce the same ID, including rebuilds of the same SHA.
const release=version(process.env.GITHUB_RUN_ID
  ? [process.env.GITHUB_SHA,process.env.GITHUB_RUN_ID,process.env.GITHUB_RUN_ATTEMPT].join(':')
  : String(Date.now()));
const versionAssets=html=>html.replace(/(["'])(\/(?:app\/[\w./-]+\.(?:js|css)|words\/index\.js|word-index\.js))\1/g,
  (_,quote,path)=>quote+path+'?v='+release+quote);
const analyticsTemplate=/<template id="optional-analytics">[\s\S]*?<\/template>/;
const optionalAnalytics=noindex?'':template.match(analyticsTemplate)?.[0]??'';
const adsText=noindex?'':await readFile('ads.txt','utf8');
const publisher=adsText.match(/^google\.com,\s*(pub-\d{16}),\s*DIRECT,\s*f08c47fec0942fa0\s*$/im)?.[1];
if (!noindex && !publisher) throw new Error('Missing Google AdSense publisher in ads.txt');
const adsenseMeta=publisher ? `<meta name="google-adsense-account" content="ca-${publisher}">` : '';
const ads=JSON.parse(await readFile('scripts/ad-settings.json','utf8'));
const displaySlot=process.env.ADSENSE_DISPLAY_SLOT??'';
const displayApproved=ads.adsense && publisher && !preview && process.env.CF_PAGES==='1' && process.env.CF_PAGES_BRANCH==='main' &&
  process.env.ADSENSE_DISPLAY_APPROVED==='true' && /^\d{10}$/.test(displaySlot);
const displayAd=code=>displayApproved ? `<aside class="display-ad site-width" aria-label="${code==='ko'?'광고':'Advertisement'}">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${publisher}" crossorigin="anonymous"></script>
  <ins class="adsbygoogle" style="display:block" data-ad-client="ca-${publisher}" data-ad-slot="${displaySlot}" data-ad-format="auto" data-full-width-responsive="true"></ins>
  <script>(window.adsbygoogle=window.adsbygoogle||[]).push({});</script>
</aside>` : '';
// Production defaults to ON. Set COUPANG_ENABLED=false before building to disable.
// Keep one browsing context alive while the SPA replaces #content.
function mountCenterAd(source) {
  const root=document.querySelector('#content');
  const desktop=matchMedia('(min-width: 1024px) and (hover:hover) and (pointer:fine)');
  const ad=document.createElement('aside');
  ad.id='partner-center';
  ad.setAttribute('aria-label','쿠팡 파트너스 광고');
  ad.textContent='광고 · 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';
  const frame=document.createElement('iframe');
  frame.title='쿠팡 파트너스 추천 상품';
  frame.width='680';
  frame.height='140';
  ad.append(frame);
  const slot=document.createElement('div');
  slot.id='partner-space';
  let ready=false, started=false, timer;
  function fail(){
    clearTimeout(timer);
    ready=false;
    ad.remove();
    slot.remove();
  }
  function start(){
    started=true;
    frame.addEventListener('load',()=>{
      const doc=frame.contentDocument;
      if(!doc?.defaultView?.PartnersCoupang) return fail();
      const observer=new MutationObserver(check);
      function check(){
        const creative=doc.querySelector('iframe[src]:not([src=""]):not([src="about:blank"]),img[src]');
        if(!creative || (creative.tagName==='IMG' && !creative.naturalWidth))return;
        observer.disconnect();
        clearTimeout(timer);
        ready=true;
        layout();
      }
      observer.observe(doc.body,{childList:true,subtree:true,attributes:true});
      doc.addEventListener('load',check,true);
      doc.addEventListener('error',fail,true);
      check();
    },{once:true});
    frame.onerror=fail;
    frame.srcdoc=source;
    document.body.append(ad);
    timer=setTimeout(fail,12000);
  }
  function layout(){
    const anchor=root.querySelector('.home-content [data-service-stats="home"],.result-next [data-share-block="result"]');
    const eligible=desktop.matches && document.documentElement.lang==='ko' && !root.hidden &&
      anchor && anchor.parentElement.clientWidth>=680 && anchor.getClientRects().length;
    if(!eligible){
      slot.remove();
      ad.style.visibility='hidden';
      return;
    }
    if(!started) start();
    if(!ready)return;
    if(anchor.nextElementSibling!==slot)anchor.after(slot);
    slot.style.height=ad.offsetHeight+'px';
    const box=slot.getBoundingClientRect();
    ad.style.top=box.top+scrollY+'px';
    ad.style.left=box.left+scrollX+'px';
    ad.style.visibility='visible';
  }
  const changes=new MutationObserver(layout);
  changes.observe(root,{childList:true,attributes:true,attributeFilter:['hidden','class']});
  changes.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  const sizes=new ResizeObserver(layout);
  for(const el of [root,document.body,ad])sizes.observe(el);
  desktop.addEventListener('change',layout);
  window.addEventListener('resize',layout);
  layout();
}
const eventSettings=JSON.parse(await readFile('scripts/coupang-events.json','utf8'));
function eventRails(){
  if(!eventSettings.enabled || eventSettings.reserveForAdSense)return '';
  const cards=eventSettings.events.map(({enabled,side,title,url,image,endsAt,placement},i)=>{
    if(!enabled || !ads[side] || !ads[placement])return null;
    if(!/^https:\/\/link\.coupang\.com\/a\/[\w-]+$/.test(url) ||
       !/^https:\/\/img\d+a\.coupangcdn\.com\/image\/affiliate\/event\/promotion\/[\w./-]+$/.test(image) || (endsAt && !Number.isFinite(Date.parse(endsAt))))
      throw Error('Invalid Coupang event '+(i+1));
    return {side,html:`<a hidden href="${escape(url)}" target="_blank" rel="sponsored noopener noreferrer"${endsAt?' data-end="'+Date.parse(endsAt)+'"':''}><img alt="${escape(title)}" data-src="${escape(image)}"></a>`};
  }).filter(Boolean);
  if(!cards.length)return '';
  return `<style>
    .partner-rail,.partner-rail a[hidden]{display:none}
    @media (min-width:1440px) and (min-height:640px) and (hover:hover) and (pointer:fine){
      html:lang(ko) #content.home:not([hidden]) ~ .partner-rail:not([hidden]){
        display:flex;flex-direction:column;gap:12px;position:fixed;top:104px;width:var(--rail-size);
        max-height:calc(100dvh - 120px);overflow-y:auto;scrollbar-width:none;
        z-index:1;text-align:center;word-break:keep-all
      }
      .partner-rail::-webkit-scrollbar{display:none}
      .partner-rail[data-side=left]{left:var(--rail-inset)}
      .partner-rail[data-side=right]{right:var(--rail-inset)}
      .partner-rail small{font:13px/1.55 system-ui,sans-serif;color:#e5dcfa}
      .partner-rail a,.partner-rail small{flex:none}
      .partner-rail img{display:block;width:100%;height:auto}
    }
  </style>${['left','right'].map(side=>{
    const content=cards.filter(c=>c.side===side).map(c=>c.html).join('');
    return content?`<aside hidden class="partner-rail" data-side="${side}" aria-label="쿠팡 이벤트 광고">
      <small>광고 · 쿠팡 파트너스 활동으로 일정액의 수수료를 제공받습니다.</small>${content}</aside>`:'';
  }).join('')}
  <script>(${watchRails})()</script>`;
}

function watchRails(){
  const rails=[...document.querySelectorAll('.partner-rail')];
  const root=document.querySelector('#content');
  const desktop=matchMedia('(min-width:1440px) and (min-height:640px) and (hover:hover) and (pointer:fine)');
  function update(){
    const width=document.documentElement.clientWidth;
    const bounds=[...root.querySelectorAll(':scope > .site-width')].map(el=>el.getBoundingClientRect());
    const gap=Math.floor(Math.min(...bounds.flatMap(b=>[b.left,width-b.right])));
    const available=Math.min(240,gap-22);
    const blocked=document.querySelector('[data-adsense-side-rail],.google-side-rail,[data-anchor-status="displayed"][data-anchor-shown],ins.adsbygoogle[data-ad-format="vertical"]') ||
      [...document.querySelectorAll('ins.adsbygoogle,iframe[id^="aswift_"],iframe[id^="google_ads_iframe"]')].some(el=>{
        const r=el.getBoundingClientRect();
        return r.width && r.height && (r.left<gap || r.right>width-gap);
      });
    const off=!desktop.matches || root.hidden || document.documentElement.lang!=='ko' ||
      !bounds.length || available<160 || !!blocked ||
      navigator.maxTouchPoints>1 && /Android|iPhone|iPad|Macintosh|Mobile/i.test(navigator.userAgent);
    for(const rail of rails){
      for(const a of rail.querySelectorAll('a')){
        if(a.dataset.end && Number(a.dataset.end)<=Date.now()){a.remove();continue}
        const img=a.firstElementChild;
        if(off || img.hasAttribute('src'))continue;
        img.onload=()=>{a.hidden=false;schedule()};
        img.onerror=()=>{a.remove();schedule()};
        img.src=img.dataset.src;
      }
    }
    // Measure decoded originals before display. Use one width and top for both sides.
    const loaded=rails.map(rail=>[...rail.querySelectorAll('a:not([hidden]) img')]);
    const maxRatio=Math.max(...loaded.map(images=>images.reduce((h,img)=>h+img.naturalHeight/img.naturalWidth,0)));
    const fit=maxRatio ? Math.floor((innerHeight-208)/maxRatio) : available;
    const size=Math.min(available,Math.max(160,fit),Math.max(160,Math.min(...loaded.flat().map(img=>img.naturalWidth))));
    rails.forEach((rail,i)=>{
      rail.hidden=off || !loaded[i].length;
      if(rail.hidden)return;
      const inset=Math.max(6,gap-size-16);
      if(rail.style.getPropertyValue('--rail-size')!==size+'px')rail.style.setProperty('--rail-size',size+'px');
      if(rail.style.getPropertyValue('--rail-inset')!==inset+'px')rail.style.setProperty('--rail-inset',inset+'px');
    });
  }
  let pending=false;
  function schedule(){
    if(pending)return;
    pending=true;
    requestAnimationFrame(()=>{pending=false;update()});
  }
  desktop.addEventListener('change',schedule);
  new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['style','class','data-anchor-status','data-adsense-side-rail']});
  new ResizeObserver(schedule).observe(root);
  window.addEventListener('resize',schedule);
  document.addEventListener('visibilitychange',schedule);
  if(document.querySelector('.partner-rail [data-end]'))setInterval(schedule,60000);
  update();
}

function centerBanner(){
  const source=`<!doctype html><html lang="ko"><meta charset="utf-8"><style>body{margin:0;overflow:hidden}iframe{border:0;display:block}</style><body>
<script src="https://ads-partners.coupang.com/g.js"></script>
<script>
new PartnersCoupang.G({"id":1066438,"template":"carousel","trackingCode":"AF5569012","width":"680","height":"140","tsource":""});
</script>
</body></html>`;
  return `<style>
    #partner-center{position:absolute;visibility:hidden;top:0;left:0;width:680px;text-align:center;color:#e2d7f8;font:14px/1.6 system-ui,sans-serif}
    #partner-center iframe{display:block;width:680px;height:140px;border:0;margin:9px auto 0}
    #partner-space{width:680px;margin:24px auto}
    .result-next #partner-space{margin:10px auto}
    @media(min-width:1024px) and (hover:hover) and (pointer:fine){.coupang{display:none}}
    @media(max-width:1023px),(hover:none),(pointer:coarse){#partner-center,#partner-space{display:none}}
  </style><script>(${mountCenterAd})(${JSON.stringify(source).replaceAll('<','\\u003c')})</script>`;
}

function coupangBanner(code,home=false) {
  if (!ads.coupang || code !== 'ko' || noindex || /^(false|0|off)$/i.test(process.env.COUPANG_ENABLED ?? '')) return '';
  const rails=home?eventRails():'';
  if(!ads.dynamic)return rails;
  // Keep the provider's parser-inserted scripts together across home re-renders.
  const frame = `<!doctype html><html lang="ko"><meta charset="utf-8">
    <style>body{margin:0;overflow:hidden}iframe{display:block;max-width:100%;border:0}</style>
    <body><script src="https://ads-partners.coupang.com/g.js"></script>
    <script>
      if (window.PartnersCoupang) new PartnersCoupang.G({
        id:1065708, template:"carousel", trackingCode:"AF5569012",
        width:String(document.documentElement.clientWidth), height:"140", tsource:""
      });
    </script></body></html>`;
  return `${home?centerBanner()+rails:""}<style>
    html:not(:lang(ko)) .coupang, #content:not(.home) ~ .coupang, #content[hidden] ~ .coupang { display:none }
    .coupang { width:min(680px,calc(100% - 24px)); margin:32px auto; text-align:center; color:#ddd5f6; font:14px/1.65 system-ui,sans-serif; word-break:keep-all; overflow-wrap:anywhere }
    .coupang iframe { display:block; width:100%; height:140px; margin:0 auto 12px; border:0; border-radius:12px; background:#211c36 }
    @media(max-width:703px){ .coupang iframe { max-width:320px } }
  </style>
  <aside class="coupang" aria-label="쿠팡 파트너스 광고">
    <iframe title="쿠팡 관심 상품 추천" height="140" data-srcdoc="${escape(frame)}"></iframe>
    이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.
  </aside>
  <script>
    document.addEventListener('DOMContentLoaded', () => {
      const frame = document.querySelector('.coupang iframe[data-srcdoc]');
      if (!frame || document.documentElement.lang !== 'ko') return;
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting || !frame.dataset.srcdoc) return;
        observer.disconnect();
        frame.srcdoc = frame.dataset.srcdoc;
        delete frame.dataset.srcdoc;
      }, {rootMargin:'300px'});
      observer.observe(frame);
    });
  </script>`;
}

const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
// Kakao's JavaScript key is public client configuration scoped to the registered origin.
// The Kakao JavaScript key is public. Use the registered app on the official build.
const productionKakaoDefault=!preview && (!process.env.CF_PAGES_BRANCH || process.env.CF_PAGES_BRANCH==='main');
const kakaoKey=process.env.KAKAO_JAVASCRIPT_KEY?.trim() ||
  (productionKakaoDefault?'fb9f5ece7cd323ccd0b0e5bec392c816':'');
if(pagesCardPreview) console.log(`Preview Kakao JavaScript key configured: ${Boolean(kakaoKey)}`);
const kakaoMeta=kakaoKey?`<meta name="kakao-javascript-key" content="${escape(kakaoKey)}">`:'';
const officialUrl=path=>new URL(path,origin).href;
const favicon='<link rel="icon" type="image/png" sizes="192x192" href="/pwa/icon-192.png">';
const naverMeta=preview?'':'<meta name="naver-site-verification" content="0425330e3c5b379f4ce9b7815bf184bff7c3c645" />';
const structured=value=>`<script type="application/ld+json">${JSON.stringify(value).replaceAll('<','\\u003c')}</script>`;
const siteName=structured({
  '@context':'https://schema.org','@type':'WebSite',url:officialUrl('/'),
  name:'몽몽이 MONGMONG AI',alternateName:['몽몽이','MONGMONG AI'],inLanguage:['ko','en']
});
const breadcrumbData=items=>structured({
  '@context':'https://schema.org','@type':'BreadcrumbList',
  itemListElement:items.map(([name,path],index)=>({
    '@type':'ListItem',position:index+1,name,item:officialUrl(path)
  }))
});
const breadcrumbs=(items,label)=>`<nav class="page-breadcrumbs" aria-label="${escape(label)}"><ol>${
  items.map(([name,path],index)=>index===items.length-1?
    `<li aria-current="page">${escape(name)}</li>`:`<li><a href="${escape(path)}">${escape(name)}</a></li>`).join('')
}</ol></nav>`;
const entryMaps=Object.fromEntries(Object.entries(dictionaries).map(([code,items])=>
  [code,new Map(items.map(item=>[symbolSlug(item),item]))]));
const articleSlugs=Object.fromEntries(Object.entries(entryMaps).map(([code,entries])=>
  [code,new Set([...Object.keys(articles),...entries.keys()])]));
function articleName(slug,code){
  if(code==='ko' && slug==='snow') return '눈(눈송이)';
  if(code==='ko' && slug==='눈') return '눈(시야)';
  return articles[slug]?.[code==='ko'?0:1][0]??entryMaps[code].get(slug).name;
}
const alternate=path=>Object.keys(languages).map(code=>
  `<link rel="alternate" hreflang="${code}" href="${officialUrl('/'+code+'/'+path)}">`).join('\n');
const fontLinks=code=>`<link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin>
${code==='ko'?'<link rel="preconnect" href="https://hangeul.pstatic.net" crossorigin>':''}
<link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css" crossorigin>
<link rel="stylesheet" href="/app/typography.css">`;

const head=(code,path,title,description,{translated=true,root=false}={})=>{
  const url=officialUrl(root?'/':`/${code}/${path}`);
  const locale=code==='ko'?'ko_KR':'en_US';
  const otherLocale=code==='ko'?'en_US':'ko_KR';
  const imageAlt=socialPreviewAlt[code];
  const shareDescription=!path||path.startsWith('dictionary/')?socialCaption(code,' '):description;
  const previewImage=officialUrl('/pwa/social-preview.png');
  return `<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
${noindex?'<meta name="robots" content="noindex">':''}
${adsenseMeta}
${fontLinks(code)}
<link rel="canonical" href="${url}">
${favicon}
${translated?`${alternate(path)}
<link rel="alternate" hreflang="x-default" href="${officialUrl(path?'/en/'+path:'/')}">`:''}
<meta property="og:type" content="website">
<meta property="og:site_name" content="몽몽이 MONGMONG AI">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(shareDescription)}">
<meta property="og:image" content="${previewImage}">
<meta property="og:image:type" content="image/png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${escape(imageAlt)}">
<meta property="og:locale" content="${locale}">
${translated?`<meta property="og:locale:alternate" content="${otherLocale}">`:''}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escape(title)}">
<meta name="twitter:description" content="${escape(shareDescription)}">
<meta name="twitter:image" content="${previewImage}">
<meta name="twitter:image:alt" content="${escape(imageAlt)}">`;
};
// Read item-specific editorial copy only during the static build.
const expandedEntries=Object.fromEntries(await Promise.all(Object.keys(languages).map(async code=>{
  const copy=await readFile(new URL(`../editorial/dictionary-${code}.txt`,import.meta.url),'utf8');
  const entries=new Map();
  for(const line of copy.trim().split(/\r?\n/)){
    const [slug,intro,scene,reflection,...extra]=line.split('|').map(value=>value.trim());
    if (!articleSlugs[code].has(slug) || entries.has(slug) || dictionaryEdits[slug]?.[code] ||
        interpretations[slug]?.[code] || symbolGuides[slug]?.[code] || !intro || !scene || !reflection || extra.length){
      throw new Error(`Invalid dictionary editorial entry: ${code}/${slug}`);
    }
    entries.set(slug,{intro,scene,reflection});
  }
  for(const slug of articleSlugs[code]){
    if (!entries.has(slug) && !dictionaryEdits[slug]?.[code] && !interpretations[slug]?.[code] && !symbolGuides[slug]?.[code]){
      throw new Error(`Missing dictionary editorial entry: ${code}/${slug}`);
    }
  }
  return [code,entries];
})));
const urls=['/'];
const sourceLink=(key,code)=>`<a href="${references[key].url}">${escape(references[key][code])}</a>`;
await rm(output,{force:true,recursive:true});
await mkdir(output);
for(const relative of ['dream-sky.webp','mongmongi-mascot.webp','app','words','word-index.js']) await cp(relative,output+'/'+relative,{recursive:true});
// Include the entire module graph, including dynamic imports such as the card editor.
for (const file of await readdir(output+'/app',{recursive:true})) {
  if (!file.endsWith('.js')) continue;
  const path=output+'/app/'+file;
  const source=await readFile(path,'utf8');
  const stamped=source.replace(/(\bfrom\s*|\bimport\s*\(?\s*)(['"])(\.{1,2}\/[\w./-]+\.js)\2/g,
    (_,prefix,q,name)=>prefix+q+name+'?v='+release+q);
  if (source!==stamped) await writeFile(path,stamped);
}
await mkdir(output+'/pwa');
for(const asset of ['icon-192','icon-512','maskable-512','apple-touch-icon','social-preview']){
  await cp(`pwa/${asset}.png`,`${output}/pwa/${asset}.png`);
}
await writeFile(output+'/sw.js',(await readFile('pwa/sw.js','utf8')).replace('__BUILD_ID__',release));
await writeFile(output+'/version.json',JSON.stringify({release}));
for(const [code,locale] of Object.entries(languages)){
  await mkdir(`${output}/${code}/dictionary`,{recursive:true});
  const hubPath=`/${code}/dictionary/`;
  const articleLink=slug=>`<li><a href="${hubPath}${encodeURIComponent(slug)}/">${escape(articleName(slug,code))}</a></li>`;
  const links=Object.keys(articles).map(articleLink).join('');
  const labels=code==='ko'?legacyKo:legacyEn;
  const t=(korean,english)=>code==='ko'?korean:english;
  const other=code==='ko'?'en':'ko';
  const landingHead=head(code,'',locale.title,locale.description)+kakaoMeta+naverMeta;
  const landing=template.replace('<html lang="ko">',`<html lang="${code}"${livePreview ? ' data-live-preview' : preview ? ' data-preview' : ''}>`)
    .replace(/<meta name="description"[^>]*>\s*<title>[^<]*<\/title>/,()=>landingHead)
    .replace(analyticsTemplate,()=>optionalAnalytics)
    .replace('<head>',`<head><meta name="mongmong-release" content="${release}">`)
    .replace('/manifest-ko.webmanifest',`/manifest-${code}.webmanifest`)
    .replace('<!-- brand-label -->몽몽이 홈',escape(labels.text3))
    .replace('<!-- navigation-label -->주 메뉴',escape(labels.text4))
    .replaceAll('<span data-brand-name>몽몽이</span>',`<span data-brand-name>${escape(labels.text2)}</span>`)
    .replace('href="/en/" lang="en">English</a>',`href="/${other}/" lang="${other}">${escape(labels.text10)}</a>`)
    .replace(/<!-- static-navigation -->[\s\S]*?<!-- \/static-navigation -->/,
      `<div class="navigation-primary"><a href="#home" aria-current="page">${locale.homeMenu}</a><a href="${hubPath}">${locale.dictionary}</a><a href="#hall">${locale.hall}</a><a href="#dream-square">${t('꿈 광장','Dream Square')}</a></div><a data-route="info" href="#info"><span class="nav-info-icon" aria-hidden="true">ⓘ</span><span class="nav-info-label">${locale.menuMore}</span></a>`)
    .replace('<!-- startup-title -->꿈과 현실이 만나는 순간',t('꿈과 현실이 만나는 순간','Where dreams meet reality'))
    .replace('<!-- startup-status -->꿈의 세계를 준비하고 있어요…',t('꿈의 세계를 준비하고 있어요…','Getting your dream space ready…'))
    .replace(/<!-- static-home -->[\s\S]*?<!-- \/static-home -->/,
      `${homeHero(t,labels)}
      <div class="site-width home-content">
        <section class="panel composer static-composer" aria-labelledby="static-dream-title">
          <div class="composer-heading"><span class="section-icon" aria-hidden="true">✎</span><div><h2 id="static-dream-title">${escape(labels.text18)}</h2><p>${escape(labels.text19)}</p></div></div>
          ${localPreview && !livePreview ? lotteryChoice(code,key=>locale[key],escape,code==='ko'?'lotto645':'powerball') : ''}
          <p>${t('꿈 해몽에는 JavaScript가 필요해요. 아래에서 꿈 해몽 사전을 둘러볼 수 있어요.','Dream readings require JavaScript. You can still explore the dream dictionary below.')}</p>
        </section>
        ${homeStats(code)}
        <section class="popular" id="dictionary">
          <details><summary>${escape(locale.dictionary)}</summary><p><a href="${hubPath}">${t('꿈 해몽 사전 전체 보기','Browse the dream dictionary')}</a></p><ul>${links}</ul></details>
          <details><summary>${escape(locale.lottery)}</summary><p>${escape(locale.unavailable)}</p></details>
        </section>
      </div>`)
    .replace('<!-- square-title -->몽몽이의 꿈 광장',t('몽몽이의 꿈 광장','Mongmong Dream Square'))
    .replace('<footer class="site-footer"',()=>coupangBanner(code,true)+'<footer class="site-footer"')
    .replace('<!-- site-footer -->',()=>siteFooter(code));
  await writeFile(`${output}/${code}/index.html`,versionAssets(landing));
  if(code==='ko') await writeFile(`${output}/index.html`,
    versionAssets(landing.replace(landingHead,()=>head(code,'',locale.siteTitle,locale.siteDescription,{root:true})+kakaoMeta+naverMeta+siteName)));
  const manifest={
    id:'/', name:'몽몽이 MONGMONG AI', short_name:'몽몽이', lang:code,
    description:locale.description, start_url:`/${code}/`, scope:'/', display:'standalone',
    theme_color:'#090b14', background_color:'#090b14',
    related_applications:[{platform:'webapp',id:origin+'/',url:origin+'/manifest-'+code+'.webmanifest'}],
    icons:[
      {src:'/pwa/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},
      {src:'/pwa/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},
      {src:'/pwa/maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}
    ]
  };
  await writeFile(`${output}/manifest-${code}.webmanifest`,JSON.stringify(manifest,null,2));
  urls.push(`/${code}/`);
  for(const key of ['about','faq','contact','terms','privacy','ads']){
    const path=key+'/';
    const title=key==='faq'?t('자주 묻는 질문','Frequently asked questions'):locale[key];
    const policy=policies[code][key];
    const description=key==='faq'?t('꿈 사전, AI 해몽, 꿈 카드와 행운번호 이용 안내','How to use the dream dictionary, AI readings, dream cards and lucky numbers'):
      key==='privacy'?t('몽몽이의 정보 처리, 광고 관련 고지 및 개인정보 관리 방법','How Mongmong handles data, discloses advertising practices, and lets you manage your information'):
      key==='contact'?t('서비스 문의, 꿈 광장 게시물 신고 및 개인정보 관리 안내','Service inquiries, Dream Square reports, and privacy management'):
      key==='ads'?t('광고 승인 후 본문 흐름에 맞춰 일반 디스플레이 광고를 표시할 수 있어요. 해몽과 행운번호는 광고 시청이나 클릭 없이 무료로 제공해요.','After approval, the site may display standard ads within page content. Dream readings and lucky numbers are free and require no ad views or clicks.') :
      locale[key+'Body'];
    const faqLink=`<a href="/${code}/faq/">${t('자주 묻는 질문','Frequently asked questions')}</a>`;
    const introduction=key==='about'?serviceIntroduction(t):'';
    const introStyle=key==='about'?'<link rel="stylesheet" href="/app/service-introduction.css">':'';
    const hallGuide=key==='about' ? hallGuideSection(code) : '';
    const details=(key==='faq'?faq[code]:policy??[]).map(([heading,body])=>`<section><h2>${escape(heading)}</h2><p>${escape(body)}</p></section>`).join('');
    const support=policy?`<section><h2>${t('문의 및 삭제 요청','Support and deletion requests')}</h2>
<p>${t('서비스 문의, 개인정보 및 게시글 삭제 요청은 아래 이메일로 보내 주세요.','Use the email below for service inquiries and requests to delete personal data or posts.')}
<a href="mailto:${supportEmail}">${supportEmail}</a></p>
<p>${t('게시글은 링크 또는 작성 시각 등 요청 대상을 찾는 데 필요한 정보만 알려 주세요. 꿈 원문, 관리 코드 등 민감한 정보는 첨부하지 마세요.','For a post, provide only what we need to find it, such as its link or posting time. Keep original dream text, management codes and other sensitive information out of your message.')}</p></section>`:'';
    const links=key==='about'?`<p>${faqLink}</p>`:
      key==='faq'?`<p><a href="${hubPath}">${escape(locale.dictionary)}</a></p>`:
      key==='contact'?`<p><a href="/${code}/#dream-square">${t('꿈 광장 열기','Open Dream Square')}</a> · <a href="/${code}/#privacy-choices">${escape(locale.cookies)}</a> · <a href="/${code}/privacy/">${escape(locale.privacy)}</a></p>`:
      key==='terms'?`<p><a href="/${code}/privacy/">${escape(locale.privacy)}</a> · <a href="/${code}/contact/">${escape(locale.contact)}</a></p>`:
      key==='privacy'?`<ul><li><a href="https://policies.google.com/technologies/partner-sites">${t('Google이 파트너 사이트의 데이터를 사용하는 방법','How Google uses data from partner sites')}</a></li><li><a href="https://myadcenter.google.com/">${t('Google 내 광고 센터','Google My Ad Center')}</a></li><li><a href="/${code}/#privacy-choices">${escape(locale.cookies)}</a></li><li><a href="/${code}/contact/">${escape(locale.contact)}</a></li></ul>`:'';
    const advertising=key==='ads'?`<p>${t('선택적 방문 통계 설정은 광고 동의와 별개예요. 행운번호는 당첨 확률을 높이지 않아요.','Optional visit analytics preferences are separate from advertising consent. Lucky numbers do not improve the odds of winning.')}</p>`:'';
    const switchLanguage=`<p><a lang="${other}" hreflang="${other}" href="/${other}/${path}">${other==='ko'?'한국어':'English'}</a></p>`;
    await mkdir(`${output}/${code}/${path}`,{recursive:true});
    await writeFile(`${output}/${code}/${path}index.html`,
      `<!doctype html><html lang="${code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head(code,path,title,description)}<link rel="stylesheet" href="/app/article.css">${introStyle}</head><body><main><a href="/${code}/">MONGMONG AI</a><article><h1>${escape(title)}</h1>${policy?'':`<p>${escape(description)}</p>`}${introduction}${details}${support}${hallGuide}${links}${advertising}${switchLanguage}</article></main></body></html>`);
    urls.push(`/${code}/${path}`);
  }
  const entries=entryMaps[code];
  const categories=new Map();
  const hubTitle=t('꿈 해몽 사전 · 몽몽이','Dream Dictionary · MONGMONG AI');
  const hubDescription=t(
    '동물, 자연, 사람, 장소 등 꿈에 나온 상징을 주제별로 찾아보고, 꿈에서 느낀 감정과 상황을 돌아보세요.',
    'Explore dream symbols by topic, including animals, nature, people and places, and reflect on the feelings and situations in your dream.'
  );
  const hubTrail=[['MONGMONG AI',`/${code}/`],[locale.dictionary,hubPath]];
  const navLabel=t('현재 위치','Breadcrumb');
  const searchLink=t('단어로 꿈 해몽 사전 검색하기','Search the dream dictionary by word');
  for(const slug of articleSlugs[code]){
    const category=entries.get(slug)?.category??'';
    if(!categories.has(category)) categories.set(category,[]);
    categories.get(category).push(slug);
  }
  const categoryLabel=category=>category?(code==='ko'?category:categoryNames[category]??category):t('기타 상징','Other symbols');
  const groupedLinks=[...categories].map(([category,slugs])=>`<section class="dictionary-category"><h2>${escape(categoryLabel(category))}</h2><ul class="dictionary-links">${slugs.map(articleLink).join('')}</ul></section>`).join('\n');
  await writeFile(`${output}${hubPath}index.html`,`<!doctype html><html lang="${code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head(code,'dictionary/',hubTitle,hubDescription)}${breadcrumbData(hubTrail)}${optionalAnalytics}<link rel="stylesheet" href="/app/article.css"></head><body><main class="dictionary-hub">${breadcrumbs(hubTrail,navLabel)}<h1>${escape(locale.dictionary)}</h1><p>${escape(hubDescription)}</p><p><a class="article-cta" href="/${code}/#dictionary">${searchLink}</a></p><p><a lang="${other}" hreflang="${other}" href="/${other}/dictionary/">${other==='ko'?'한국어':'English'}</a></p><section><h2>${t('사전의 해석 기준','How to read the dictionary')}</h2><p>${t('출처를 확인한 전통 해몽은 한국 민속의 사례로 소개합니다. 심리적 관점과 상황별 질문은 꿈의 감정과 일상 경험을 비교하는 데 쓰세요. 꿈으로 미래나 건강 상태를 판단할 수 없어요.','Sourced traditional readings describe examples from Korean folklore. Use psychological perspectives and scenario questions to compare dream emotions with waking experiences. Dreams cannot establish future events or health conditions.')}</p><ul><li>${sourceLink('folklore',code)}</li><li>${sourceLink('research',code)}</li></ul><p><a href="/${code}/faq/">${t('자주 묻는 질문','Frequently asked questions')}</a></p></section>${groupedLinks}</main><script type="module">import {analytics} from "/app/analytics.js";analytics();</script></body></html>`);
  urls.push(hubPath);

  for(const slug of articleSlugs[code]){
    const path=`dictionary/${slug}/`;
    const item=entries.get(slug);
    const name=articleName(slug,code);
    const description=articles[slug]?.[code==='ko'?0:1][1]??item.description;
    const title=code==='ko'?`${name}${name.endsWith('꿈')?' 해몽':' 꿈 해몽'} | 몽몽이`:`${name} Dream Meaning | MONGMONG AI`;
    const category=item ? categoryLabel(item.category) : '';
    const translated=articleSlugs[other].has(slug);
    const edit=dictionaryEdits[slug];
    const fullEdit=edit?.[code];
    const newEntry=expandedEntries[code].get(slug);
    const edited=fullEdit??newEntry;
    const culture=fullEdit?.culture??dictionaryCulture[slug]?.[code];
    const cultureSource=fullEdit?.culture ? edit.cultureSource : dictionaryCulture[slug]?.source;
    const trail=[...hubTrail,[name,`/${code}/${path}`]];
    const localGuides=symbolGuides[slug]?.[code];
    const guide=localGuides?.length ? `<section class="dream-scenarios"><h2>${t('상황에 따라 살펴보기','Consider what happened in the dream')}</h2>${
      localGuides.map(([heading,paragraph])=>`<h3>${escape(heading)}</h3><p>${escape(paragraph)}</p>`).join('')
    }</section>` : '';
    const context=interpretations[slug];
    const perspectives=context?`<section><h2>${t('한국 민속에서의 해석','Interpretation in Korean folklore')}</h2><p>${escape(context[code][0])}</p><p>${sourceLink(context.source,code)}</p></section>
<section><h2>${t('심리적 관점','A psychological perspective')}</h2><p>${escape(context[code][1])}</p><p>${t('다음 글은 꿈과 깨어 있을 때의 경험을 다루는 일반 연구이며, 개별 상징의 뜻을 입증하지는 않아요.','This research discusses dreams and waking experience in general. It does not validate a meaning for this symbol.')} ${sourceLink('research',code)}</p></section>`:'';
    const categoryEntries=categories.get(item?.category??'')??[];
    const index=categoryEntries.indexOf(slug);
    const categoryRelated=categoryEntries.slice(index+1).concat(categoryEntries.slice(0,index));
    const related=(edit?.related ?? (slug==='과일' && !categoryRelated.length ? ['pig','family'] : categoryRelated))
      .filter(key=>articleSlugs[code].has(key)).slice(0,4);
    const relatedLinks=related.length?`<section class="related-dreams"><h2>${t('함께 보는 꿈 상징','Related dream symbols')}</h2><ul>${related.map(articleLink).join('')}</ul></section>`:'';
    const reading=code==='ko'?'무료 AI 맞춤 해몽':'Free personalized dream reading';
    const editedBody=edited ? `<p class="symbol-lead">${escape(edited.intro)}</p>
<section><h2>${t('장면과 감정으로 읽기','Scenes and feelings')}</h2>
${fullEdit ? fullEdit.scenes.map(([title,body])=>`<h3>${escape(title)}</h3><p>${escape(body)}</p>`).join('') :
  `<p>${escape(newEntry.scene)}</p>`}</section>
<section><h2>${t('심리적 관점에서 돌아보기','A psychological perspective')}</h2><p>${escape(edited.reflection)}</p></section>
${culture ? `<section><h2>${t('문화적 배경','Cultural context')}</h2><p>${escape(culture)}</p><p>${sourceLink(cultureSource,code)}</p></section>` : ''}
<section class="symbol-notes"><h2>${t('해석의 범위와 참고 자료','Limits and sources')}</h2>
<p>${t('아래 연구는 깨어 있을 때의 경험이 꿈에 반영될 수 있음을 다뤄요. 이 항목의 장면별 풀이는 자기 경험을 돌아보는 예시이며, 개인과 문화에 따라 다르게 느낄 수 있어요. 꿈만으로 미래나 건강 상태를 판단할 수 없어요.','The research below discusses how waking experiences may enter dreams. The scenarios here offer prompts for reflection. Their relevance varies by person and culture. A dream alone cannot establish future events or health conditions.')}</p>
<ul><li>${sourceLink('research',code)}</li>${culture ? '' : `<li>${sourceLink('folklore',code)} · ${t('한국 해몽의 일반적인 역사와 사례','General history and examples of Korean dream interpretation')}</li>`}</ul></section>` :
      `<p>${escape(description)}</p>${item&&item.description!==description?`<p>${escape(item.description)}</p>`:''}${perspectives}${guide}
${context ? '' : `<p>${t('장면을 최근 경험과 비교해 보세요. 다음 연구는 일반적인 꿈과 경험의 관계를 다루며, 개별 꿈으로 미래를 예측할 수 있다는 근거는 제공하지 않아요.','Compare the scene with recent experiences. The research below discusses dreams and waking life in general and does not establish that a dream predicts an event.')} ${sourceLink('research',code)}</p>`}`;
    const detailHead=head(code,path,title,description,{translated});
    const page=`<!doctype html><html lang="${code}"${preview?' data-preview':''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${detailHead}${breadcrumbData(trail)}${kakaoMeta}
<link rel="stylesheet" href="/app/article.css">
<link rel="stylesheet" href="/app/share.css">
${optionalAnalytics}</head>
<body><main>${breadcrumbs(trail,navLabel)}
<article class="symbol-article"><header><span aria-hidden="true">${escape(item?.mark??'☾')}</span>${category?`<p>${escape(category)}</p>`:''}<h1>${escape(title)}</h1></header>
${editedBody}<a class="article-cta" href="/${code}/#home">${reading}</a></article>
${coupangBanner(code)}
${relatedLinks}
${fullEdit ? displayAd(code) : ''}
${shareControls(code,{article:true})}
${translated?`<a lang="${other}" hreflang="${other}" href="/${other}/${path}">${other==='ko'?'한국어':'English'}</a>`:''}
</main>
<script type="module">
import {analytics} from '/app/analytics.js';
import {setupSharing} from '/app/share.js';
setupSharing();
analytics();
</script></body></html>`;
    await mkdir(`${output}/${code}/${path}`,{recursive:true});
    await writeFile(`${output}/${code}/${path}index.html`,page);
    urls.push(`/${code}/${path}`);
  }
}
function hallGuideSection(code){
  const ko=code==='ko';
  const sections=[
    ko?'행운번호와 명예의 전당':'Lucky numbers and the Hall of Fame',
    ko?'해몽에서 선택한 복권의 발급 번호를 해당 회차 공식 추첨 번호와 비교합니다. 복권별 판정 기준을 적용하고, 일치 등급별로 집계합니다.':'We compare the numbers issued for the lottery you chose against the official results for that draw, using that lottery’s match rules.',
    languages[code].hallPolicy,
    ko?'번호가 일치하면 통계에 자동으로 포함됩니다. 몽몽이는 복권을 판매하지 않습니다. 번호가 일치해도 복권을 구매하거나 당첨금을 수령했다는 뜻은 아닙니다.':'Matches count automatically. Mongmong does not sell tickets. A match does not establish a ticket purchase or prize claim.'
  ];
  const [title,...paragraphs]=sections;
  return `<section id="hall-guide"><h2>${escape(title)}</h2>${paragraphs.map(text=>`<p>${escape(text)}</p>`).join('')}</section>`;
}

for(const code of Object.keys(languages)){
  const ko=code==='ko';
  const title=ko?'페이지를 찾을 수 없어요':'This page could not be found';
  const text=ko?'주소를 확인하거나 몽몽이 홈과 꿈 해몽 사전으로 이동해 주세요.':'Check the address or return to the Mongmong homepage or dream dictionary.';
  const page=`<!doctype html><html lang="${code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title} · MONGMONG AI</title>${favicon}${fontLinks(code)}<link rel="stylesheet" href="/app/article.css"></head><body><main class="status-page"><article><h1>${title}</h1><p>${text}</p><ul><li><a href="/${code}/">MONGMONG AI</a></li><li><a href="/${code}/dictionary/">${escape(languages[code].dictionary)}</a></li></ul></article><p><a href="/ko/" lang="ko">한국어</a> · <a href="/en/" lang="en">English</a></p></main></body></html>`;
  await writeFile(`${output}/${code}/404.html`,page);
  if(ko) await writeFile(`${output}/404.html`,page);
}
if(!noindex) await writeFile(`${output}/sitemap.xml`,`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(url=>`<url><loc>${officialUrl(url)}</loc></url>`).join('')}</urlset>`);
await writeFile(`${output}/robots.txt`,noindex?'User-agent: *\nDisallow: /\n':`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile(`${output}/_headers`,`/sw.js
  Cache-Control: no-store
  Cloudflare-CDN-Cache-Control: no-store
/version.json
  Cache-Control: no-store
  Cloudflare-CDN-Cache-Control: no-store
/manifest-ko.webmanifest
  Cache-Control: no-cache
/manifest-en.webmanifest
  Cache-Control: no-cache
/
  Cache-Control: no-store
  Cloudflare-CDN-Cache-Control: no-store
/robots.txt
  Cache-Control: no-cache
/app/*
  Cache-Control: no-cache, must-revalidate
/words/*
  Cache-Control: no-cache
/word-index.js
  Cache-Control: no-cache
/ads.txt
  Cache-Control: no-cache
/sitemap.xml
  Cache-Control: no-cache
${noindex?'/*\n  X-Robots-Tag: noindex':''}
/ko/*
  Cache-Control: no-store
  Cloudflare-CDN-Cache-Control: no-store
/en/*
  Cache-Control: no-store
  Cloudflare-CDN-Cache-Control: no-store
`);
if(publisher) await writeFile(output+'/ads.txt',adsText);
await writeFile(`${output}/_routes.json`,JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
