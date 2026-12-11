import {turnstileToken} from './turnstile.js';
import {squareCardMaxEncodedBytes} from './dream-square-card-limits.js';

const animals={fox:'🦊',cat:'🐱',rabbit:'🐰',owl:'🦉',bear:'🐻',deer:'🦌'};
const copy={
  ko:{
    title:'몽몽이의 꿈 광장',intro:'어젯밤의 꿈, 오늘의 작은 행운을 나눠 보세요.',
    write:'이야기 쓰기',all:'전체',card:'꿈 카드',story:'자유 이야기',total:'전체 이야기 {n}개',close:'닫기',preview:'꿈 카드 미리보기',expand:'카드 확대',previous:'이전',next:'다음',pages:'게시글 페이지',comments:'댓글',cardTitle:'나만의 꿈 카드',
    latest:'최신순',popular:'인기순',nickname:'닉네임',message:'꿈 광장에 남길 이야기',
    consent:'닉네임, 댓글과 첨부 카드가 누구에게나 공개되는 데 동의합니다.',
    imageSafety:'첨부 카드는 개인정보와 유해 내용을 확인하기 위해 OpenAI의 자동 안전성 검사로 전송될 수 있습니다.',
    privacy:'연락처, 실명, 주소 등 식별 정보는 남기지 마세요. 붙인 꿈 카드의 내용도 확인해 주세요.',
    submit:'이야기 등록하기',published:'이야기를 남겼어요.',pending:'이 이야기는 공개 전에 확인이 필요해요.',empty:'아직 공개된 이야기가 없어요.',
    more:'더보기',replies:'답글',reply:'답글 쓰기',cancel:'답글 취소',like:'행운 공감',report:'신고',reason:'신고 이유',
    privacyReason:'개인정보',abuse:'유해 콘텐츠',spam:'스팸',other:'기타',reported:'신고를 접수했어요.',
    remove:'삭제',removed:'댓글을 삭제했어요.',confirm:'이 댓글을 삭제할까요?',manage:'이 기기에서 작성한 댓글 관리',
    attachment:'첨부한 꿈 카드',cardReview:'이야기는 선택 사항이에요. 카드만 올릴 수도 있어요.',removeImage:'카드 첨부 취소',filtered:'식별 정보가 없는 닉네임과 내용을 입력해 주세요.',
    rate:'요청이 너무 많아요. 잠시 후 다시 시도해 주세요.',error:'요청을 완료하지 못했어요. 다시 시도해 주세요.',
    turnstile:'보안 확인을 완료해 주세요.',unavailable:'지금은 댓글을 작성할 수 없어요.',
    nouns:['여우','고양이','토끼','부엉이','곰','사슴'],prefixes:['달빛','별가루','새벽','구름','은하','보랏빛']
  },
  en:{
    title:'Mongmong Dream Square',intro:'Share a dream from last night or a little luck from today.',
    write:'Write a story',all:'All',card:'Dream cards',story:'Free talk',total:'{n} stories in total',close:'Close',preview:'Preview dream card',expand:'Enlarge card',previous:'Previous',next:'Next',pages:'Story pages',comments:'Comments',cardTitle:'My dream card',
    latest:'Latest',popular:'Popular',nickname:'Nickname',message:'Your message for Dream Square',
    consent:'I agree that my nickname, comment, and attached card may be publicly visible.',
    imageSafety:'Attached cards may be sent to OpenAI for automated checks for personal information and harmful content.',
    privacy:'Leave out names, contact details, and anything that could identify someone. Check the contents of your card too.',
    submit:'Publish your story',published:'Your story is published.',pending:'This story needs a check before it appears.',empty:'No public stories yet.',
    more:'Load more',replies:'Replies',reply:'Write a reply',cancel:'Cancel reply',like:'Send a little luck',report:'Report',reason:'Report reason',
    privacyReason:'Personal information',abuse:'Harmful content',spam:'Spam',other:'Other',reported:'Report received.',
    remove:'Delete',removed:'Comment deleted.',confirm:'Delete this comment?',manage:'Manage comments from this device',
    attachment:'Attached dream card',cardReview:'Add a note if you like. You can also post the card on its own.',removeImage:'Remove card',filtered:'Enter a nickname and message without personal information.',
    rate:'Too many requests. Try again shortly.',error:'Could not complete the request. Try again.',
    turnstile:'Complete the security check.',unavailable:'Posting is currently unavailable.',
    nouns:['Fox','Cat','Rabbit','Owl','Bear','Deer'],prefixes:['Moonlit','Stardust','Dawn','Cloud','Galaxy','Lilac']
  }
};
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const storage='mongmongi.square-owned';
const readOwned=()=>{
  try {return JSON.parse(localStorage.getItem(storage))??{};}catch{return {};}
};
let owned=readOwned();
function saveOwned(){try{localStorage.setItem(storage,JSON.stringify(owned));}catch{}}
let bootstrapped;
async function send(action,input) {
  bootstrapped??=fetch('/api/context',{cache:'no-store'}).catch(()=>{});
  await bootstrapped;
  const post=()=>fetch('/api/dream-square?action='+action,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(input)
  });
  let response=await post();
  let data=await response.json();
  if(data.error==='session'){
    await fetch('/api/context',{cache:'no-store'});
    response=await post();
    data=await response.json();
  }
  if(!response.ok)throw Error(data.error);
  return data;
}
const root=document.querySelector('#dream-square');
let lang, text, avatar, sitekey, sort, filter, page, parent, image, generation=0, busy=false, loadVersion=0;
let posts=[];
const threadPages=new Map();
const query=selector=>root.querySelector(selector);
const api=(params)=>'/api/dream-square?'+new URLSearchParams(params);
const say=value=>{query('[data-square-status]').textContent=value;};
const errorText=error=>text[error.message]??text.error;
const button=(action,label,attributes='')=>`<button type="button" data-square-action="${action}" ${attributes}>${label}</button>`;

