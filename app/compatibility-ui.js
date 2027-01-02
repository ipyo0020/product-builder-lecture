import {SearchSunLongitude} from './saju-vendor/astronomy.js';
import KoreanLunarCalendar from './saju-vendor/korean-lunar-calendar.js';
import {createSajuEngine} from './saju-engine.js';
import {setLocalZone} from './saju-timezones.js';
import {compatibilityReading,KINDS} from './compatibility-engine.js';
import {COMPAT_SESSION_KEY as KEY,recentCompatibility,saveCompatibility,removeCompatibility} from './compatibility-history.js';
import {localizedError} from './saju-common.js';
import './saju-navigation.js';
const engine=createSajuEngine({SearchSunLongitude,KoreanLunarCalendar});
const lang=document.documentElement.lang==='en'?'en':'ko',en=lang==='en',t=(a,b)=>en?b:a,base='/'+lang+'/saju/compatibility/';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clear=()=>{try{sessionStorage.removeItem(KEY);}catch{}};
const readRecord=s=>({createdAt:s.createdAt,kind:s.kind,people:s.people});
if($('compat-form')){
 const form=$('compat-form'),loader=$('compat-loader'),hero=document.querySelector('.saju-hero'),editorial=document.querySelector('.saju-editorial'),tabs=document.querySelector('.reading-tabs');
 let timer=null,busy=false;
 const selected=name=>form.querySelector(`input[name="${name}"]:checked`)?.value??'';
 const update=id=>{
  const lunar=selected(id+'-calendar')==='lunar';
  $(id+'-leap-label').hidden=!lunar;
  if(!lunar)$(id+'-leap').checked=false;
  const unknown=$(id+'-unknown').checked;$(id+'-time').disabled=unknown;$(id+'-time').required=!unknown;
 };
 for(const id of ['person-a','person-b']){
  if(en)setLocalZone($(id+'-zone'));
  $(id+'-date').addEventListener('input',e=>{
   const v=e.target.value.replace(/\D/g,'').slice(0,8);
   e.target.value=[v.slice(0,4),v.slice(4,6),v.slice(6,8)].filter(Boolean).join('-');
  });
  update(id);
 }
 form.addEventListener('change',()=>['person-a','person-b'].forEach(update));
 const readPerson=id=>{
  const match=/^(\d{4})-?(\d{2})-?(\d{2})$/.exec($(id+'-date').value);
  if(!match)throw Error('생년월일을 8자리로 입력해 주세요.');
  const [year,month,day]=match.slice(1).map(Number);
  const [hour,minute]=$(id+'-unknown').checked?[null,null]:$(id+'-time').value.split(':').map(Number);
  return {name:$(id+'-name').value.trim().slice(0,24),year,month,day,hour,minute,calendar:selected(id+'-calendar'),leap:$(id+'-leap').checked,zone:$(id+'-zone').value,direction:''};
 };
 const reset=()=>{if(timer!==null)clearTimeout(timer);timer=null;busy=false;loader.hidden=true;for(const e of [form,hero,editorial,tabs])if(e)e.hidden=false;};
 window.addEventListener('pagehide',()=>{if(timer!==null)clearTimeout(timer);});
 window.addEventListener('pageshow',e=>{if(e.persisted)reset();});
 form.addEventListener('submit',event=>{
  event.preventDefault();if(busy)return;
  const error=$('compat-error');error.hidden=true;
  try{
   const kind=selected('compat-kind');if(!KINDS.includes(kind))throw Error('Choose a relationship type.');
   const people=[];
   for(const [i,id] of ['person-a','person-b'].entries()){
    try{const input=readPerson(id);engine.reading(input);people.push(input);}
    catch(err){error.textContent=(i===0?t('나의 정보: ','Your details: '):t('상대방 정보: ','Their details: '))+localizedError(err,lang);error.hidden=false;return;}
   }
   const createdAt=Date.now(),stored={createdAt,kind,people,expires:createdAt+3600000};
   try{sessionStorage.setItem(KEY,JSON.stringify(stored));}
   catch{throw Error('이 브라우저의 세션 저장소를 사용할 수 없어요. 브라우저 설정을 확인해 주세요.');}
   busy=true;for(const e of [form,hero,editorial,tabs])if(e)e.hidden=true;
   loader.hidden=false;window.scrollTo(0,0);
   timer=setTimeout(()=>{try{sessionStorage.setItem(KEY,JSON.stringify({...stored,introSeen:true}));}catch{}location.assign(base+'result/');},2200);
  }catch(err){error.textContent=localizedError(err,lang);error.hidden=false;}
 });
 form.dataset.ready='true';form.querySelector('button[type=submit]').disabled=false;
}

