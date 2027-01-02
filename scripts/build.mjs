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
import {reading as renderReading} from './readings.mjs';
import {policies} from '../app/locales/policies.js';
import {symbols,englishSymbols,categoryNames} from '../app/locales/symbol-data.js';
import legacyKo from '../app/locales/legacy-ko.js';
import legacyEn from '../app/locales/legacy-en.js';
import {featured} from '../editorial/featured-ko.js';
import {popularReadings} from '../app/home.js';
import {dashboardHome,dashboardNavigation} from '../app/dashboard.js';
import {serviceIntroduction} from '../app/service-introduction.js';
import {symbolSlug} from '../app/dictionary-links.js';
import {siteFooter} from '../app/footer.js';
import {shareControls} from '../app/share.js';
import {homeStats} from '../app/service-stats.js';
import {dreamGuide} from '../app/dream-guide.js';
import {sajuPage,sajuResultPage,sajuPageEn,sajuResultPageEn} from '../app/saju-page.js';
import {compatibilityPage} from '../app/compatibility-page.js';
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
// A pathname is added only after the operator has manually checked its article.
const reviewedForAds=new Set(JSON.parse(await readFile('editorial/ad-reviewed.json','utf8')));
const displaySlot=process.env.ADSENSE_DISPLAY_SLOT??'';
const displayApproved=ads.adsense && publisher && !preview && process.env.CF_PAGES==='1' && process.env.CF_PAGES_BRANCH==='main' &&
  process.env.ADSENSE_DISPLAY_APPROVED==='true' && process.env.ADSENSE_CMP_READY==='true' && /^\d{10}$/.test(displaySlot);
const displayAd=(code,path)=>displayApproved && reviewedForAds.has('/'+code+'/'+path) ? `<aside class="display-ad site-width" aria-label="${code==='ko'?'광고':'Advertisement'}">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-${publisher}" crossorigin="anonymous"></script>
  <ins class="adsbygoogle" style="display:block" data-ad-client="ca-${publisher}" data-ad-slot="${displaySlot}" data-ad-format="auto" data-full-width-responsive="true"></ins>
  <script>(window.adsbygoogle=window.adsbygoogle||[]).push({});</script>
</aside>` : '';
// Keep affiliate ads off until article review is complete.
const partnerEnabled = ads.coupang && ads.dynamic && !noindex &&
  Object.keys(featured).some(slug=>reviewedForAds.has('/ko/dictionary/'+slug+'/')) &&
  !/^(false|0|off)$/i.test(process.env.COUPANG_ENABLED ?? '');