function mount() {
  const next=document.documentElement.lang==='en'?'en':'ko';
  if(next===lang)return;
  lang=next;
  text=copy[lang];
  generation++;
  loadVersion++;
  busy=false;
  sort='latest'; filter='all'; page=0; parent=null; image=null; posts=[]; sitekey=null;
  threadPages.clear();
  const index=crypto.getRandomValues(new Uint32Array(2));
  const animal=index[0]%text.nouns.length;
  avatar=Object.keys(animals)[animal];
  const alias=text.prefixes[index[1]%text.prefixes.length]+' '+text.nouns[animal];
  root.innerHTML=`<div class="square-inner">
    <header class="square-heading"><h2 id="dream-square-title">${text.title}</h2><p>${text.intro}</p></header>
    <div class="square-toolbar"><p data-square-total aria-live="polite"></p>
      ${button('write',`<span aria-hidden="true">✎</span> ${text.write}`,'class="square-write" aria-controls="square-composer" aria-expanded="false"')}
    </div>
    <div class="square-browse">
      <div class="square-filters" role="group" aria-label="${text.all}">
        ${['all','card','story'].map(key=>button('filter',text[key],`data-filter="${key}" aria-pressed="${key==='all'}"`)).join('')}
      </div>
      <select class="square-sort" aria-label="${text.latest} / ${text.popular}"><option value="latest">${text.latest}</option><option value="popular">${text.popular}</option></select>
    </div>
    <form class="square-composer" id="square-composer" hidden>
      <div class="square-compose-header"><h3>${text.write}</h3>${button('close-compose',text.close)}</div>
      <div class="square-author"><span aria-hidden="true">${animals[avatar]}</span><label>${text.nickname}<input name="nickname" maxlength="24" required value="${alias}"></label></div>
      <p class="square-replying" hidden><span data-square-replying></span>${button('cancel-reply',text.cancel)}</p>
      <label>${text.message}<textarea name="body" maxlength="500" rows="3" required></textarea></label>
      <div class="square-attachment" hidden><img alt="${text.attachment}">${button('remove-image',text.removeImage)}</div>
      <p class="square-note">${text.privacy}</p>
      <p class="square-note" data-square-image-safety hidden>${text.imageSafety}</p>
      <label class="square-consent"><input name="consent" type="checkbox" required><span>${text.consent}</span></label>
      <div data-square-turnstile hidden></div>
      <button class="square-submit" type="submit" disabled>${text.submit}</button>
    </form>
    <p class="square-status" data-square-status role="status"></p>
    <details class="square-owned"><summary>${text.manage}</summary><ul data-square-owned></ul></details>
    <div class="square-feed" data-square-feed aria-busy="true"></div>
    <nav class="square-pagination" aria-label="${text.pages}" hidden></nav>
    <dialog class="square-preview" aria-label="${text.preview}"><form method="dialog"><button>${text.close}</button></form><img alt="${text.attachment}"></dialog>
  </div>`;
  drawOwned();
  void loadPosts();
}