function wrapText(ctx,text,maxWidth){
 const words=en?text.split(/\s+/):Array.from(text),lines=[];let line='';
 for(const word of words){const next=line+(en&&line?' ':'')+word;if(ctx.measureText(next).width>maxWidth&&line){lines.push(line.trim());line=word;}else line=next;}
 if(line)lines.push(line.trim());return lines;
}
async function cardBlob(result){
 try{await document.fonts?.ready;}catch{}
 const canvas=document.createElement('canvas');canvas.width=900;canvas.height=1100;
 const c=canvas.getContext('2d');if(!c)throw Error('canvas');
 c.fillStyle='#f5effa';c.fillRect(0,0,900,1100);c.fillStyle='#fff';c.fillRect(32,32,836,1036);
 c.textAlign='center';c.fillStyle='#6447b0';c.font='700 29px system-ui, sans-serif';c.fillText('MONGMONG AI',450,105);
 c.fillStyle='#292344';c.font='700 37px system-ui, sans-serif';
 wrapText(c,result.label,770).slice(0,2).forEach((s,i)=>c.fillText(s,450,170+i*43));
 c.font='800 116px system-ui, sans-serif';c.fillStyle='#6447b0';c.fillText(String(result.score),450,320);
 c.font='500 26px system-ui, sans-serif';c.fillStyle='#666077';c.fillText(t('전통 사주 상징 참고 점수 / 100','Traditional symbolic score / 100'),450,367);
 c.textAlign='left';
 result.axes.forEach((a,i)=>{const y=430+i*94;c.fillStyle='#292344';c.font='700 28px system-ui, sans-serif';c.fillText(a.label,78,y,665);c.textAlign='right';c.fillText(String(a.score),822,y);c.textAlign='left';c.fillStyle='#eee7fa';c.fillRect(78,y+17,744,14);c.fillStyle='#9675d2';c.fillRect(78,y+17,744*a.score/100,14);});
 c.textAlign='center';c.font='700 28px system-ui, sans-serif';c.fillStyle='#292344';
 wrapText(c,result.headline,750).slice(0,2).forEach((s,i)=>c.fillText(s,450,933+i*34));
 c.font='500 23px system-ui, sans-serif';c.fillStyle='#666077';c.fillText(t('오락·자기 성찰용 · 실제 관계 평가가 아니에요','For reflection and fun, not a relationship test'),450,1010,775);
 c.font='700 24px system-ui, sans-serif';c.fillText('mongmongai.com',450,1048);
 return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('image')), 'image/png'));
}
function setupShare(result){
 const status=$('compat-share-status');let blobPromise=cardBlob(result).catch(()=>null);
 async function file(){const blob=await blobPromise;if(!blob)throw Error('image');return new File([blob],'mongmong-compatibility.png',{type:'image/png'});}
 function download(f){const url=URL.createObjectURL(f),a=document.createElement('a');a.href=url;a.download=f.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);}
 $('compat-download').addEventListener('click',async()=>{try{download(await file());status.textContent=t('이미지를 저장했어요.','Image saved.');}catch{status.textContent=t('이미지를 만들지 못했어요.','Could not create the image.');}});
 $('compat-share').addEventListener('click',async()=>{try{
  const f=await file();
  if(navigator.canShare?.({files:[f]})&&navigator.share){await navigator.share({files:[f],title:result.label});status.textContent=t('공유를 완료했어요.','Shared.');}
  else{download(f);status.textContent=t('이 브라우저에서는 이미지를 저장해 공유할 수 있어요.','Native sharing is unavailable; the card was downloaded.');}
 }catch(e){status.textContent=e?.name==='AbortError'?t('공유를 취소했어요.','Sharing canceled.'):t('공유하지 못했어요. 이미지 저장을 이용해 주세요.','Could not share. Try Save image.');}});
}
if($('compat-result')){
 const region=$('compat-result'),loader=$('compat-loader'),actions=$('compat-actions');
 const unavailable=()=>{clear();loader.hidden=true;region.setAttribute('aria-busy','false');$('compat-subtitle').textContent=t('열 수 있는 궁합 정보가 없어요.','No compatibility reading is available in this tab.');region.innerHTML=`<article><p>${t('내 기록에서 저장된 결과를 열거나 다시 궁합을 확인해 주세요.','Open a saved reading or calculate a new pair.')}</p><a class="article-cta" href="${base}">${t('궁합 보기','Read compatibility')}</a> · <a href="/${lang}/#records">${t('내 기록','My readings')}</a></article>`;};
 const render=stored=>{
  if(stored.expires<Date.now()||stored.recordId&&!recentCompatibility().some(x=>x.createdAt===stored.recordId))throw Error('expired');
  const people=stored.people,readings=people.map(v=>engine.reading(v,new Date(stored.createdAt)));
  const result=compatibilityReading(readings[0],readings[1],stored.kind,lang);
  const names=people.map((v,i)=>v.name||t(i===0?'나':'상대방',i===0?'You':'Other person'));
  $('compat-title').textContent=result.label;$('compat-subtitle').textContent=names.join(' · ');
  const profile=(v,i)=>`<div class="compat-profile"><small>${esc(names[i])} · ${esc(readings[i].date)} · ${esc(readings[i].zone)}</small><strong class="compat-pillar">${v.han} · ${v.symbol}</strong><small>${v.polarity}</small><h3>${v.title}</h3><p>${t('좋아할 수 있는 것','Possible preferences')}: ${v.preference}</p><p>${t('관계에서의 좋은 점','Symbolic strength')}: ${v.gift}</p><p>${t('조심해 볼 점','Possible friction')}: ${v.friction}</p><p>${t('해 보면 좋은 대화','A useful conversation')}: ${v.ask}</p></div>`;
  region.innerHTML=`<section class="compat-score"><h2>${result.headline}</h2><div class="compat-score-number">${result.score}<small>${t(' 점 / 100',' / 100')}</small></div><p class="saju-note">${t('몽몽이의 전통 상징 참고 점수 · 실제 관계 평가가 아니에요.','Mongmong’s symbolic score · not a validated relationship test.')}</p><div class="compat-bars">${result.axes.map(a=>`<div class="compat-bar"><span>${a.label}</span><span>${a.score}${t('점','')}</span><div class="compat-track" role="meter" aria-label="${a.label}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${a.score}"><div style="width:${a.score}%"></div></div></div>`).join('')}</div><p class="saju-note">${result.quality}</p></section>
  <section class="compat-result-card"><h2>${t('두 사람은 어떤 성향일까요?','Two symbolic personality stories')}</h2><div class="compat-profiles">${result.traits.map(profile).join('')}</div></section>
  <section class="compat-result-card"><h2>${t('몽몽이가 읽은 두 사람의 관계','Mongmong’s reading of your connection')}</h2><p>${result.context}</p><p>${result.story}</p><h3>${t('서로에게 마음이 향하는 방식','How you may connect')}</h3><p>${result.conversation}</p><h3>${t('다름을 조율하는 방법','Working through differences')}</h3><p>${result.conflict}</p></section>
  <section class="compat-result-card"><h2>${t('둘이 함께 해 보면 좋은 일','Things to try together')}</h2><ol>${result.axes.map(a=>`<li><strong>${a.label}</strong>${a.tip}</li>`).join('')}</ol></section>
  <section class="compat-result-card"><h2>${t('궁합 풀이의 근거','Basis of the reading')}</h2><p>${result.elementRelation}</p><p>${result.branchRelation}</p><details><summary>${t('점수 계산 방식','How the scores are calculated')}</summary><p>${result.evidence}</p></details><p class="saju-note">${t('사주 궁합은 전통 문화에 기반한 재미와 자기 성찰용 풀이입니다. 실제 사람의 성격, 결혼의 성공, 사업 결과를 예측하지 않으며 중요한 결정을 대신할 수 없어요.','A cultural tool for fun and reflection. It cannot establish real personality, predict marriage or business outcomes, or substitute for important decisions.')}</p></section>`;
  const saved=Boolean(stored.recordId)||saveCompatibility(readRecord(stored));
  $('compat-save-status').textContent=saved?t('내 기록에 저장됐어요.','Saved under My readings.'):t('이 브라우저에 기록을 저장하지 못했어요. 현재 탭에서만 확인할 수 있어요.','Could not save the reading. You can still view it in this tab.');
  try{sessionStorage.setItem(KEY,JSON.stringify({...stored,...(saved?{recordId:stored.createdAt}:{}),revealed:true}));}catch{}
  loader.hidden=true;region.setAttribute('aria-busy','false');actions.hidden=false;
  $('compat-delete').addEventListener('click',()=>{if(saved&&!removeCompatibility(stored.createdAt)){$('compat-save-status').textContent=t('기록을 삭제하지 못했어요.','Could not delete the reading.');return;}clear();location.replace(base);});
  $('compat-restart').addEventListener('click',clear);
  setupShare(result);
 };
 try{const stored=JSON.parse(sessionStorage.getItem(KEY)??'null');if(!stored?.people||!KINDS.includes(stored.kind)||!Number.isFinite(stored.createdAt)||stored.expires<Date.now())throw Error('expired');
  // An initial calculation plays the loader on the form. Saved readings reopen immediately.
  if(stored.introSeen||stored.revealed)render(stored);else{loader.hidden=false;setTimeout(()=>{try{render(stored);}catch{unavailable();}},2200);}
 }catch{unavailable();}
}
