import {SearchSunLongitude} from './saju-vendor/astronomy.js';
import KoreanLunarCalendar from './saju-vendor/korean-lunar-calendar.js';
import {createSajuEngine,STEMS,STEM_HAN,BRANCHES,BRANCH_HAN,ELEMENTS,tenGod,kstParts} from './saju-engine.js';
import {futureLife,ageDate} from './saju-life.js';
import {GODS,natalProfile} from './saju-insights.js';
import {personalPeriodProfile} from './saju-period.js';
import {sajuStory} from './saju-story.js';

const engine=createSajuEngine({SearchSunLongitude,KoreanLunarCalendar});
import {SAJU_SESSION_KEY as KEY,recentSaju,saveSajuRecord,removeSajuRecord} from './saju-history.js';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
import './saju-navigation.js';
import {setLocalZone} from './saju-timezones.js';
import {localizedError} from './saju-common.js';
import {renderEnglishSaju} from './saju-en-render.js';
const lang=document.documentElement.lang==='en'?'en':'ko',en=lang==='en',t=(a,b)=>en?b:a,base='/'+lang+'/saju/';
const form=$('saju-form');
if(form){
  const date=$('saju-date'), time=$('saju-time'), unknown=$('saju-unknown'), leap=$('saju-leap');
  const intro=$('saju-loader');
  const layout=[document.querySelector('.reading-tabs'),document.querySelector('.saju-hero'),form.closest('article'),document.querySelector('.saju-editorial')].filter(Boolean);
  if(en)setLocalZone($('saju-zone'));
  let introTimer=null, submitting=false;
  const resetIntro=()=>{
    if(introTimer!==null)clearTimeout(introTimer);
    introTimer=null;submitting=false;intro.hidden=true;
    layout.forEach(el=>{el.hidden=false;});
  };
  // The browser may restore this page from its back/forward cache.
  window.addEventListener('pageshow',event=>{if(event.persisted)resetIntro();});
  window.addEventListener('pagehide',()=>{if(introTimer!==null)clearTimeout(introTimer);});
  const selected=name=>form.querySelector(`[name="${name}"]:checked`)?.value??'';
  function update(){
    const lunar=selected('calendar')==='lunar';
    $('saju-leap-label').hidden=!lunar;
    if(!lunar)leap.checked=false;
    time.disabled=unknown.checked;time.required=!unknown.checked;
  }
  form.addEventListener('change',update);
  update();
  date.addEventListener('input',()=>{
    const digits=date.value.replace(/\D/g,'').slice(0,8);
    date.value=[digits.slice(0,4),digits.slice(4,6),digits.slice(6,8)].filter(Boolean).join('-');
  });
  form.addEventListener('submit',event=>{
    event.preventDefault();
    if(submitting)return;
    const error=$('saju-error');
    error.hidden=true;
    try{
      const match=/^(\d{4})-?(\d{2})-?(\d{2})$/.exec(date.value);
      if(!match)throw Error('생년월일을 8자리로 입력해 주세요.');
      const [year,month,day]=match.slice(1).map(Number);
      const [hour,minute]=unknown.checked?[null,null]:time.value.split(':').map(Number);
      const input={name:$('saju-name').value.trim().slice(0,24),year,month,day,hour,minute,calendar:selected('calendar'),leap:leap.checked,direction:selected('direction'),zone:$('saju-zone')?.value??'Asia/Seoul'};
      engine.reading(input);
      const createdAt=Date.now();
      const stored={input,createdAt,expires:createdAt+3600000};
      try{sessionStorage.setItem(KEY,JSON.stringify(stored));}
      catch{throw Error('이 브라우저의 세션 저장소를 사용할 수 없어요. 브라우저 설정을 확인해 주세요.');}
      submitting=true;
      layout.forEach(el=>{el.hidden=true;});
      intro.hidden=false;
      window.scrollTo(0,0);
      introTimer=setTimeout(()=>{
        // The presentation has already played on the form route.
        try{sessionStorage.setItem(KEY,JSON.stringify({...stored,introSeen:true}));}catch{}
        location.assign(base+'result/');
      },2200);
    }catch(e){error.textContent=localizedError(e,lang);error.hidden=false;}
  });
  // Keep submission disabled until all input and submit handlers are installed.
  form.dataset.ready='true';
  form.querySelector('button[type=submit]').disabled=false;
}
const safePillar=(p)=>p?`${p.han} · ${p.label}`:'미상';
function cell(p,day,idx,r) {
  if(!p)return '<div class="saju-pillar"><span>시주</span><strong>—</strong><p>시간 모름</p></div>';
  const label=['연주','월주','일주','시주'][idx];
  if(r.alternatives&&idx<2){
    const key=idx===0?'year':'month';
    const a=r.alternatives.before[key],b=r.alternatives.after[key];
    return `<div class="saju-pillar"><span>${label}</span><strong>${a.han}</strong><small>또는</small><strong>${b.han}</strong><p>절입일 · 시간 필요</p></div>`;
  }
  return `<div class="saju-pillar ${idx===2?'day-master':''}"><span>${label}</span><small>${idx===2?'일간(나)':tenGod(day,p.stem)}</small><strong class="element-${p.stemElement}">${STEM_HAN[p.stem]}</strong><small>${STEMS[p.stem]} · ${ELEMENTS[p.stemElement]}</small><strong class="element-${p.branchElement}">${BRANCH_HAN[p.branch]}</strong><small>${BRANCHES[p.branch]} · ${ELEMENTS[p.branchElement]}</small><p>지장간<br>${p.hidden.map(s=>STEM_HAN[s]+tenGod(day,s)).join(' · ')}</p></div>`;
}
function section(title,content){return `<section class="saju-section"><h2>${title}</h2>${content}</section>`;}
const ageMonth=(r,age)=>{const d=ageDate(r,age);return `${d.year}년 ${d.month}월`;};
const dateText=value=>{const [y,m,d]=value.split('-').map(Number);return `${y}년 ${m}월 ${d}일`;};
function fields(p,includeAction=true){
  return `<dl class="saju-detail-fields"><div><dt>${p.workLabel}</dt><dd>${p.work}</dd></div><div><dt>${p.moneyLabel}</dt><dd>${p.money}</dd></div><div><dt>${p.relationLabel}</dt><dd>${p.relation}</dd></div><div><dt>조심하면 좋은 점</dt><dd>${p.watch}</dd></div>${includeAction?`<div><dt>해 보면 좋은 일</dt><dd>${p.action}</dd></div>`:''}</dl>`;
}
function personalNote(v,title='내 사주와 함께 읽기'){
  return `<div class="saju-personal-period"><strong>${title}</strong>${v.personal.map(p=>`<p>${p}</p>`).join('')}</div>`;
}
function renderLife(r){
  const stages=futureLife(r);
  const ageRange=s=>s.phase==='current'?`만 ${r.ageYears}세부터${s.end===null?'':' ~ '+(s.end-1)+'세'}`:s.end===null?`만 ${s.start}세 이상`:`만 ${s.start}~${s.end-1}세`;
  const dates=s=>s.phase==='current'?`현재(${dateText(r.today)})${s.end===null?' 이후':' ~ '+ageMonth(r,s.end)+' 전까지'}`:`${ageMonth(r,s.start)}${s.end===null?' 이후':' ~ '+ageMonth(r,s.end)+' 전까지'}`;
  return `<div class="saju-highlight life-now"><small>생년월일 기준 · 현재 만 ${r.ageYears}세</small><h3>지금부터 시작하는 ${stages[0].title}</h3><p>이미 지나간 시기는 제외하고, 오늘부터 앞으로의 생애 흐름을 살펴봅니다.</p></div>
    <p class="saju-life-intro">몽몽이가 나이별로 나누어 읽어 드려요. 약 10년마다 바뀌는 운세(대운)는 오늘 이후의 기간만 보여드려요. 바뀌는 날짜는 대략적인 계산이에요.</p>
    ${!r.luck?'<p class="saju-note">태어난 시간이나 대운 방향이 없거나 계절이 바뀌는 때와 가까우면 10년 운세를 정확하게 계산하기 어려워요. 이 경우 확인할 수 있는 사주 글자와 해마다·달마다의 운세만 읽어 드려요.</p>':''}
    <ol class="saju-life-list">${stages.map(s=>`<li class="saju-life-stage ${s.phase==='current'?'life-current':''}" data-stage="${s.id}" data-from-age="${s.fromAge}"${s.phase==='current'?' aria-current="step"':''}>
      <div class="life-stage-head"><div><small>${ageRange(s)}</small><h3>${s.title}</h3></div><span class="life-phase">${s.phase==='current'?'현재 시기':'앞으로의 시기'}</span></div>
      <p class="life-calendar">${dates(s)}</p>
      <strong class="life-topic">${s.topic}</strong>
      <p>${s.context}</p>
      ${s.pillar?`<p class="life-source">${s.pillar.label} ${s.pillar.han} · ${s.pillar.basis} ${s.pillar.god} · ${GODS[s.pillar.god].title}</p>`:`<p class="life-source">${s.unresolved}</p>`}
      <p>${s.interpretation}</p>
      <p>${s.focus[0]} ${s.focus[1]}</p>
      ${s.periods.length?`<div class="life-periods"><h4>이 시기의 10년 운세 (대운)</h4>${s.periods.map((p,i)=>{
        const v=personalPeriodProfile(r,p.pillar,{kind:'decade',age:Math.floor(p.fromAge)});
        return `<details class="life-period${p.active?' active-period':''}"${p.active||(i===0&&p.age>=s.start)?' open':''}><summary><small>${p.active?'현재부터':ageMonth(r,p.fromAge)} ~ ${ageMonth(r,p.toAge)} 전까지</small><strong>${v.keywords}</strong><span>${safePillar(p.pillar)} · ${p.god} / ${v.branchGod} ${p.active?'· 현재 대운':''}</span><span>전체 대운: 약 ${ageMonth(r,p.age)} ~ ${ageMonth(r,p.endAge)} 전까지</span></summary><p>${v.description}</p>${personalNote(v)}${fields(v,false)}</details>`;
      }).join('')}</div>`:''}
      ${s.beforeFirst?'<p class="saju-note">첫 10년 운세가 시작하기 전에는 태어날 때의 사주 글자를 중심으로 읽어요.</p>':''}
      ${s.beyondLast?'<p class="saju-note">10년 운세 계산이 끝난 뒤에는 태어날 때의 사주 글자만 참고해요. 수명이나 앞으로 어떤 일이 일어날지는 알 수 없어요.</p>':''}
      </li>`).join('')}</ol>`;
}
function renderStory(story,profile) {
  return `<div id="saju-natal" class="saju-story">
    <div class="saju-story-hero">
      <small>${story.symbol}</small><h3>${story.title}</h3><p>${story.intro}</p>
      <p class="saju-story-note">몽몽이가 옛 사주풀이를 바탕으로 읽어 본 이야기예요. 실제 성격이나 어린 시절을 알아맞히는 검사는 아니니, 내 경험과 비교하며 재미있게 읽어 주세요.</p>
    </div>
    <div class="saju-story-chapters">${story.chapters.map(c=>`<article class="saju-story-chapter" data-story="${c.id}"><h3>${c.title}</h3>${c.paragraphs.filter(Boolean).map(p=>`<p>${p}</p>`).join('')}${c.likes?.length?`<div class="story-likes"><strong>잘 맞을 수 있는 경험</strong><ul>${c.likes.map(v=>`<li>${v}</li>`).join('')}</ul>${c.hobbies?.length?`<strong class="story-hobby-label">잘 맞을 수 있는 취미</strong><ul>${c.hobbies.map(v=>`<li>${v}</li>`).join('')}</ul>`:''}</div>`:''}<details class="story-basis"><summary>풀이의 근거</summary><p>${c.basis}</p></details></article>`).join('')}</div>
    <details class="story-method"><summary>내 사주 글자를 더 자세히 보고 싶다면</summary><p>${profile.summary}</p><h4>강점으로 읽는 부분</h4><p>${profile.strengths}</p><h4>균형을 잡는 방법</h4><p>${profile.caution}</p></details>
  </div>`;
}
function period(t){const d=kstParts(t.time);return `${d.month}/${d.day}`;}
function render(input,r){
  const day=r.chart[2], profile=natalProfile(r), story=sajuStory(r);
  const total=r.counts.reduce((a,b)=>a+b,0);
  const activeSolar=r.currentSolar;
  const annual=personalPeriodProfile(r,r.annual,{kind:'annual'});
  const currentAnnual=personalPeriodProfile(r,activeSolar.year,{kind:'annual'});
  const currentMonth=personalPeriodProfile(r,activeSolar.month,{kind:'monthly'});
  const beforeSpring=activeSolar.zodiacYear!==r.currentYear;
  $('saju-result-title').textContent=(input.name?input.name+'님의':'나의')+' 사주 결과';
  $('saju-result-subtitle').textContent=`양력 ${r.date} · 음력 ${r.lunarDate}${r.lunar.intercalation?' (윤달)':''} · ${r.known?String(input.hour).padStart(2,'0')+':'+String(input.minute).padStart(2,'0'):'출생시각 모름'} · ${r.zone==='Asia/Seoul'?'한국 표준시':r.zone} · 만 ${r.ageYears}세`;
  const warning=r.ambiguousTime&&!r.alternatives?'시간대 변경으로 같은 현지 시각이 두 번 존재하여 더 이른 시각으로 계산했어요.':r.alternatives?'출생일에 절입이 있어 연주·월주가 달라질 수 있습니다. 오행 분포에서는 두 기둥을 제외했어요. 시간을 알게 되면 다시 계산해 주세요.':r.nearby.length?'입력한 시간이 계절이 바뀌는 시각과 2분 이내로 가까워요. 아주 작은 시간 차이로 태어난 해·달의 글자가 달라질 수 있어 그 부분의 풀이와 오행 개수는 제외했어요.':'';
  const countList=r.counts.map((n,i)=>`<div class="element-row"><span class="element-${i}">${ELEMENTS[i]}</span><div class="element-track"><div class="element-fill element-bg-${i}" style="width:${total?100*n/total:0}%"></div></div><strong>${n}<small>/${total}</small></strong></div>`).join('');
  const months=r.months.map(t=>{const v=personalPeriodProfile(r,t.pillar,{kind:'monthly'});const active=t.time===activeSolar.term.time;return `<details class="saju-month"${active?' open':''}><summary><span>${t.month}월 <small>${t.name} ${period(t)}부터${active?' · 현재':''}</small></span><strong>${v.title}</strong></summary><p class="life-source">${safePillar(t.pillar)} · ${v.god} / ${v.branchGod}</p><p>${v.description}</p>${personalNote(v,'나에게 맞춰 읽는 이번 달')}${fields(v)}</details>`;}).join('');
  const luck=r.luck?`<p>${r.luck.forward?'순행':'역행'} · 첫 10년 운세는 약 만 ${r.luck.age.toFixed(1)}세에 시작해요. 나이와 달은 대략적인 계산이에요.</p><div class="saju-luck">${r.luck.periods.map(p=>{const active=p.age<=r.ageExact&&r.ageExact<p.age+10;return `<div class="${active?'luck-active':''}"><small>약 ${p.age.toFixed(1)}세${active?' · 현재':''}</small><strong>${p.pillar.han}</strong><span>${p.pillar.label} · ${tenGod(day.stem,p.pillar.stem)}</span></div>`;}).join('')}</div>`:'<p>출생시각과 전통 대운 방향 선택이 있어야 대운을 계산합니다. 절기 경계에서는 정확한 출생시각 확인 후 다시 계산해 주세요.</p>';
  const quickNav='<nav class="saju-result-nav" aria-label="사주 결과 바로가기"><a href="#saju-natal">나의 이야기</a><a href="#saju-life">평생운</a><a href="#saju-annual">올해 운세</a><a href="#saju-monthly">월별 운세</a><a href="#saju-chart">만세력</a></nav>';
  $('saju-result').innerHTML=quickNav+
    section('몽몽이가 읽은 나의 이야기',renderStory(story,profile))+
    section('나의 분야별 사주',`<div class="saju-insights">${profile.cards.map(c=>`<div><h3>${c.title}</h3><p>${c.body}</p><details class="story-basis"><summary>풀이의 근거</summary><p>${c.basis}</p></details></div>`).join('')}</div>`)+
    section('평생운 · 지금부터의 인생 흐름',`<div id="saju-life">${renderLife(r)}</div>`)+
    section(r.currentYear+'년 올해의 운세',`<div id="saju-annual"><div class="saju-highlight"><small>${r.annual.han} · ${r.annual.label}년 · ${annual.god} / ${annual.branchGod}</small><h3>${annual.keywords}</h3><p>${annual.description}</p></div>${personalNote(annual,'올해 내 사주와 연결되는 이야기')}${fields(annual)}${beforeSpring?`<div class="saju-current-period"><strong>사주에서는 아직 ${activeSolar.zodiacYear}년 운세</strong><p>${currentAnnual.keywords}. ${currentAnnual.action}</p><p>올해 사주 운세는 봄의 시작인 입춘(${period(r.months[1])})부터 읽어요.</p></div>`:'<p class="saju-note">사주에서는 봄의 시작인 입춘부터 다음 해 입춘까지를 한 해로 읽어요.</p>'}</div>`)+
    section(r.currentYear+'년 월별 운세',`<div id="saju-monthly"><div class="saju-current-period"><strong>지금 읽는 달의 운세 · ${safePillar(activeSolar.month)}</strong><p>${activeSolar.term.name}부터 이어지는 ${currentMonth.keywords}. ${currentMonth.action}</p></div><p>사주의 한 달은 달력의 1일이 아니라 표시된 계절 날짜부터 시작해요. 각 달을 눌러 자세한 이야기를 읽어 보세요.</p>${months}</div>`)+
    section('나의 만세력',`<div id="saju-chart"><p class="saju-result-caption">태어난 날의 위쪽 글자(일간)가 나를 나타내요. 자세한 글자는 아래에서 확인할 수 있어요.</p><div class="saju-chart">${r.chart.map((p,i)=>cell(p,day.stem,i,r)).join('')}</div>${warning?`<p class="saju-warning">${warning}</p>`:''}<p class="saju-note">절입 기준 · 출생 지역 시각 · 자정에 일주 변경 · 지장간은 대표적인 전통 배속</p></div>`)+
    section('오행과 십성 구성',countList+`<p>${profile.elements}</p><p><strong>자주 나타나는 십성:</strong> ${profile.dominant}</p><p class="saju-note">위쪽과 아래쪽 글자를 세어 본 결과예요. 십성은 각 글자가 나를 나타내는 글자와 어떤 관계인지 붙인 전통 이름이에요. 이 개수만으로 실제 성격이나 건강, 운의 좋고 나쁨을 알 수는 없어요.</p>`)+
    section('10년마다 바뀌는 운세 (대운)',luck)+
    section('계산 기준과 참고',`<p>양력·한국 음력 변환, 24절기 기반 연·월주, 자정 기준 일주를 사용했어요. ${r.known?'출생 지역의 현지 시각을 적용했습니다.':'출생시각이 없어 시주 및 일부 해석은 제외했습니다.'} 전통 상징에 따른 참고용 풀이이며 실제 미래나 건강·재물·관계를 보장하지 않습니다.</p><p><a href="/ko/saju/">만세력 계산 방식 자세히 보기</a></p>`);
}
if($('saju-result')){
  const region=$('saju-result'), loader=$('saju-loader'), actions=$('saju-actions');
  let timer=null;
  const clear=()=>{if(timer!==null)clearTimeout(timer);try{sessionStorage.removeItem(KEY);}catch{}};
  const done=()=>{loader.hidden=true;region.setAttribute('aria-busy','false');actions.hidden=false;};
  const unavailable=()=>{
    clear();done();
    $('saju-result-subtitle').textContent=t('이 탭에 남아 있는 사주 정보가 없어요.','No birth chart is available in this tab.');
    region.innerHTML='<article><p>'+t('다시 생년월일을 입력하면 만세력을 계산할 수 있어요.','Enter your birth details again or open a saved reading.')+'</p><a class="article-cta" href="'+base+'">'+t('사주 입력하기','Enter birth details')+'</a></article>';
  };
  $('saju-delete').addEventListener('click',()=>{
    try{
      const active=JSON.parse(sessionStorage.getItem(KEY)??'null');
      if(active?.recordId&&!removeSajuRecord(active.recordId)){
        $('saju-save-status').textContent=t('기록을 삭제하지 못했어요. 브라우저 설정을 확인해 주세요.','Could not delete the reading. Check your browser settings.');return;
      }
    }catch{}
    clear();location.replace(base);
  });
  $('saju-restart').addEventListener('click',clear);
  try{
    const stored=JSON.parse(sessionStorage.getItem(KEY)??'null');
    if(!stored?.input||!Number.isFinite(stored.expires)||stored.expires<Date.now())throw Error('expired');
    const reveal=()=>{
      try{
        if(stored.expires<Date.now())throw Error('expired');
        if(stored.recordId&&!recentSaju().some(item=>item.createdAt===stored.recordId))throw Error('deleted');
        const createdAt=stored.createdAt??(stored.expires-3600000);
        (en?renderEnglishSaju:render)(stored.input,engine.reading(stored.input,new Date(createdAt)));
        const saved=Boolean(stored.recordId)||saveSajuRecord(stored.input,createdAt);
        $('saju-save-status').textContent=saved?t('내 기록에 저장됐어요. 저장 당시 기준의 결과를 다시 볼 수 있어요.','Saved under My readings using the original calculation date.'):t('이 브라우저에 기록을 저장하지 못했어요. 현재 탭에서는 결과를 확인할 수 있어요.','Could not save. You can still view it in this tab.');
        // Reloading or restoring an existing record must not create duplicates.
        try{sessionStorage.setItem(KEY,JSON.stringify({...stored,createdAt,...(saved?{recordId:createdAt}:{}),revealed:true}));}catch{}
        done();
      }catch{unavailable();}
    };
    if(stored.revealed||stored.introSeen)reveal();
    else {
      loader.hidden=false;actions.hidden=true;
      region.setAttribute('aria-busy','true');
      $('saju-result-subtitle').textContent=t('태어난 날의 여덟 글자를 정리하고 있어요.','Preparing your eight birth characters.');
      timer=setTimeout(reveal,2200);
    }
  }catch{unavailable();}
}