function coupangBanner() {
  if (!partnerEnabled) return '';
  const frame = `<!doctype html><html lang="ko"><meta charset="utf-8">
    <style>body{margin:0;overflow:hidden}iframe{display:block;max-width:100%;border:0}</style>
    <body><script src="https://ads-partners.coupang.com/g.js"></script>
    <script>
      if (window.PartnersCoupang) new PartnersCoupang.G({
        id:1065708, template:"carousel", trackingCode:"AF5569012",
        width:String(document.documentElement.clientWidth), height:"140", tsource:""
      });
    </script></body></html>`;
  return `<style>

    .coupang { width:min(680px,calc(100% - 24px)); margin:32px auto; text-align:center; color:#ddd5f6; font:14px/1.65 system-ui,sans-serif; word-break:keep-all; overflow-wrap:anywhere }
    .coupang iframe { display:block; width:100%; height:140px; margin:0 auto 12px; border:0; border-radius:12px; background:#211c36 }
    @media(max-width:703px){ .coupang iframe { max-width:320px } }
  </style>
  <aside class="coupang" aria-label="쿠팡 파트너스 광고">
    <p>광고 · 이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.</p>
    <iframe title="쿠팡 관심 상품 추천" height="140" data-srcdoc="${escape(frame)}"></iframe>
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
// Supplementary generated readings remain usable, but are not promoted as search
// landing pages until individually developed or reviewed. This is independent of ad approval.
const editorialCore=(code,slug)=>code==='en' || articleSlugs.en.has(slug) || Object.hasOwn(articles,slug) ||
  Object.hasOwn(featured,slug) || Boolean(dictionaryEdits[slug]?.[code]) ||
  Boolean(interpretations[slug]?.[code]) || Boolean(symbolGuides[slug]?.[code]) ||
  reviewedForAds.has('/'+code+'/dictionary/'+slug+'/');
for(const path of reviewedForAds){
  const match=typeof path==='string' && path.match(/^\/(ko|en)\/dictionary\/([^/]+)\/$/);
  if(!match || !articleSlugs[match[1]].has(match[2]))throw Error('Unknown reviewed dictionary path: '+path);
}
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

const head=(code,path,title,description,{translated=true,root=false,draft=false}={})=>{
  const url=officialUrl(root?'/':`/${code}/${path}`);
  const locale=code==='ko'?'ko_KR':'en_US';
  const otherLocale=code==='ko'?'en_US':'ko_KR';
  const imageAlt=socialPreviewAlt[code];
  const shareDescription=!path||path.startsWith('dictionary/')?socialCaption(code,' '):description;
  const previewImage=officialUrl('/pwa/social-preview.png');
  return `<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
${noindex || draft?'<meta name="robots" content="noindex">':''}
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
const topicGroups=(await readFile('editorial/related-topics.txt','utf8')).trim().split(/\r?\n/).map(row=>row.split(' '));
for(const slug of topicGroups.flat()){
  if(!articleSlugs.ko.has(slug))throw Error('Unknown related topic '+slug);
}
const lab=JSON.parse(await readFile('editorial/lab.json','utf8'));
const labLink='<a class="lab-link" href="/ko/lab/">몽몽이 꿈 연구소 →</a>';
const categoryFor=(code,slug)=>entryMaps[code].get(slug)?.category ??
  ({sky:'자연·날씨',water:'자연·날씨',family:'사람·관계',money:'물건·기호',pig:'동물'}[slug]??'');
const urls=['/'];
const sourceLink=(key,code)=>`<a href="${references[key].url}">${escape(references[key][code])}</a>`;
await rm(output,{force:true,recursive:true});
await mkdir(output);
for(const relative of ['dream-sky.webp','mongmongi-mascot.webp','app','words','word-index.js']) await cp(relative,output+'/'+relative,{recursive:true});
// Copy pinned MIT-licensed ESM dependencies to our origin for local-only saju calculations.
await mkdir(output+'/app/saju-vendor',{recursive:true});
await cp('node_modules/astronomy-engine/esm/astronomy.js',output+'/app/saju-vendor/astronomy.js');
await cp('node_modules/korean-lunar-calendar/dist/korean-lunar-calendar.mjs',output+'/app/saju-vendor/korean-lunar-calendar.js');
await cp('node_modules/korean-lunar-calendar/LICENSE',output+'/app/saju-vendor/korean-lunar-calendar-LICENSE.txt');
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
      dashboardNavigation(code,{staticPage:true}))
    .replace('<!-- startup-title -->꿈과 현실이 만나는 순간',t('꿈과 현실이 만나는 순간','Where dreams meet reality'))
    .replace('<!-- startup-status -->꿈의 세계를 준비하고 있어요…',t('꿈의 세계를 준비하고 있어요…','Getting your dream space ready…'))
    .replace(/<!-- static-home -->[\s\S]*?<!-- \/static-home -->/,
      `${dashboardHome(code,{stats:homeStats(code),staticPage:true})}
      <div class="site-width home-content mm-editorial">
        ${popularReadings(code)}
        <noscript><p>${t('꿈 해몽에는 JavaScript가 필요해요. 아래에서 꿈 해몽 사전을 둘러볼 수 있어요.','Dream readings require JavaScript. You can still explore the dream dictionary below.')}</p></noscript>
        <section class="popular" id="dictionary">
          <details><summary>${escape(locale.dictionary)}</summary><p><a href="${hubPath}">${t('꿈 해몽 사전 전체 보기','Browse the dream dictionary')}</a></p><ul>${links}</ul></details>
          <details><summary>${escape(locale.lottery)}</summary><p>${t('공식 추첨 번호와 발급 번호의 비교 결과는 JavaScript를 켜면 확인할 수 있어요. 번호 일치 기록은 실제 복권 당첨을 증명하지 않아요.','Enable JavaScript to see official draw numbers and number matches. A recorded match does not prove a lottery prize.')}</p><a href="/${code}/about/">${t('번호 비교 방식 안내','How number matching works')}</a></details>
        </section>
      </div>`)
    .replace('<!-- square-title -->몽몽이의 꿈 광장',t('몽몽이의 꿈 광장','Mongmong Dream Square'))
    .replace('<!-- site-footer -->',()=>siteFooter(code));
  await writeFile(`${output}/${code}/index.html`,versionAssets(landing));
  if(code==='ko') await writeFile(`${output}/index.html`,
    versionAssets(landing.replace(landingHead,()=>head(code,'',locale.siteTitle,locale.siteDescription,{root:true})+kakaoMeta+naverMeta+siteName)));
  const manifest={
    id:'/', name:'몽몽이 MONGMONG AI', short_name:'몽몽이', lang:code,
    description:locale.description, start_url:`/${code}/`, scope:'/', display:'standalone',
    theme_color:'#faf9f7', background_color:'#faf9f7',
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
    const affiliateNotice=partnerEnabled ? t(
      '일부 한국어 꿈 사전의 관련 글 아래에 쿠팡 파트너스 광고를 한 개 표시할 수 있어요. 광고 영역에 가까워지면 쿠팡의 외부 스크립트가 로드되며, 이때 IP 주소와 브라우저 정보가 쿠팡에 전달될 수 있어요. 광고를 통한 구매에 따라 몽몽이가 일정액의 수수료를 받을 수 있어요.',
      'Some Korean articles may show one Coupang Partners ad below related links. Near the ad, loading the external script may send your IP address and browser information to Coupang. We may receive a commission on purchases.') : '';
    const advertising=key==='ads'?`<p>${t('선택적 방문 통계 설정은 광고 동의와 별개예요. 행운번호는 당첨 확률을 높이지 않아요. 광고가 활성화되면 운영자 검토와 광고 게재 요건을 충족한 사전 원고에만 표시해요.','Optional visit analytics preferences are separate from advertising consent. Lucky numbers do not improve the odds of winning. When advertising is enabled, it is limited to operator-reviewed dictionary articles that meet advertising requirements.')}</p>`:''; 
    const switchLanguage=`<p><a lang="${other}" hreflang="${other}" href="/${other}/${path}">${other==='ko'?'한국어':'English'}</a></p>`;
    await mkdir(`${output}/${code}/${path}`,{recursive:true});
    await writeFile(`${output}/${code}/${path}index.html`,
      `<!doctype html><html lang="${code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head(code,path,title,description)}<link rel="stylesheet" href="/app/article.css">${introStyle}</head><body><main><a href="/${code}/">MONGMONG AI</a><article><h1>${escape(title)}</h1>${policy?'':`<p>${escape(description)}</p>`}${introduction}${details}${support}${hallGuide}${links}${advertising}${affiliateNotice && ['ads','privacy'].includes(key)?`<p>${affiliateNotice}</p>`:''}${switchLanguage}</article></main></body></html>`);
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
  const editorialLinks=`<small class="editorial-links"><a href="/${code}/about/">${t('서비스 및 편집 기준','About the service and editorial standards')}</a> · <a href="/${code}/contact/">${t('문의 및 정정 요청','Contact and corrections')}</a> · <a href="/${code}/privacy/">${t('개인정보 처리방침','Privacy policy')}</a> · <a href="/${code}/#privacy-choices">${t('개인정보 선택','Privacy choices')}</a></small>`;
  const searchLink=t('단어로 꿈 해몽 사전 검색하기','Search the dream dictionary by word');
  for(const slug of articleSlugs[code]){
    const category=categoryFor(code,slug);
    if(!categories.has(category)) categories.set(category,[]);
    categories.get(category).push(slug);
  }
  const categoryLabel=category=>category?(code==='ko'?category:categoryNames[category]??category):t('기타 상징','Other symbols');
  const groupedLinks=[...categories].map(([category,slugs])=>{
    const primary=slugs.filter(slug=>editorialCore(code,slug));
    const extra=slugs.filter(slug=>!editorialCore(code,slug));
    return `<section class="dictionary-category"><h2>${escape(categoryLabel(category))}</h2>
      ${primary.length?`<ul class="dictionary-links">${primary.map(articleLink).join('')}</ul>`:''}
      ${extra.length?`<details class="supplementary-dictionary"><summary>${t('추가 참고 상징','More reference symbols')} (${extra.length})</summary><p>${t('개별 검토와 보완을 진행 중인 참고 풀이입니다.','Additional reference readings awaiting individual review and further development.')}</p><ul class="dictionary-links">${extra.map(articleLink).join('')}</ul></details>`:''}</section>`;
  }).join('\n');
  const guide=dreamGuide(code);
  const guideLink=`<a class="lab-link" href="/${code}/guide/">${t('꿈 기록 워크시트','Dream journal worksheet')} →</a>`;
  const staticNav=`<nav class="reading-nav" aria-label="${t('몽몽이 주요 콘텐츠','Mongmong main content')}"><a href="/${code}/">${t('몽몽이 홈','Mongmong home')}</a><a href="${hubPath}">${escape(locale.dictionary)}</a><a href="/${code}/guide/">${t('꿈 기록 워크시트','Dream journal worksheet')}</a><a href="/${code}/about/">${t('서비스 소개','About')}</a></nav>`;
  const guidePath='guide/';
  const guideTrail=[['MONGMONG AI',`/${code}/`],[t('꿈 기록 워크시트','Dream journal worksheet'),`/${code}/guide/`]];
  await mkdir(`${output}/${code}/guide`,{recursive:true});
  await writeFile(`${output}/${code}/guide/index.html`,versionAssets(`<!doctype html><html lang="${code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head(code,guidePath,guide.title,guide.description)}${breadcrumbData(guideTrail)}<link rel="stylesheet" href="/app/article.css"></head><body><main>${staticNav}${breadcrumbs(guideTrail,navLabel)}${guide.html}<p><a lang="${other}" hreflang="${other}" href="/${other}/guide/">${other==='ko'?'한국어':'English'}</a></p>${editorialLinks}</main>${guide.script}</body></html>`));
  urls.push(`/${code}/guide/`);
  await writeFile(`${output}${hubPath}index.html`,`<!doctype html><html lang="${code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head(code,'dictionary/',hubTitle,hubDescription)}${breadcrumbData(hubTrail)}${optionalAnalytics}<link rel="stylesheet" href="/app/article.css"></head><body><main class="dictionary-hub">${staticNav}${breadcrumbs(hubTrail,navLabel)}<h1>${escape(locale.dictionary)}</h1><p>${escape(hubDescription)}</p><p><a class="article-cta" href="/${code}/#dictionary">${searchLink}</a></p><p><a lang="${other}" hreflang="${other}" href="/${other}/dictionary/">${other==='ko'?'한국어':'English'}</a></p><section><h2>${t('사전의 해석 기준','How to read the dictionary')}</h2><p>${t('출처를 확인한 전통 해몽은 한국 민속의 사례로 소개합니다. 심리적 관점과 상황별 질문은 꿈의 감정과 일상 경험을 비교하는 데 쓰세요. 꿈으로 미래나 건강 상태를 판단할 수 없어요.','Sourced traditional readings describe examples from Korean folklore. Use psychological perspectives and scenario questions to compare dream emotions with waking experiences. Dreams cannot establish future events or health conditions.')}</p><ul><li>${sourceLink('folklore',code)}</li><li>${sourceLink('research',code)}</li></ul><p><a href="/${code}/faq/">${t('자주 묻는 질문','Frequently asked questions')}</a></p></section>${guideLink}${code==='ko'?labLink:''}${groupedLinks}${editorialLinks}</main><script type="module">import {analytics} from "/app/analytics.js";analytics();</script></body></html>`);
  urls.push(hubPath);

  for(const slug of articleSlugs[code]){
    const path=`dictionary/${slug}/`;
    const item=entries.get(slug);
    const name=articleName(slug,code);
    const description=articles[slug]?.[code==='ko'?0:1][1]??item.description;
    const title=code==='ko'?`${name}${name.endsWith('꿈')?' 해몽':' 꿈 해몽'} | 몽몽이`:`${name} Dream Meaning | MONGMONG AI`;
    const category=categoryLabel(categoryFor(code,slug));
    const translated=articleSlugs[other].has(slug);
    const review=code==='ko' && Object.hasOwn(featured,slug) ? featured[slug] : null;
    const edit=dictionaryEdits[slug];
    const fullEdit=edit?.[code];
    const newEntry=expandedEntries[code].get(slug);

    const trail=[...hubTrail,[name,`/${code}/${path}`]];
    const categoryEntries=categories.get(categoryFor(code,slug))??[];
    const index=categoryEntries.indexOf(slug);
    const categoryRelated=categoryEntries.slice(index+1).concat(categoryEntries.slice(0,index));
    const thematic=[...new Set(topicGroups.filter(group=>group.includes(slug)).flat())]
      .filter(key=>key!==slug && articleSlugs[code].has(key));
    const related=review?.related ?? edit?.related ??
      (thematic.length>=2 ? thematic : [...new Set([...thematic,...categoryRelated,'family','집'])]).slice(0,4)
        .filter(key=>key!==slug && articleSlugs[code].has(key));
    const relatedLinks=related.length?`<section class="related-dreams"><h2>${t('함께 보는 꿈 상징','Related dream symbols')}</h2><ul>${related.map(articleLink).join('')}</ul></section>`:'';
    const reading=code==='ko'?'무료 AI 맞춤 해몽':'Free personalized dream reading';
    const editedBody=renderReading({code,slug,review,fullEdit,newEntry,escape,sourceLink});
    const approvedArticle=reviewedForAds.has('/'+code+'/'+path);
    const editorialNotice=t('AI를 활용해 작성한 꿈 해몽 참고 자료입니다. 개인의 꿈과 경험을 바탕으로 읽어 주세요.','This dream reference was prepared with AI assistance. Read the interpretations in the context of your own experiences.');
    const reviewNotice=approvedArticle?t('운영자 검토 완료','Reviewed by the site operator'):t('운영자 검토 전','Awaiting site operator review');
    const indexable=editorialCore(code,slug);
    const detailHead=head(code,path,title,description,{translated,draft:!indexable});
    const page=`<!doctype html><html lang="${code}"${preview?' data-preview':''}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${detailHead}${breadcrumbData(trail)}${kakaoMeta}
<link rel="stylesheet" href="/app/article.css">
<link rel="stylesheet" href="/app/share.css">
${optionalAnalytics}</head>
<body><main>${staticNav}${breadcrumbs(trail,navLabel)}
<article class="symbol-article"><header><span aria-hidden="true">${escape(item?.mark??'☾')}</span>${category?`<p>${escape(category)}</p>`:''}<h1>${escape(title)}</h1></header>
${editedBody}<p class="editorial-note"><small>${editorialNotice} · ${reviewNotice}</small></p><a class="article-cta" href="/${code}/#home">${reading}</a></article>
${relatedLinks}
${guideLink}
${code==='ko'?labLink:''}
${code==='ko' && review && approvedArticle && !displayApproved ? coupangBanner() : ''}
${displayAd(code,path)}
${shareControls(code,{article:true})}
${translated?`<a lang="${other}" hreflang="${other}" href="/${other}/${path}">${other==='ko'?'한국어':'English'}</a>`:''}
${editorialLinks}
</main>
<script type="module">
import {analytics} from '/app/analytics.js';
import {setupSharing} from '/app/share.js';
setupSharing();
analytics();
</script></body></html>`;
    await mkdir(`${output}/${code}/${path}`,{recursive:true});
    await writeFile(`${output}/${code}/${path}index.html`,page);
    if(indexable) urls.push(`/${code}/${path}`);
  }
  console.log(`${code}: ${[...articleSlugs[code]].filter(slug=>editorialCore(code,slug)).length} primary dictionary pages; ${[...articleSlugs[code]].filter(slug=>!editorialCore(code,slug)).length} supplementary noindex pages`);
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
// Korean-only articles have no fictitious English alternates.
const labName='몽몽이 꿈 연구소';
const labPath='/ko/lab/';
async function writeLab(post) {
  const path=post ? `lab/${post.slug}/` : 'lab/';
  const title=post?.title??labName;
  const description=post?.description??'수면과 기억, 반복되는 장면, 한국의 꿈 문화를 여섯 편의 글로 살펴보세요.';
  const trail=[['몽몽이','/ko/'],[labName,labPath]];
  if(post)trail.push([title,`/ko/${path}`]);
  const links=lab.filter(p=>p!==post).map(p=>`<a href="${labPath}${p.slug}/"><small>${escape(p.category)}</small><strong>${escape(p.title)}</strong>${post?'':`<span>${escape(p.description)}</span>`}</a>`).join('');
  const content=post ? `<article>
    <header><small>${escape(post.category)}</small><h1>${escape(title)}</h1>
    <p>작성일 <time datetime="${post.written}">${post.written}</time> · ${escape(post.review)}</p></header>
    ${post.body.split(/\n+/).map(line=>line.startsWith('◇ ')?`<h2>${escape(line.slice(2))}</h2>`:`<p>${escape(line)}</p>`).join('')}
    <h2>참고 자료</h2><ul>${post.sources.map(([label,url])=>`<li><a href="${escape(url)}">${escape(label)}</a></li>`).join('')}</ul>
    <h2>함께 읽는 꿈 해몽</h2><div class="lab-tags">${post.related.map(slug=>{
      if(!articleSlugs.ko.has(slug))throw Error('Missing lab destination '+slug);
      return `<a href="/ko/dictionary/${encodeURIComponent(slug)}/">${escape(articleName(slug,'ko'))}</a>`;
    }).join('')}</div></article><h2>연구소의 다른 글</h2>` :
    `<h1>${labName}</h1><p>${description}</p>`;
  await mkdir(output+'/ko/'+path,{recursive:true});
  await writeFile(output+'/ko/'+path+'index.html',`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
    ${head('ko',path,title+' | 몽몽이',description,{translated:false})}${breadcrumbData(trail)}${optionalAnalytics}
    <link rel="stylesheet" href="/app/article.css"></head><body><main class="lab">
    ${breadcrumbs(trail,'현재 위치')}${content}<div class="lab-grid">${links}</div>
    <a class="lab-link" href="/ko/guide/">꿈 기록 워크시트 →</a> · <a href="/ko/dictionary/">꿈 해몽 사전 →</a> · <a href="/ko/contact/">문의 및 정정 요청</a>
    </main><script type="module">import {analytics} from "/app/analytics.js";analytics();</script></body></html>`);
  urls.push('/ko/'+path);
}
for(const code of ['ko','en']){
 const ko=code==='ko',other=ko?'en':'ko';
 for(const [path,page,draft,isCompat] of [
  ['saju/',ko?sajuPage:sajuPageEn,false,false],['saju/result/',ko?sajuResultPage:sajuResultPageEn,true,false],
  ['saju/compatibility/',compatibilityPage(code,false),false,true],['saju/compatibility/result/',compatibilityPage(code,true),true,true]
 ]){
  const trail=[[ko?'몽몽이':'Mongmong','/'+code+'/'],[ko?'무료 사주':'Free Four Pillars','/'+code+'/saju/']];
  if(isCompat)trail.push([ko?'궁합 보기':'Compatibility','/'+code+'/saju/compatibility/']);
  if(draft)trail.push([ko?'결과':'Reading result','/'+code+'/'+path]);
  await mkdir(output+'/'+code+'/'+path,{recursive:true});
  await writeFile(output+'/'+code+'/'+path+'index.html',versionAssets(`<!doctype html><html lang="${code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head(code,path,page.title,page.description,{translated:true,draft})}${breadcrumbData(trail)}<link rel="stylesheet" href="/app/article.css"><link rel="stylesheet" href="/app/saju.css"><link rel="stylesheet" href="/app/saju-shell.css"><link rel="stylesheet" href="/app/light-theme.css"><link rel="stylesheet" href="/app/compatibility.css"></head><body class="saju-screen"><header class="topbar"><div class="top-inner"><a class="brand" href="/${code}/#start" aria-label="${ko?"몽몽이 홈":"Mongmong home"}"><span class="brand-icon"><img src="/mongmongi-mascot.webp" alt=""></span><span class="brand-word">${ko?"몽몽이":"Mongmong"}</span></a><nav class="navigation" id="navigation" aria-label="${ko?"주 메뉴":"Main menu"}">${dashboardNavigation(code,{crossPage:true,current:"/"+code+"/saju/"})}</nav><div class="top-controls"><a class="language-toggle" href="/${other}/${path}" lang="${other}">${ko?"English":"한국어"}</a></div></div></header><div class="page-swipe-surface"><main class="saju-main">${page.html}</main></div><script type="module" src="/app/${isCompat?"compatibility-ui":"saju-ui"}.js"></script></body></html>`));
  if(!draft)urls.push('/'+code+'/'+path);
 }
}
await writeLab();
for(const post of lab)await writeLab(post);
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
