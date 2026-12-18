import {measure} from './measurement.js';
import {siteOrigin,socialCaption} from './site.js';
import {shareIcon} from './share-icons.js';

const platforms = ['kakao','instagram','threads','facebook','x'];
const shareSources = new Set([...platforms,'copy','native']);
const campaign = 'mongmong_share';
const imageFormats = new Set(['square','feed','story']);
const previewImage = siteOrigin + '/pwa/social-preview.png';
const copy = {
  ko: {
    actions:{kakao:'카카오톡',instagram:'인스타그램',threads:'Threads',facebook:'페이스북',
      x:'X',image:'공유 카드 만들기',copy:'링크 복사',native:'기타 앱으로 공유'},
    dreamHeading:'나의 꿈 이야기 공유하기',
    dreamDescription:'지난밤의 신비로운 이야기를 소중한 사람과 나눠보세요.',
    serviceHeading:'몽몽이 공유하기',
    articleHeading:'이 해몽 사전 페이지 공유하기',
    title:'몽몽이 MONGMONG AI',
    message:'🌙 '+socialCaption('ko'),
    copied:'공유 링크를 복사했어요.',
    manual:'아래 링크를 선택해 복사해 주세요.',
    error:'공유를 준비하지 못했어요. 링크 복사를 이용해 주세요.',
    kakaoReady:'카카오톡 공유를 준비했어요. 버튼을 한 번 더 눌러주세요.',
    openSite:'홈페이지 열기'
  },
  en: {
    actions:{kakao:'KakaoTalk',instagram:'Instagram',threads:'Threads',facebook:'Facebook',
      x:'X',image:'Create a share card',copy:'Copy link',native:'Share to other apps'},
    dreamHeading:'Share your dream story',
    dreamDescription:'Share the mysteries of last night with someone special.',
    serviceHeading:'Share MONGMONG AI',
    articleHeading:'Share this dream dictionary page',
    title:'MONGMONG AI',
    message:'🌙 '+socialCaption('en'),
    copied:'Share link copied.',
    manual:'Select and copy the link below.',
    error:'Could not prepare sharing. Try copying the link.',
    kakaoReady:'KakaoTalk sharing is ready. Tap the button again.',
    openSite:'Open website'
  }
};

function shareButtons(text,actions) {
  return `<div class="share-buttons">
    ${actions.map(action=>`<button type="button" class="share-action share-action-${action}" data-share-action="${action}" title="${text.actions[action]}">
      <span class="share-circle">${shareIcon(action==='image'?'card':action)}</span>
      <span class="share-label">${text.actions[action]}</span>
    </button>`).join('')}
  </div>`;
}

function shareFeedback(text) {
  return `<p class="share-status" data-share-status role="status" hidden></p>
    <input class="share-manual" data-share-manual aria-label="${text.actions.copy}" readonly hidden>`;
}

export function shareControls(locale,{result=false,compact=false,article=false}={}) {
  const text=copy[locale]??copy.en;
  const surface=result?'result':article?'dictionary':'home';
  const heading=result?text.dreamHeading:article?text.articleHeading:text.serviceHeading;
  const actions=[...platforms,...(result?['image']:[]),'copy','native'];
  return `<section class="share-block${compact?' share-block-compact':''}${result?' share-block-result':''}" data-share-block="${surface}" aria-label="${heading}">
    ${compact?'':`<h2>${heading}</h2>`}
    ${result?`<p class="share-description">${text.dreamDescription}</p>`:''}
    ${shareButtons(text,actions)}
    ${shareFeedback(text)}
  </section>`;
}

export function luckyShareControls(locale) {
  const text=copy[locale]??copy.en;
  const korean=locale==='ko';
  return `<div class="share-block lucky-share-tools dream-card-invitation" data-share-block="result" aria-label="${text.dreamHeading}">
    <div class="dream-card-emblem" aria-hidden="true"><span>☾</span><i></i><b>✦</b><em>✦</em></div>
    <h2>${korean?'오늘의 꿈, 잊히기 전에 간직하세요.':'Keep today’s dream before it fades.'}</h2>
    <p>${korean?'몽몽이가 풀어낸 소중한 꿈 이야기와 행운번호를 나만의 꿈 카드로 남겨보세요.':'Save your dream reading and lucky numbers on a card of your own.'}</p>
    <p class="dream-card-retention">${korean?'이 기기에서 해몽 결과를 다시 보기 어려울 수 있어요. 간직하려면 꿈 카드를 이미지로 저장하세요.':'You may not be able to reopen this reading on this device. Save the dream card as an image to keep a copy.'}</p>
    <button type="button" class="primary lucky-card-cta" data-share-action="image">${shareIcon('card')}
      ${korean?'나만의 꿈 카드 만들기':'Create my dream card'}
    </button>
    <p class="dream-card-free">${korean?'무료로 만들고 이미지로 간직할 수 있어요.':'Create a card for free and keep it as an image.'}</p>
    <details class="lucky-share-picker">
      <summary class="secondary">${shareIcon('native')}${korean?'공유하기':'Share'}</summary>
      ${shareButtons(text,[...platforms,'copy','native'])}
    </details>
    ${shareFeedback(text)}
  </div>`;
}

