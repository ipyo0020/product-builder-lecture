import {socialCaption} from './site.js';
import {drawCard} from './share-card-art.js';
import {cardThemes,recommendCardTheme} from './share-card-themes.js';
import {shareIcon} from './share-icons.js';
import {games,ruleFor,validNumbers} from './lottery.js';

const formats = {square:[1080,'1:1'],feed:[1350,'4:5'],story:[1920,'9:16']};
const copy = {
  ko:{
    heading:'나만의 꿈 해몽 공유 카드 만들기',shortHeading:'공유 카드 만들기', back:'해몽 결과로 돌아가기',
    brand:'몽몽이', close:'닫기', label:'오늘의 꿈 카드', preview:'미리보기', cardPreview:'꿈 해몽 공유 카드 미리보기',
    language:'카드 언어', theme:'카드 컬러 테마', fixed:'해몽 분류는 그대로 유지됩니다', recommended:'추천',
    ratio:'이미지 비율 선택', square:'정사각형', feed:'인스타 피드', story:'스토리',
    lucky:'내 꿈에 맞는 행운번호', luckyDisclaimer:'꿈 해석을 기반으로 생성되며 실제 당첨을 예측하지 않습니다.', includeLucky:'행운 번호 포함', luckyHelp:'공개된 번호를 저장·공유할 이미지에 표시합니다.',
    summary:'핵심 해몽 요약 포함', summaryHelp:'선택하면 카드에 요약이 표시됩니다.', included:'포함됨', excluded:'제외됨',
    save:'고화질 이미지 저장', share:'기본 공유', instagram:'인스타그램', kakao:'카카오톡', threads:'Threads',
    facebook:'Facebook', x:'X', link:'링크 복사', more:'더보기', less:'접기',
    edits:'카드 문구 수정', title:'공유용 제목', editSummary:'공유용 요약',
    privacy:'공유 전 제목과 요약을 확인하세요. 링크에는 개인 해몽이 포함되지 않습니다.',
    original:'카드의 언어 설정은 레이블과 날짜에 적용됩니다. 제목과 요약은 필요하면 직접 번역해 주세요.',
    saved:'PNG 저장을 시작했어요.',
    instagramFallback:'이미지를 저장한 뒤 Instagram에서 게시물 또는 스토리에 추가하세요.',
    instagramSheet:'공유 메뉴에서 Instagram을 선택하세요. 목록에 없으면 이미지를 저장해 게시할 수 있어요.',
    shareError:'공유 메뉴를 열지 못했어요. PNG로 저장할 수 있어요.',
    error:'공유 이미지를 준비하지 못했어요. 다시 열어주세요.'
  },
  en:{
    heading:'Create your dream share card',shortHeading:'Create a share card', back:'Back to dream reading',
    brand:'Mongmong', close:'Close', label:'TODAY’S DREAM CARD', preview:'Preview', cardPreview:'Dream share card preview',
    language:'Card language', theme:'Card color theme', fixed:'Your dream classification stays the same', recommended:'Suggested',
    ratio:'Image aspect ratio', square:'Square', feed:'Instagram feed', story:'Story',
    lucky:'Lucky numbers inspired by my dream', luckyDisclaimer:'Generated from your dream interpretation. These numbers do not predict winning results.', includeLucky:'Include lucky numbers', luckyHelp:'Show the revealed numbers on the saved or shared image.',
    summary:'Include reading summary', summaryHelp:'Turn this on to display the summary on the card.', included:'Included', excluded:'Excluded',
    save:'Save high-resolution PNG', share:'Device share', instagram:'Instagram', kakao:'KakaoTalk', threads:'Threads',
    facebook:'Facebook', x:'X', link:'Copy link', more:'More', less:'Less',
    edits:'Edit the card text', title:'Share title', editSummary:'Share summary',
    privacy:'Review the title and summary before sharing. Links contain no personal reading.',
    original:'Card language changes labels and the date. You can translate the title and summary yourself.',
    saved:'PNG download started.',
    instagramFallback:'Save the image, then add it to a post or story in Instagram.',
    instagramSheet:'Choose Instagram from the share sheet. If it is not listed, save the image and add it in Instagram.',
    shareError:'Could not open the share sheet. You can save the PNG instead.',
    error:'The share image could not be created. Reopen the editor to retry.'
  }
};