function drawOwned(){
  const ids=Object.entries(owned).filter(([,item])=>item?.lang===lang).map(([id])=>id);
  query('.square-owned').hidden=!ids.length;
  query('[data-square-owned]').innerHTML=ids.filter(id=>/^[0-9a-f-]{36}$/.test(id)).map(id=>
    `<li><time>${escape(new Date(owned[id].at).toLocaleString(lang))}</time>
      ${button('delete',text.remove,`data-id="${id}"`)}</li>`).join('');
}
function date(item){
  const time=Date.parse(item.posted_at);
  if(!Number.isFinite(time)) return Number.isFinite(Date.parse(item.created_at))?
    new Date(item.created_at).toLocaleDateString(lang,{timeZone:'UTC'}):'';
  const minutes=Math.max(0,Math.floor((Date.now()-time)/60_000));
  if(minutes===0)return lang==='ko'?'방금 전':'Just now';
  if(minutes<1440){
    const hours=minutes>=60;
    return new Intl.RelativeTimeFormat(lang,{style:'short'}).format(-Math.floor(minutes/(hours?60:1)),hours?'hour':'minute');
  }
  return new Intl.DateTimeFormat(lang,{dateStyle:'medium',timeStyle:'short'}).format(time);
}
function card(item,isReply=false){
  const id=escape(item.id);
  const avatarIcon=animals[item.avatar]??'🌙';
  const thread=threadPages.get(item.id);
  const [title,...lines]=String(item.body??'').split('\n');
  return `<article class="square-card${isReply?' square-reply':''}">
    <header><span class="square-avatar" aria-hidden="true">${avatarIcon}</span><div><strong>${escape(item.nickname)}</strong><time datetime="${escape(item.posted_at??item.created_at)}" title="${item.posted_at?escape(new Date(item.posted_at).toLocaleString(lang)): ''}">${date(item)}</time></div></header>
    ${item.body?`<p class="square-body">${lines.length?`<strong>${escape(title)}</strong>\n${escape(lines.join('\n').trimStart())}`:escape(title)}</p>`:''}
    ${item.image?button('preview',`<img class="square-card-thumbnail" src="${api({image:item.id})}" alt="" loading="lazy" decoding="async">
      <span class="square-card-caption"><strong>${text.cardTitle}</strong><small>${text.expand}</small></span>
      <span class="square-card-zoom" aria-hidden="true">⤢</span>`,
      `class="square-card-image" data-id="${id}" aria-label="${text.preview} · ${text.expand}"`):''}
    <div class="square-actions">
      ${button('like',`🍀 ${item.likes}`,`data-id="${id}" aria-pressed="${Boolean(item.liked)}" aria-label="${text.like} ${item.likes}"`)}
      ${isReply?'':button('reply',item.replies?text.reply:'♧ '+text.comments+' 0',`data-id="${id}"`)}
      ${!isReply&&item.replies?button('replies',`○ ${text.comments} ${item.replies}`,`data-id="${id}"`):''}
      ${item.mine||owned[item.id]?button('delete',text.remove,`data-id="${id}"`):
        `<details class="square-report"><summary>${text.report}</summary><label>${text.reason}
        <select><option value="privacy">${text.privacyReason}</option><option value="abuse">${text.abuse}</option><option value="spam">${text.spam}</option><option value="other">${text.other}</option></select></label>
        ${button('report',text.report,`data-id="${id}"`)}</details>`}
    </div>
    ${thread?`<div class="square-thread">${thread.items.map(reply=>card(reply,true)).join('')}
      ${thread.hasMore?button('more-replies',text.more,`data-id="${id}"`):''}</div>`:''}
  </article>`;
}

function drawPosts(){
  query('[data-square-feed]').innerHTML=posts.length ? posts.map(item=>card(item)).join('') : `<p class="square-empty">${text.empty}</p>`;
}

function updateFilterButtons(){
  for(const item of root.querySelectorAll('[data-filter]')) {
    item.setAttribute('aria-pressed',String(item.dataset.filter===filter));
  }
}