export function makeShareUrl(locale,platform,articlePath='') {
  const canonical=new URL(siteOrigin);
  canonical.pathname=/^\/(?:ko|en)\/dictionary\/[^/?#\\]+\/$/.test(articlePath)
    ? articlePath : locale==='ko'?'/ko/':'/en/';
  canonical.search=new URLSearchParams({
    utm_source:shareSources.has(platform)?platform:'native',
    utm_medium:'social',
    utm_campaign:campaign
  });
  return canonical.href;
}

export function makeShareIntent(platform,{message,url}) {
  const endpoints={
    threads:['https://www.threads.com/intent/post',{text:message,url}],
    facebook:['https://www.facebook.com/sharer/sharer.php',{u:url}],
    x:['https://x.com/intent/tweet',{text:message,url}]
  };
  if (!Object.hasOwn(endpoints,platform)) return null;
  const [endpoint,params]=endpoints[platform];
  const intent=new URL(endpoint);
  intent.search=new URLSearchParams(params);
  return intent.href;
}

function track(event,fields) {
  if (location.origin!==siteOrigin) return false;
  try {
    if (localStorage.getItem('mongmongi.analytics')!=='allow') return false;
  } catch { return false; }
  (window.dataLayer ||= []).push({event,...fields});
  return true;
}

function trackReferral() {
  const params=new URLSearchParams(location.search);
  const source=params.get('utm_source');
  if (params.get('utm_campaign')!==campaign || params.get('utm_medium')!=='social' ||
      !shareSources.has(source)) return;
  const marker='mongmongi.share-referral';
  try {
    if (sessionStorage.getItem(marker)) return;
    if (track('mongmong_share_referral',{share_platform:source})) sessionStorage.setItem(marker,source);
  } catch {
    // Sharing still works when storage is unavailable.
  }
}

function showStatus(block,message,link='') {
  const status=block.querySelector('[data-share-status]');
  status.textContent=message;
  status.hidden=!message;
  const manual=block.querySelector('[data-share-manual]');
  manual.hidden=!link;
  if (link) {
    manual.value=link;
    manual.focus();
    manual.select();
  }
}

async function copyLink(block,url,text,surface,platform) {
  try {
    await navigator.clipboard.writeText(url);
    track('mongmong_share',{share_action:'link_copy',share_platform:platform,share_surface:surface});
    showStatus(block,text.copied);
  } catch {
    showStatus(block,text.manual,url);
  }
}

async function nativeShare(block,data,text,surface,platform) {
  if (typeof navigator.share==='function') {
    try {
      await navigator.share({title:data.title,text:data.message,url:data.url});
      return;
    } catch (error) {
      if (error.name==='AbortError') return;
    }
  }
  await copyLink(block,data.url,text,surface,platform);
}

let sdkRequest;
function loadKakao(key) {
  if (window.Kakao?.isInitialized?.()) return Promise.resolve(window.Kakao);
  if (!sdkRequest) {
    sdkRequest=new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      const timeout=setTimeout(()=>fail(),8000);
      function fail() {
        clearTimeout(timeout);
        script.remove();
        reject(new Error('Kakao SDK unavailable'));
      }
      script.src='https://t1.kakaocdn.net/kakao_js_sdk/2.8.5/kakao.min.js';
      script.integrity='sha384-v6JKY3z4FUkWq21oZDHZe74YvuPk/WUrVLrDHTBojHXClOSa3iXy7sCXPY1jkFbj';
      script.crossOrigin='anonymous';
      script.onload=()=>{
        clearTimeout(timeout);
        try {
          if (!window.Kakao.isInitialized()) window.Kakao.init(key);
          resolve(window.Kakao);
        } catch { fail(); }
      };
      script.onerror=fail;
      document.head.append(script);
    }).catch(error=>{sdkRequest=undefined;throw error;});
  }
  return sdkRequest;
}

