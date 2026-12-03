import {cp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import ko from '../app/locales/ko.js';
import en from '../app/locales/en.js';
import {articles} from '../app/locales/symbol-pages.js';
const languages={ko,en};
const origin='https://product-builder-lecture-5sa.pages.dev';
const template=await readFile('index.html','utf8');
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const alternate=(path='')=>Object.keys(languages).map(code=>`<link rel="alternate" hreflang="${code}" href="${origin}/${code}/${path}">`).join('\n');
const head=(code,path,title,description)=>`<title>${escape(title)}</title><meta name="description" content="${escape(description)}"><link rel="canonical" href="${origin}/${code?code+'/':''}${path}">${alternate(path)}<link rel="alternate" hreflang="x-default" href="${origin}/${path?'en/'+path:''}">`;
const urls=[];
await rm('dist',{force:true,recursive:true});
await mkdir('dist');
for(const relative of ['dream-sky.webp','mongmongi-mascot.webp','app','words','word-index.js']) await cp(relative,'dist/'+relative,{recursive:true});
for(const [code,locale] of Object.entries(languages)){
  await mkdir(`dist/${code}/dictionary`,{recursive:true});
  const links=Object.entries(articles).map(([slug,variants])=>`<li><a href="/${code}/dictionary/${slug}/">${escape(variants[code==='ko'?0:1][0])}</a></li>`).join('');
  const landing=template.replace('<html lang="ko">',`<html lang="${code}">`)
    .replace(/<meta name="description"[^>]*>\s*<title>[^<]*<\/title>/,head(code,'',locale.title,locale.description))
    .replace('당신의 밤이 남긴 <em>이야기</em>',code==='en'?'The story your night <em>left behind</em>':'당신의 밤이 남긴 <em>이야기</em>')
    .replace('몽몽이와 함께 꿈속 장면과 감정을 살펴보세요.',escape(locale.description))
    .replace('<!-- static-content -->',`<section class="site-width"><h2>${escape(locale.lottery)}</h2><p>${escape(locale.unavailable)}</p><h2>${escape(locale.dictionary)}</h2><ul>${links}</ul></section>`);
  await writeFile(`dist/${code}/index.html`,landing);
  if(code==='en') await writeFile('dist/index.html',landing.replace(`href="${origin}/en/"><link rel="alternate"`,`href="${origin}/"><link rel="alternate"`));
  urls.push(`/${code}/`);
  for(const key of ['about','contact','terms','privacy','ads']){
    const path=key+'/';
    const title=locale[key];
    const description=locale[key+'Body'];
    await mkdir(`dist/${code}/${path}`,{recursive:true});
    await writeFile(`dist/${code}/${path}index.html`,
      `<!doctype html><html lang="${code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head(code,path,title,description)}<link rel="stylesheet" href="/app/article.css"></head><body><main><a href="/${code}/">MONGMONG AI</a><article><h1>${escape(title)}</h1><p>${escape(locale.legalDraft)}</p><p>${escape(description)}</p>${key==='privacy'?`<p><a href="/${code}/#privacy-choices">${escape(locale.cookies)}</a></p>`:''}</article></main></body></html>`);
    urls.push(`/${code}/${path}`);
  }
  for(const [slug,variants] of Object.entries(articles)){
    const path=`dictionary/${slug}/`;
    const [name,description]=variants[code==='ko'?0:1];
    const title=`${name} · ${locale.articleTitle}`;
    const page=`<!doctype html><html lang="${code}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head(code,path,title,description)}<link rel="stylesheet" href="/app/article.css"></head><body><main><a href="/${code}/#dictionary">MONGMONG AI · ${locale.dictionary}</a><article><h1>${escape(title)}</h1><p>${escape(description)}</p></article><nav aria-label="Language"><a lang="ko" href="/ko/${path}">한국어</a> · <a lang="en" href="/en/${path}">English</a></nav></main></body></html>`;
    await mkdir(`dist/${code}/${path}`,{recursive:true});
    await writeFile(`dist/${code}/${path}index.html`,page);
    urls.push(`/${code}/${path}`);
  }
}
await writeFile('dist/sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map(url=>`<url><loc>${origin}${url}</loc></url>`).join('')}</urlset>`);
await writeFile('dist/robots.txt',`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
await writeFile('dist/_routes.json',JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