function pagination(data){
  const nav=query('.square-pagination');
  const size=data.pageSize||10;
  const last=Math.min(1000,Math.max(0,Math.ceil((data.filtered??posts.length)/size)-1));
  nav.hidden=last===0;
  const first=Math.max(0,Math.min(page-2,last-4));
  const navButton=(index,label,attrs='')=>button('page',label,`data-page="${index}" ${attrs}`);
  nav.innerHTML=navButton(page-1,'‹',`aria-label="${text.previous}" ${page===0?'disabled':''}`)+
    Array.from({length:Math.min(5,last+1)},(_,offset)=>{
      const index=first+offset;
      return navButton(index,index+1,index===page?'aria-current="page"':'');
    }).join('')+navButton(page+1,'›',`aria-label="${text.next}" ${page>=last?'disabled':''}`);
}

async function loadPosts(next=0){
  const version=++loadVersion;
  const feed=query('[data-square-feed]');
  feed.setAttribute('aria-busy','true');
  try {
    const response=await fetch(api({lang,sort,filter,page:next}),{cache:'no-store'});
    if(!response.ok)throw Error('error');
    const data=await response.json();
    if(version!==loadVersion)return;
    if(!data.items.length && next>0)return loadPosts(Math.min(next-1,Math.max(0,Math.ceil((data.filtered??0)/(data.pageSize||10))-1)));
    page=next;
    posts=data.items;
    threadPages.clear();
    sitekey=data.sitekey;
    query('.square-submit').disabled=!sitekey||busy;
    query('[data-square-total]').textContent=text.total.replace('{n}',new Intl.NumberFormat(lang).format(data.total??posts.length));
    pagination(data);
    drawPosts();
  }catch{
    if(version===loadVersion)say(text.error);
  }finally{if(version===loadVersion)feed.setAttribute('aria-busy','false');}
}

async function loadThread(id,append){
  const current=generation;
  const thread=threadPages.get(id);
  const next=append?(thread?.page??0)+1:0;
  const response=await fetch(api({lang,parent:id,sort:'latest',page:next}),{cache:'no-store'});
  if(!response.ok)throw Error('error');
  const data=await response.json();
  if(current!==generation)return;
  const previous=append?thread.items:[];
  const ids=new Set(previous.map(item=>item.id));
  threadPages.set(id,{page:next,hasMore:data.hasMore,items:[...previous,...data.items.filter(item=>!ids.has(item.id))]});
  drawPosts();
}

function setReply(id){
  parent=id;
  query('.square-replying').hidden=!id;
  query('[data-square-replying]').textContent=id ? text.reply+' · '+(posts.find(item=>item.id===id)?.nickname??'') : '';
  query('textarea').required=!image||Boolean(parent);
  if(id)showComposer();
}
function setImage(value){
  image=value;
  const element=query('.square-attachment');
  element.hidden=!value;
  query('[data-square-image-safety]').hidden=!value;
  query('textarea').placeholder=value?text.cardReview:'';
  query('textarea').required=!value||Boolean(parent);
  if(value)element.querySelector('img').src='data:image/png;base64,'+value;
  else element.querySelector('img').removeAttribute('src');
}

function showComposer(){
  const form=query('.square-composer');
  form.hidden=false;
  query('[data-square-action="write"]').setAttribute('aria-expanded','true');
  requestAnimationFrame(()=>{
    if(form.hidden || root.hidden)return;
    form.scrollIntoView({block:'start'});
    form.elements.body.focus({preventScroll:true});
  });
}

function closeComposer(){
  query('.square-composer').hidden=true;
  query('[data-square-action="write"]').setAttribute('aria-expanded','false');
}