async function shareKakao(block,data,text,surface) {
  const key=document.querySelector('meta[name="kakao-javascript-key"]')?.content;
  const dictionary=surface==='dictionary';
  const url=dictionary?data.url:siteOrigin;
  const fallback=()=>copyLink(block,url,text,surface,'kakao');
  if (!key) return fallback();

  try {
    const kakao=await loadKakao(key);
    if (navigator.userActivation && !navigator.userActivation.isActive) {
      showStatus(block,text.kakaoReady);
      return;
    }
    const link={mobileWebUrl:url,webUrl:url};
    await kakao.Share.sendDefault({
      objectType:'feed',
      content:{
        title:dictionary?data.title:'몽몽이 | 꿈을 읽어주는 특별한 친구',
        description:dictionary?data.message:socialCaption('ko',' '),
        imageUrl:previewImage,imageWidth:1200,imageHeight:630,link
      },
      buttons:[{title:dictionary?text.openSite:'몽몽이에게 꿈 이야기하기',link}]
    });
  } catch {
    await fallback();
  }
}

export async function prepareKakaoCardPreview(file,language,{width,height}) {
  const key=document.querySelector('meta[name="kakao-javascript-key"]')?.content;
  if(!key || file.type!=='image/png' || file.size>5_000_000) throw Error('Kakao image preview unavailable');
  const kakao=await loadKakao(key);
  const transfer=new DataTransfer();
  transfer.items.add(file);
  const uploaded=await kakao.Share.uploadImage({file:transfer.files});
  const image=new URL(uploaded.infos.original.url);
  if(image.protocol!=='https:' || !/(?:^|\.)(?:kakao\.com|kakaocdn\.net)$/.test(image.hostname)) {
    throw Error('Invalid Kakao image URL');
  }
  const text=copy[language]??copy.en;
  const url=makeShareUrl(language,'kakao');
  const link={mobileWebUrl:url,webUrl:url};
  const title=language==='ko'?'몽몽이 꿈 카드':'Mongmong dream card';
  return ()=>kakao.Share.sendDefault({objectType:'feed',content:{
    title,description:text.title,imageUrl:image.href,imageWidth:width,imageHeight:height,link
  },buttons:[{title:text.openSite,link}]});
}

function getArticleDetails() {
  try {
    const link=document.querySelector('link[rel="canonical"]');
    const url=new URL(link.href);
    if (url.origin===siteOrigin) return {
      path:url.pathname,
      title:document.querySelector('meta[property="og:title"]')?.content
    };
  } catch {}
  return {};
}

export function setupSharing({getLanguage=()=>document.documentElement.lang,getResult=()=>null}={}) {
  trackReferral();
  document.addEventListener('mongmong:analytics-ready',trackReferral);

  document.addEventListener('click',async event=>{
    const button=event.target.closest('[data-share-action]');
    if (!button || button.disabled) return;
    const block=button.closest('[data-share-block]');
    if (!block) return;
    const platform=button.dataset.shareAction;
    if (!shareSources.has(platform) && platform!=='image') return;
    const surface=block.dataset.shareBlock;
    if (!['home','result','dictionary'].includes(surface)) return;
    const cardLanguage=block.dataset.shareLanguage;
    const language=cardLanguage==='ko'||cardLanguage==='en'?cardLanguage:getLanguage();
    const text=copy[language]??copy.en;
    const article=surface==='dictionary'?getArticleDetails():{};
    const data={
      title:article.title||text.title,
      message:article.title?`${text.message}\n\n${article.title}`:text.message,
      url:makeShareUrl(language,platform,article.path)
    };
    track('mongmong_share',{share_action:'click',share_platform:platform,share_surface:surface});
    showStatus(block,'');
    button.disabled=true;
    try {
      const intent=makeShareIntent(platform,data);
      if (surface==='result' && !cardLanguage && ['image','instagram','threads','kakao','native'].includes(platform)) {
        const session=getResult();
        if (!session) return;
        const {openShareCard}=await import('./share-card.js');
        openShareCard({
          language,initialPlatform:platform==='image'?undefined:platform,
          result:{
            title:session.report?.title ?? session.result?.title,
            type:session.report?.dream_type,
            summary:session.report?.summary ?? session.result?.summary,
            language:session.report?.locale ?? language,
            createdAt:session.createdAt,
            lucky:session.lucky
          },
          prepareKakaoPreview:prepareKakaoCardPreview,
          onSave:format=>imageFormats.has(format)&&track('mongmong_share',{share_action:'image_save',share_platform:platform,
            share_surface:surface,share_format:format}),
          onShare:(format,channel)=>{
            if (!imageFormats.has(format)) return;
            measure('dream_card_share');
            track('mongmong_share',{share_action:'image_share',share_platform:channel,
              share_surface:surface,share_format:format});
          }
        });
      } else if (intent) {
        window.open(intent,'_blank','noopener,noreferrer');
      } else if (platform==='kakao') {
        await shareKakao(block,data,text,surface);
      } else if (platform==='copy') {
        await copyLink(block,data.url,text,surface,platform);
      } else {
        await nativeShare(block,data,text,surface,platform);
      }
    } catch {
      showStatus(block,text.error);
    } finally {
      button.disabled=false;
    }
  });
}
