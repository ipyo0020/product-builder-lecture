import {cp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {siteOrigin as origin} from '../app/site.js';
import ko from '../app/locales/ko.js';
import en from '../app/locales/en.js';
import {articles} from '../app/locales/symbol-pages.js';
import {symbols,englishSymbols,categoryNames} from '../app/locales/symbol-data.js';
import legacyKo from '../app/locales/legacy-ko.js';
import legacyEn from '../app/locales/legacy-en.js';
import {homeHero,serviceIntroduction} from '../app/home.js';
import {symbolSlug} from '../app/dictionary-links.js';
const languages={ko,en};
const dictionaries={ko:symbols,en:englishSymbols};
const livePreview=process.argv.includes('--live-preview');
const preview=livePreview || process.argv.includes('--preview');
const output=preview ? 'dist-preview' : 'dist';
const template=await readFile('index.html','utf8');
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const officialUrl=path=>new URL(path,origin).href;
const alternate=path=>Object.keys(languages).map(code=>
  `<link rel="alternate" hreflang="${code}" href="${officialUrl('/'+code+'/'+path)}">`).join('\n');
const head=(code,path,title,description,{translated=true,root=false}={})=>{
  const url=officialUrl(root?'/':`/${code}/${path}`);
  const locale=code==='ko'?'ko_KR':'en_US';
  const otherLocale=code==='ko'?'en_US':'ko_KR';
  return `<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
${preview?'<meta name="robots" content="noindex">':''}
<link rel="canonical" href="${url}">
${translated?`${alternate(path)}
<link rel="alternate" hreflang="x-default" href="${officialUrl(path?'/en/'+path:'/')}">`:''}
<meta property="og:type" content="website">
<meta property="og:site_name" content="몽몽이 MONGMONG AI">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:image" content="${origin}/pwa/icon-512.png">
<meta property="og:locale" content="${locale}">
${translated?`<meta property="og:locale:alternate" content="${otherLocale}">`:''}`;
};
const urls=['/'];
const publisher=preview ? '' : process.env.ADSENSE_PUBLISHER_ID;
if(publisher && !/^pub-[0-9]{16}$/.test(publisher)) throw new Error('Invalid ADSENSE_PUBLISHER_ID');
await rm(output,{force:true,recursive:true});
await mkdir(output);
for(const relative of ['dream-sky.webp','mongmongi-mascot.webp','app','words','word-index.js']) await cp(relative,output+'/'+relative,{recursive:true});
await mkdir(output+'/pwa');
for(const icon of ['icon-192','icon-512','maskable-512','apple-touch-icon']){
  await cp(`pwa/${icon}.png`,`${output}/pwa/${icon}.png`);
}
await cp('pwa/sw.js',output+'/sw.js');
for(const [code,locale] of Object.entries(languages)){
  await mkdir(`${output}/${code}/dictionary`,{recursive:true});
  const links=Object.entries(articles).map(([slug,variants])=>`<li><a href="/${code}/dictionary/${slug}/">${escape(variants[code==='ko'?0:1][0])}</a></li>`).join('');
  const labels=code==='ko'?legacyKo:legacyEn;
  const t=(korean,english)=>code==='ko'?korean:english;
  const other=code==='ko'?'en':'ko';
  const landingHead=head(code,'',locale.title,locale.description);
  const landing=template.replace('<html lang="ko">',`<html lang="${code}"${livePreview ? ' data-live-preview' : preview ? ' data-preview' : ''}>`)
    .replace(/<meta name="description"[^>]*>\s*<title>[^<]*<\/title>/,()=>landingHead)
    .replace('/manifest-ko.webmanifest',`/manifest-${code}.webmanifest`)
    .replace('<!-- brand-label -->몽몽이 홈',escape(labels.text3))
    .replace('<!-- navigation-label -->주 메뉴',escape(labels.text4))
    .replace('<!-- menu-label -->메뉴 열기',escape(labels.text11))
    .replaceAll('<span data-brand-name>몽몽이</span>',`<span data-brand-name>${escape(labels.text2)}</span>`)
    .replace('href="/en/" lang="en">English</a>',`href="/${other}/" lang="${other}">${escape(labels.text10)}</a>`)
    .replace('<!-- static-navigation --><a href="#home">꿈 해몽</a><a href="#dictionary">꿈 사전</a>',
      `<a href="#home">${locale.homeMenu}</a><a href="#dictionary">${locale.dictionary}</a>`)
    .replace('<!-- startup-title -->꿈과 현실이 만나는 순간',t('꿈과 현실이 만나는 순간','Where dreams meet reality'))
    .replace('<!-- startup-status -->꿈의 세계를 준비하고 있어요…',t('꿈의 세계를 준비하고 있어요…','Getting your dream space ready…'))
    .replace(/<!-- static-home -->[\s\S]*?<!-- \/static-home -->/,
      `${homeHero(t,labels)}
      <div class="site-width home-content">
        <section class="panel composer static-composer" aria-labelledby="static-dream-title">
          <div class="composer-heading"><span class="section-icon" aria-hidden="true">✎</span><div><h2 id="static-dream-title">${escape(labels.text18)}</h2><p>${escape(labels.text19)}</p></div></div>
          <p>${t('꿈 해몽에는 JavaScript가 필요해요. 아래에서 꿈 해몽 사전을 둘러볼 수 있어요.','Dream readings require JavaScript. You can still explore the dream dictionary below.')}</p>
        </section>
        <section class="popular" id="dictionary">
          <details><summary>${escape(locale.dictionary)}</summary><ul>${links}</ul></details>
          <details><summary>${escape(locale.lottery)}</summary><p>${escape(locale.unavailable)}</p></details>
        </section>
      </div>
      ${serviceIntroduction(t)}`)
    .replace('<!-- footer-description -->회원가입 없이 이용하는 꿈 해몽',escape(locale.aboutBody))
    .replace('<!-- static-legal -->',`<div class="global-links">${['about','contact','terms','privacy','ads'].map(key=>`<a class="text-button" href="/${code}/${key}/">${escape(locale[key])}</a>`).join('')}</div>`);
  await writeFile(`${output}/${code}/index.html`,landing);
  if(code==='en') await writeFile(`${output}/index.html`,
    landing.replace(landingHead,()=>head(code,'',locale.title,locale.description,{root:true})));
  const manifest={
    id:'/', name:'몽몽이 MONGMONG AI', short_name:'몽몽이', lang:code,
    description:locale.description, start_url:`/${code}/`, scope:'/', display:'standalone',
    theme_color:'#090b14', background_color:'#090b14',
    icons:[
      {src:'/pwa/icon-192.png',sizes:'192x192',type:'image/png',purpose:'any'},
      {src:'/pwa/icon-512.png',sizes:'512x512',type:'image/png',purpose:'any'},
      {src:'/pwa/maskable-512.png',sizes:'512x512',type:'image/png',purpose:'maskable'}
    ]
  };
  await writeFile(`${output}/manifest-${code}.webmanifest`,JSON.stringify(manifest,null,2));
  urls.push(`/${code}/`);
  for(const key of ['about','contact','terms','privacy','ads']){
    const path=key+'/';
    const title=locale[key];
    const description=locale[key+'Body'];
    await mkdir(`${output}/${code}/${path}`,{recursive:true});
    await writeFile(`${output}/${code}/${path}index.html`,
      `<!doctype html><html lang="${code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head(code,path,title,description)}<link rel="stylesheet" href="/app/article.css"></head><body><main><a href="/${code}/">MONGMONG AI</a><article><h1>${escape(title)}</h1><p>${escape(locale.legalDraft)}</p><p>${escape(description)}</p>${key==='privacy'?`<p><a href="/${code}/#privacy-choices">${escape(locale.cookies)}</a></p>`:''}</article></main></body></html>`);
    urls.push(`/${code}/${path}`);
  }
  const entries=new Map(dictionaries[code].map(item=>[symbolSlug(item),item]));
  for(const slug of new Set([...Object.keys(articles),...entries.keys()])){
    const path=`dictionary/${slug}/`;
    const item=entries.get(slug);
    const [name,description]=articles[slug]?.[code==='ko'?0:1] ?? [item.name,item.description];
    const title=`${name} · ${locale.articleTitle}`;
    const category=item ? (code==='ko'?item.category:categoryNames[item.category]) : '';
    const other=code==='ko'?'en':'ko';
    const translated=Object.hasOwn(articles,slug) || dictionaries[other].some(symbol=>symbolSlug(symbol)===slug);
    const reading=code==='ko'?'무료 AI 맞춤 해몽':'Free personalized dream reading';
    const detailHead=head(code,path,title,description,{translated});
    const page=`<!doctype html><html lang="${code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${detailHead}<link rel="stylesheet" href="/app/article.css"></head><body><main><nav aria-label="${escape(locale.dictionary)}"><a href="/${code}/">MONGMONG AI</a> · <a href="/${code}/#dictionary">${escape(locale.dictionary)}</a></nav><article class="symbol-article"><header><span aria-hidden="true">${escape(item?.mark??'☾')}</span>${category?`<p>${escape(category)}</p>`:''}<h1>${escape(title)}</h1></header><p>${escape(description)}</p>${item&&item.description!==description?`<p>${escape(item.description)}</p>`:''}<a class="article-cta" href="/${code}/#home">${reading}</a></article>${translated?`<a lang="${other}" hreflang="${other}" href="/${other}/${path}">${other==='ko'?'한국어':'English'}</a>`:''}</main></body></html>`;
    await mkdir(`${output}/${code}/${path}`,{recursive:true});
    await writeFile(`${output}/${code}/${path}index.html`,page);
    urls.push(`/${code}/${path}`);
  }
}
await writeFile(`${output}/sitemap.xml`,`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(url=>`<url><loc>${officialUrl(url)}</loc></url>`).join('')}</urlset>`);
await writeFile(`${output}/robots.txt`,preview?'User-agent: *\nDisallow: /\n':`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile(`${output}/_headers`,`/sw.js
  Cache-Control: no-cache
/manifest-ko.webmanifest
  Cache-Control: no-cache
/manifest-en.webmanifest
  Cache-Control: no-cache
/${preview?'*':''}
  ${preview?'X-Robots-Tag: noindex':'Cache-Control: no-cache'}
/ko/
  Cache-Control: no-cache
/en/
  Cache-Control: no-cache
`);
if(publisher) await writeFile(`${output}/ads.txt`,`google.com, ${publisher}, DIRECT, f08c47fec0942fa0\n`);
await writeFile(`${output}/_routes.json`,JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