if(root){
  if(!root.hidden)mount();
  document.addEventListener('mongmong:square-view',mount);
  root.addEventListener('change',event=>{
    if(!event.target.matches('.square-sort'))return;
    sort=event.target.value;
    void loadPosts();
  });
  root.addEventListener('close',event=>{
    if(event.target.matches('.square-preview'))event.target.querySelector('img').removeAttribute('src');
  },true);
  document.addEventListener('mongmong:square-card',event=>{
    const value=event.detail?.image;
    if(typeof value!=='string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(value) || value.length>squareCardMaxEncodedBytes)return;
    if(root.hidden)document.dispatchEvent(new CustomEvent('mongmong:square-open'));
    if(root.hidden)return;
    mount();
    if(busy)return;
    event.preventDefault();
    setReply(null);
    query('.square-composer').elements.body.value='';
    query('.square-composer').elements.consent.checked=false;
    setImage(value);
    showComposer();
  });
  root.addEventListener('submit',async event=>{
    if(!event.target.matches('.square-composer'))return;
    event.preventDefault();
    if(!sitekey || busy)return;
    const current=generation;
    const form=event.target;
    const fields=new FormData(form);
    const input={lang,parent,avatar,nickname:fields.get('nickname'),body:String(fields.get('body')??'').trim(),
      consent:fields.get('consent')==='on',imageScanConsent:Boolean(image),image};
    if(!input.consent)return;
    busy=true;
    query('.square-submit').disabled=true;
    try{
      input.token=await turnstileToken(sitekey,'dream_square_post',query('[data-square-turnstile]'));
      if(current!==generation)return;
      const result=await send('post',input);
      owned[result.id]={code:result.deleteCode,lang:input.lang,at:new Date().toISOString()};
      saveOwned();
      if(current!==generation)return;
      form.elements.body.value='';
      form.elements.consent.checked=false;
      setReply(null);setImage(null);drawOwned();closeComposer();
      if(result.status==='public' && result.item){
        if(input.parent){
          const thread=threadPages.get(input.parent);
          threadPages.set(input.parent,{page:thread?.page??0,items:[result.item,...(thread?.items??[])],hasMore:thread?.hasMore??false});
          const item=posts.find(item=>item.id===input.parent);
          if(item)item.replies++;
          drawPosts();
          void loadThread(input.parent,false).catch(()=>{});
        }else{
          sort='latest';
          filter='all';
          query('.square-sort').value=sort;
          updateFilterButtons();
          void loadPosts();
        }
        say(text.published);
      }else say(text.pending);
    }catch(error){if(current===generation)say(errorText(error));}
    finally{
      if(current===generation){busy=false;query('.square-submit').disabled=!sitekey;}
    }
  });
  root.addEventListener('click',async event=>{
    const control=event.target.closest('[data-square-action]');
    if(!control || control.disabled)return;
    const {squareAction:action,id}=control.dataset;
    const current=generation;
    control.disabled=true;
    try{
      if(action==='filter'){
        filter=control.dataset.filter;
        updateFilterButtons();
        await loadPosts();
      }else if(action==='page'){
        const next=Number(control.dataset.page);
        if(next!==page){await loadPosts(next);query('[aria-current="page"]')?.focus();}
      }else if(action==='write'){setReply(null);showComposer();}
      else if(action==='close-compose'){closeComposer();query('[data-square-action="write"]').focus();}
      else if(action==='reply'){setImage(null);setReply(id);query('.square-composer').elements.consent.checked=false;}
      else if(action==='cancel-reply')setReply(null);
      else if(action==='remove-image')setImage(null);
      else if(action==='preview'){
        const dialog=query('.square-preview');
        dialog.querySelector('img').src=api({image:id});
        dialog.showModal();
      }
      else if(action==='replies'||action==='more-replies')await loadThread(id,action==='more-replies');
      else if(action==='like'){
        const result=await send(action,{id,set:control.getAttribute('aria-pressed')!=='true'});
        if(current!==generation)return;
        const item=[...posts,...[...threadPages.values()].flatMap(thread=>thread.items)].find(item=>item.id===id);
        if(item)Object.assign(item,result);
        drawPosts();
      }else if(action==='report'){
        await send(action,{id,reason:control.closest('details').querySelector('select').value});
        if(current===generation){control.closest('details').open=false;say(text.reported);}
      }else if(action==='delete' && confirm(text.confirm)){
        await send(action,{id,code:owned[id]?.code});
        delete owned[id];
        saveOwned();
        if(current!==generation)return;
        posts=posts.filter(item=>item.id!==id);
        threadPages.delete(id);
        for(const thread of threadPages.values())thread.items=thread.items.filter(item=>item.id!==id);
        drawOwned();drawPosts();say(text.removed);
        void loadPosts(page);
      }
    }catch(error){if(current===generation)say(errorText(error));}
    finally{control.disabled=false;}
  });
}