const mascotAsset = new URL('../mongmongi-mascot.webp',import.meta.url);
let mascotRequest;
function loadMascot(){
  mascotRequest ||= new Promise((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=reject;
    image.src=mascotAsset.href;
  }).catch(error=>{mascotRequest=undefined;throw error;});
  return mascotRequest;
}

function download(file){
  const url=URL.createObjectURL(file);
  const link=document.createElement('a');
  link.href=url;
  link.download=file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

function canShareImage(file,text){
  try {
    return typeof navigator.share==='function' && navigator.canShare?.(text?{files:[file],text}:{files:[file]})===true;
  } catch { return false; }
}

function formatDate(value,language){
  if(!value)return '';
  const date=new Date(value);
  return Number.isFinite(date.getTime())?
    new Intl.DateTimeFormat(language==='ko'?'ko-KR':'en-US',{year:'numeric',month:'short',day:'numeric'}).format(date):'';
}

function validatedLucky(value){
  if(!value || !Object.hasOwn(games,value.game))return null;
  const rule=ruleFor(games[value.game]);
  if(!validNumbers(value.numbers,rule.count,rule.max))return null;
  if(rule.special==='ball'? !validNumbers([value.special],1,rule.specialMax) : value.special!==null)return null;
  return {game:value.game,numbers:[...value.numbers],special:value.special};
}

export function openShareCard({language,result,instagram=false,onSave=()=>{},onShare=()=>{},sharePublicLink=()=>{}}){
  if(document.querySelector('.share-card-dialog[open]')) return;
  if(!result) return;
  const uiLanguage=language==='ko'?'ko':'en';
  const text=copy[uiLanguage];
  const classification=result.type??'';
  const suggested=recommendCardTheme(classification);
  let theme=suggested;
  let aspect='feed';
  let cardLanguage=result.language==='ko'||result.language==='en'?result.language:uiLanguage;
  let includeSummary=false;
  const lucky=validatedLucky(result.lucky);
  let includeLucky=Boolean(lucky);

  const dialog=document.createElement('dialog');
  dialog.className='share-card-dialog';
  dialog.setAttribute('aria-labelledby','card-editor-title');
  dialog.setAttribute('data-clarity-mask','true');
  const socialLink=(platform,label)=>`<button type="button" data-share-action="${platform}">${shareIcon(platform)}<span>${label}</span></button>`;
  dialog.innerHTML=`
    <header class="share-card-topbar"><div class="share-card-top-inner">
      <div class="share-card-brand"><img src="${mascotAsset.href}" alt="" width="40" height="40"><span><strong>${text.brand}</strong><small>MONGMONG AI</small></span></div>
      <small class="share-card-top-label">${text.shortHeading}</small>
      <form method="dialog"><button class="share-card-close" aria-label="${text.close}">×</button></form>
    </div></header>
    <div class="share-card-main">
      <div class="share-card-heading">
        <div><form method="dialog"><button class="share-card-back" autofocus>← ${text.back}</button></form>
          <h1 id="card-editor-title">${text.heading}</h1></div>
        <div class="share-card-language" role="group" aria-label="${text.language}">
          <button type="button" data-card-language="ko" lang="ko">한국어</button>
          <button type="button" data-card-language="en" lang="en">English</button>
        </div>
      </div>
      <div class="share-card-grid">
        <section class="share-card-preview" aria-label="${text.cardPreview}">
          <p class="share-card-preview-label" data-card-spec></p>
          <div class="share-card-canvas-wrap"><canvas role="img" aria-label="${text.cardPreview}"></canvas></div>
        </section>
        <div class="share-card-options">
          <section class="share-card-section">
            <div class="share-card-section-heading"><h2>${text.theme}</h2><p>${text.fixed}</p></div>
            <div class="share-card-theme-grid" role="group" aria-label="${text.theme}">
              ${Object.entries(cardThemes).map(([key,palette])=>`<button type="button" class="share-card-theme" data-card-theme="${key}" style="--theme-accent:${palette.accent}">
                <span class="share-card-swatch" aria-hidden="true"></span><span><strong>${palette[uiLanguage][0]}</strong>
                <small>${palette[uiLanguage][1]}${key===suggested?' · '+text.recommended:''}</small></span>
              </button>`).join('')}
            </div>
          </section>
          <section class="share-card-section">
            <div class="share-card-section-heading"><h2>${text.ratio}</h2></div>
            <div class="share-card-ratio-grid" role="group" aria-label="${text.ratio}">
              ${Object.entries(formats).map(([key,[height,ratio]])=>`<button type="button" class="share-card-ratio" data-card-ratio="${key}"><strong>${ratio} ${text[key]}</strong><small>1080×${height}</small></button>`).join('')}
            </div>
          </section>
          <section class="share-card-section share-card-toggle">
            <div><h2 id="card-summary-label">${text.summary}</h2><p>${text.summaryHelp}</p></div>
            <button type="button" data-card-summary-toggle aria-labelledby="card-summary-label" aria-pressed="true">${text.included}</button>
          </section>
          ${lucky?`<section class="share-card-section share-card-toggle">
            <div><h2 id="card-lucky-label">${text.includeLucky}</h2><p>${text.luckyHelp}</p></div>
            <button type="button" data-card-lucky-toggle aria-labelledby="card-lucky-label" aria-pressed="false">${text.excluded}</button>
          </section>`:''}
          <details class="share-card-edit">
            <summary>${text.edits}</summary>
            <p>${text.original}</p>
            <label>${text.title}<input data-card-title maxlength="160"></label>
            <label>${text.editSummary}<textarea data-card-summary maxlength="600" rows="3"></textarea></label>
          </details>
          <section class="share-card-section share-card-actions" data-share-block="result">
            <button type="button" class="share-card-save" disabled>${shareIcon('image')}<span>${text.save}</span></button>
            <div class="share-card-social">
              <button type="button" data-card-instagram>${shareIcon('instagram')}<span>${text.instagram}</span></button>
              ${socialLink('threads',text.threads)}${socialLink('kakao',text.kakao)}
              <button type="button" data-card-more aria-controls="card-more-actions" aria-expanded="false">${text.more}</button>
            </div>
            <div class="share-card-more" id="card-more-actions" hidden>
              ${socialLink('facebook',text.facebook)}${socialLink('x',text.x)}${socialLink('copy',text.link)}
              <button type="button" class="share-card-share">${shareIcon('native')}<span>${text.share}</span></button>
            </div>
            <p class="share-card-privacy">${text.privacy}</p>
            <p class="share-card-status" data-share-status role="status" hidden></p>
            <input class="share-manual" data-share-manual aria-label="${text.link}" readonly hidden>
          </section>
        </div>
      </div>
    </div>
    <footer class="share-card-footer">© ${new Date().getFullYear()} MONGMONG AI. All rights reserved.</footer>`;
  document.body.append(dialog);
  const query=selector=>dialog.querySelector(selector);
  const canvas=query('canvas');
  const title=query('[data-card-title]');
  const summary=query('[data-card-summary]');
  const status=query('[data-share-status]');
  const save=query('.share-card-save');
  const native=query('.share-card-share');
  const instagramButton=query('[data-card-instagram]');
  const toggle=query('[data-card-summary-toggle]');
  const luckyToggle=query('[data-card-lucky-toggle]');
  const actions=query('[data-share-block]');
  const more=query('[data-card-more]');
  const moreActions=query('.share-card-more');
  title.value=result.title??'';
  summary.value=result.summary??'';

  let file;
  let mascot;
  let timer;
  let revision=0;
  let showInstagramHint=instagram;
  function announce(message){
    status.textContent=message;
    status.hidden=!message;
  }
  function renderPreview(){
    const current=++revision;
    clearTimeout(timer);
    file=undefined;
    save.disabled=true;
    native.disabled=Boolean(mascot);
    instagramButton.disabled=true;
    const [height,ratio]=formats[aspect];
    query('[data-card-spec]').textContent=`${text.preview} · 1080×${height} (${ratio} ${text[aspect]})`;
    actions.dataset.shareLanguage=cardLanguage;
    canvas.dataset.cardAspect=aspect;
    toggle.textContent=includeSummary?text.included:text.excluded;
    toggle.setAttribute('aria-pressed',String(includeSummary));
    if(luckyToggle){
      luckyToggle.textContent=includeLucky?text.included:text.excluded;
      luckyToggle.setAttribute('aria-pressed',String(includeLucky));
    }
    for(const [selector,key,value] of [
      ['[data-card-theme]','cardTheme',theme],['[data-card-ratio]','cardRatio',aspect],
      ['[data-card-language]','cardLanguage',cardLanguage]
    ]){
      for(const button of dialog.querySelectorAll(selector))button.setAttribute('aria-pressed',String(button.dataset[key]===value));
    }
    if(!mascot)return;
    try {
      drawCard(canvas,height,{
        title:title.value.trim(),type:classification,
        summary:includeSummary?summary.value.trim():'',
        date:formatDate(result.createdAt,cardLanguage),
        lucky:includeLucky?lucky:null
      },copy[cardLanguage],mascot,{...cardThemes[theme],id:theme});
    } catch {
      announce(text.error);
      native.disabled=false;
      return;
    }
    timer=setTimeout(()=>canvas.toBlob(blob=>{
      if(current!==revision||!dialog.open)return;
      if(!blob){announce(text.error);native.disabled=false;return;}
      file=new File([blob],`mongmong-${aspect}.png`,{type:'image/png'});
      save.disabled=false;
      native.disabled=false;
      instagramButton.disabled=false;
      if(showInstagramHint){
        showInstagramHint=false;
        announce(canShareImage(file)?text.instagramSheet:text.instagramFallback);
      }
    },'image/png'),75);
  }
  async function shareImage(forInstagram){
    const current=file;
    if(current && canShareImage(current)){
      try {
        const caption='🌙 '+socialCaption(cardLanguage);
        const pending=navigator.share(canShareImage(current,caption)?
          {files:[current],text:caption}:{files:[current]});
        if(forInstagram)announce(text.instagramSheet);
        await pending;
        onShare(aspect,forInstagram?'instagram':'native');
      } catch(error) {
        if(error.name!=='AbortError')announce(forInstagram?text.instagramFallback:text.shareError);
      }
    } else if(forInstagram){
      announce(text.instagramFallback);
    } else {
      await sharePublicLink(actions,cardLanguage);
    }
  }
  dialog.addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button)return;
    const {cardTheme,cardRatio,cardLanguage:chosenLanguage}=button.dataset;
    if(Object.hasOwn(cardThemes,cardTheme))theme=cardTheme;
    else if(Object.hasOwn(formats,cardRatio))aspect=cardRatio;
    else if(chosenLanguage==='ko'||chosenLanguage==='en')cardLanguage=chosenLanguage;
    else return;
    renderPreview();
  });
  toggle.addEventListener('click',()=>{
    includeSummary=!includeSummary;
    renderPreview();
  });
  luckyToggle?.addEventListener('click',()=>{
    includeLucky=!includeLucky;
    renderPreview();
  });
  for(const field of [title,summary])field.addEventListener('input',renderPreview);
  more.addEventListener('click',()=>{
    moreActions.hidden=!moreActions.hidden;
    more.setAttribute('aria-expanded',String(!moreActions.hidden));
    more.textContent=moreActions.hidden?text.more:text.less;
  });
  save.addEventListener('click',()=>{
    if(!file)return;
    download(file);
    announce(text.saved);
    onSave(aspect);
  });
  native.addEventListener('click',()=>shareImage(false));
  instagramButton.addEventListener('click',()=>shareImage(true));
  dialog.addEventListener('close',()=>{
    clearTimeout(timer);
    revision++;
    dialog.remove();
  },{once:true});
  dialog.showModal();
  renderPreview();
  loadMascot().then(image=>{
    if(!dialog.open)return;
    mascot=image;
    renderPreview();
  }).catch(()=>{if(dialog.open)announce(text.error);});
}
