import ko from './locales/ko.js';
import en from './locales/en.js';
import {shareControls} from './share.js';
import {supportEmail} from './site.js';

export function siteFooter(language, {interactive=false, languages=true, development=false}={}) {
  const korean=language==='ko';
  const locale=korean?ko:en;
  const code=korean?'ko':'en';
  const t=(koText,enText)=>korean?koText:enText;
  const page=(key,label=locale[key])=>`<li><a href="/${code}/${key}/">${label}</a></li>`;
  const languageLink=(target,label)=>`<a href="/${target}/" lang="${target}" hreflang="${target}" data-footer-language="${target}"${language===target?' aria-current="page"':''}>${label}</a>`;
  return `<div class="site-width">
    <div class="site-footer-grid">
      <section class="site-footer-brand" aria-label="${t('몽몽이 서비스','Mongmong AI')}">
        <a class="site-footer-logo" href="/${code}/">
          <img src="/mongmongi-mascot.webp" alt="" width="56" height="56" loading="lazy">
          <span class="site-footer-wordmark"><span>${t('몽몽이','Mongmong')}</span><span lang="en">MONGMONG AI</span></span>
        </a>
        <p class="site-footer-slogan">${t('꿈과 현실이 만나는 순간','Where dreams meet reality')}</p>
        ${shareControls(code,{compact:true})}
      </section>
      <nav aria-labelledby="footer-service">
        <h2 id="footer-service">${t('서비스','Service')}</h2>
        <ul>
          <li><a href="#home">${t('몽몽이 꿈 해몽','Dream readings with Mongmong')}</a></li>
          ${korean?'<li><a href="/ko/saju/">무료 사주 · 운세</a></li><li><a href="/ko/saju/compatibility/">궁합 보기</a></li>':'<li><a href="/en/saju/">Free Four Pillars</a></li><li><a href="/en/saju/compatibility/">Compatibility</a></li>'}
          <li><a href="/${code}/dictionary/">${locale.dictionary}</a></li>
          <li><a href="/${code}/guide/">${t('꿈 기록 워크시트','Dream journal worksheet')}</a></li>
          <li data-footer-install><a href="#app-install">${t('홈 화면에 설치','Install on your home screen')}</a></li>
          ${development?'<li><a href="#admin">'+locale.admin+'</a></li>':''}
        </ul>
      </nav>
      <nav aria-labelledby="footer-support">
        <h2 id="footer-support">${t('고객지원','Support')}</h2>
        <ul>
          ${page('about',t('서비스 소개','About Mongmong'))}
          ${page('faq',t('자주 묻는 질문','Frequently asked questions'))}
          ${page('contact')}
          <li><a href="mailto:${supportEmail}">${supportEmail}</a></li>
          ${page('ads')}
        </ul>
      </nav>
      <nav class="site-footer-policy" aria-labelledby="footer-policy">
        <h2 id="footer-policy">${t('이용 안내','Site information')}</h2>
        <ul>
          ${page('terms')}
          ${page('privacy')}
          <li>${interactive?`<button type="button" data-global="legal" data-key="cookies">${locale.cookies}</button>`:
            `<a href="/${code}/#privacy-choices">${locale.cookies}</a>`}</li>
          ${interactive?`<li><button type="button" data-action="clear-legacy">${t('꿈 기록 전체 삭제','Delete all dream records')}</button></li>`:''}
        </ul>
      </nav>
    </div>
    <div class="site-footer-bottom">
      <small>© 2026 MONGMONG AI. All rights reserved.</small>
      ${languages?`<nav aria-label="${t('언어 선택','Language')}">${languageLink('ko','한국어')}${languageLink('en','English')}</nav>`:''}
    </div>
  </div>`;
}
