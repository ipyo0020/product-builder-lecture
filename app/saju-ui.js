import {SearchSunLongitude} from './saju-vendor/astronomy.js';
import KoreanLunarCalendar from './saju-vendor/korean-lunar-calendar.js';
import {createSajuEngine,STEMS,STEM_HAN,BRANCHES,BRANCH_HAN,ELEMENTS,tenGod,kstParts} from './saju-engine.js';

const engine=createSajuEngine({SearchSunLongitude,KoreanLunarCalendar});
const KEY='mongmong-saju-session-v1';
const $=id=>document.getElementById(id);
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const form=$('saju-form');
if(form){
  const date=$('saju-date'), time=$('saju-time'), unknown=$('saju-unknown'), leap=$('saju-leap');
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
    const error=$('saju-error');
    error.hidden=true;
    try{
      const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(date.value);
      if(!match)throw Error('생년월일을 8자리로 입력해 주세요.');
      const [year,month,day]=match.slice(1).map(Number);
      const [hour,minute]=unknown.checked?[null,null]:time.value.split(':').map(Number);
      const input={name:$('saju-name').value.trim().slice(0,24),year,month,day,hour,minute,calendar:selected('calendar'),leap:leap.checked,direction:selected('direction')};
      engine.reading(input);
      try{sessionStorage.setItem(KEY,JSON.stringify({input,expires:Date.now()+3600000}));}
      catch{throw Error('이 브라우저의 세션 저장소를 사용할 수 없어요. 브라우저 설정을 확인해 주세요.');}
      location.assign('/ko/saju/result/');
    }catch(e){error.textContent=e.message;error.hidden=false;}
  });
}
const themes=[
  ['목','성장과 방향','새로운 아이디어를 펼치고 배움을 이어가는 이미지예요.','작은 실험을 설계하고 진행 상황을 기록해 보세요.','목표를 너무 많이 늘리기보다 한 가지에 집중할 때 도움이 될 수 있어요.'],
  ['화','표현과 연결','말과 행동으로 에너지를 밖으로 펼치는 이미지예요.','생각을 공유하고 대화에서 상대의 반응도 확인해 보세요.','일정에 쉬어 갈 공간을 만들고 급하게 결론 내리지 않는 연습을 해 보세요.'],
  ['토','균형과 기반','꾸준히 쌓고 주변을 안정시키는 이미지예요.','일과 생활의 기본 루틴을 점검해 보세요.','책임을 혼자 떠안기보다 필요한 도움을 요청해 보세요.'],
  ['금','기준과 정리','선택지를 정리하고 분명한 기준을 세우는 이미지예요.','중요한 일과 미뤄도 되는 일을 나누어 보세요.','완벽한 답을 기다리기보다 수정 가능한 결정을 내려 보는 것도 방법이에요.'],
  ['수','탐색과 유연함','다양한 관점을 살피고 흐름에 맞게 움직이는 이미지예요.','대화와 관찰을 통해 새로운 관점을 받아들여 보세요.','생각만 이어지지 않도록 작고 구체적인 다음 행동을 정해 보세요.']
];
const stems=[
  ['큰 나무','오래 키울 목표에 의미를 두는 이미지','방향을 잡고 첫 단계를 나누어 보기'],
  ['풀과 덩굴','여건을 살피며 유연하게 자라는 이미지','협력할 사람과 현실적인 방법 찾기'],
  ['태양','생각을 밝히고 드러내는 이미지','의견을 명료하게 전하고 경청하기'],
  ['촛불','세심한 집중과 따뜻함의 이미지','작은 성과에 집중하고 휴식 챙기기'],
  ['산','안정적인 기반과 책임의 이미지','우선순위를 정하고 여유를 확보하기'],
  ['정원 흙','돌보고 다듬어 쌓아 가는 이미지','루틴을 가볍게 개선하고 역할 나누기'],
  ['쇠','분명한 원칙과 결단의 이미지','기준을 기록하고 유연한 예외도 두기'],
  ['보석','섬세한 판단과 완성도의 이미지','중요한 품질 기준과 마감 시점 정하기'],
  ['큰 물','폭넓은 탐색과 변화의 이미지','여러 선택지 중 실행 가능한 것 고르기'],
  ['빗물','관찰과 깊이 있는 사고의 이미지','생각을 말이나 글로 정리하고 나누기']
];
const godReadings={
  비견:['자기 주도','내 속도와 기준을 정리해 보세요. 동료와 비교하기보다 진행 중인 목표를 작게 나누는 것이 좋겠습니다.'],
  겁재:['협력과 경계','공동 목표와 각자의 역할을 말로 확인해 보세요. 에너지와 시간의 경계를 정하는 주제로 삼을 수 있어요.'],
  식신:['표현과 꾸준함','관심 있는 것을 작은 결과물로 만들어 보고 꾸준히 다듬어 보세요.'],
  상관:['질문과 개선','익숙한 방식을 한 번 검토하고 구체적인 개선점을 말해 보세요. 비판과 제안을 구분하는 것도 좋아요.'],
  편재:['기회와 선택','새로운 제안이 있다면 장단점과 필요한 자원을 비교해 보세요. 실제 수익을 예측한다는 의미는 아니에요.'],
  정재:['기록과 계획','생활비와 일정을 기록하며 선택의 기준을 세워 보세요. 횡재나 금전적 성과를 뜻하지는 않아요.'],
  편관:['도전과 부담','책임이 큰 일은 범위와 일정, 지원받을 방법을 먼저 확인해 보세요.'],
  정관:['역할과 약속','맡은 역할과 기대를 명확히 하고, 무리한 약속은 정리해 보세요.'],
  편인:['탐색과 관찰','새로운 분야의 자료를 찾아보고 지금의 관점과 비교해 보세요.'],
  정인:['학습과 돌봄','익숙한 지식을 정리하고 조언을 구할 사람을 떠올려 보세요.']
};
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
function period(t){const d=kstParts(t.time);return `${d.month}/${d.day}`;}
function render(input,r){
  const day=r.chart[2], theme=themes[day.stemElement], stem=stems[day.stem];
  const total=r.counts.reduce((a,b)=>a+b,0);
  const max=Math.max(...r.counts);
  const prominent=ELEMENTS.filter((e,i)=>r.counts[i]===max);
  const missing=ELEMENTS.filter((e,i)=>r.counts[i]===0);
  const annualGod=tenGod(day.stem,r.annual.stem), annualTheme=godReadings[annualGod];
  $('saju-result-title').textContent=(input.name?input.name+'님의':'나의')+' 사주 결과';
  $('saju-result-subtitle').textContent=`양력 ${r.date} · 음력 ${r.lunarDate}${r.lunar.intercalation?' (윤달)':''} · ${r.known?String(input.hour).padStart(2,'0')+':'+String(input.minute).padStart(2,'0'):'출생시각 모름'}`;
  const warning=r.alternatives?'출생일에 절입이 있어 연주·월주가 달라질 수 있습니다. 오행 분포에서는 두 기둥을 제외했어요. 시간을 알게 되면 다시 계산해 주세요.':r.nearby.length?'입력 시각이 절기 경계 2분 이내입니다. 출생시각의 정확도와 천문 계산 차이에 따라 결과가 달라질 수 있습니다.':'';
  const countList=r.counts.map((n,i)=>`<div class="element-row"><span class="element-${i}">${ELEMENTS[i]}</span><div class="element-track"><div class="element-fill element-bg-${i}" style="width:${total?100*n/total:0}%"></div></div><strong>${n}<small>/${total}</small></strong></div>`).join('');
  const months=r.months.map(t=>{let g=tenGod(day.stem,t.pillar.stem);return `<details class="saju-month"><summary><span>${t.month}월 <small>${t.name} ${period(t)}부터</small></span><strong>${godReadings[g][0]}</strong></summary><p>${safePillar(t.pillar)} · ${g}. ${godReadings[g][1]}</p></details>`;}).join('');
  const luck=r.luck?`<p>${r.luck.forward?'순행':'역행'} · 첫 대운 약 만 ${r.luck.age.toFixed(1)}세 시작 (절입과 출생 시각의 차이 ÷ 3). 아래 연령은 계산 근삿값입니다.</p><div class="saju-luck">${r.luck.periods.map(p=>`<div><small>약 ${p.age.toFixed(1)}세</small><strong>${p.pillar.han}</strong><span>${p.pillar.label} · ${tenGod(day.stem,p.pillar.stem)}</span></div>`).join('')}</div>`:'<p>출생시각과 전통 대운 방향 선택이 있어야 대운을 계산합니다. 절기 경계에서는 정확한 출생시각 확인 후 다시 계산해 주세요.</p>';
  $('saju-result').innerHTML=
    section('나의 만세력',`<p class="saju-result-caption">태어난 날의 천간인 일간을 중심으로 살펴보세요.</p><div class="saju-chart">${r.chart.map((p,i)=>cell(p,day.stem,i,r)).join('')}</div>${warning?`<p class="saju-warning">${warning}</p>`:''}<p class="saju-note">절입 기준 · 한국 표준시 · 자정에 일주 변경 · 지장간은 대표적인 전통 배속</p>`)+
    section('나의 일간 · '+STEM_HAN[day.stem]+' '+STEMS[day.stem],`<div class="saju-highlight"><small>${theme[0]} · ${theme[1]}</small><h3>${stem[0]}의 이미지</h3><p>${stem[1]}. ${theme[2]}</p></div><p>올해의 자기 성찰 키워드: ${stem[2]}.</p>`)+
    section('오행 구성',countList+`<p>표면 글자 ${total}개 중 ${prominent.join('·')}이 가장 많이 나타납니다.${missing.length?' '+missing.join('·')+'은 표시된 표면 글자에 없습니다.':''}</p><p class="saju-note">단순 개수이며 실제 세력·용신·건강을 판단하는 지표는 아닙니다.</p>`)+
    section('성향과 일상의 방향',`<div class="saju-insights"><div><h3>일과 성장</h3><p>${theme[3]} ${stem[2]}.</p></div><div><h3>재물과 소비</h3><p>${godReadings[tenGod(day.stem,r.annual.stem)][1]} 돈과 관련된 결정은 실제 예산과 위험을 먼저 살피세요.</p></div><div><h3>연애와 인간관계</h3><p>${theme[4]} 상대방의 의도는 추측보다 대화로 확인해 보세요.</p></div><div><h3>생활 리듬</h3><p>${theme[3]} 한 주에 한 번 일정을 돌아보고 필요한 휴식과 여유를 확보해 보세요.</p></div></div>`)+
    section(r.currentYear+'년 세운',`<div class="saju-highlight"><small>${r.annual.han} · ${r.annual.label}년 · ${annualGod}</small><h3>${annualTheme[0]}</h3><p>${annualTheme[1]}</p></div><p>연간 운세는 입춘부터 다음 입춘까지의 전통적 흐름입니다. 1월과 입춘 전은 이전 해의 세운에 해당합니다.</p>`)+
    section(r.currentYear+'년 월별 운세',`<p>월의 절입일부터 다음 절입 전까지의 십성 주제입니다. 월별로 열어 확인하세요.</p>${months}`)+
    section('10년 단위 대운',luck)+
    section('계산 기준과 참고',`<p>양력·한국 음력 변환, 24절기 기반 연·월주, 자정 기준 일주를 사용했어요. ${r.known?'한국 표준시를 가정했습니다.':'출생시각이 없어 시주 및 일부 해석은 제외했습니다.'} 미래 사건에 관한 보장이 아니라 전통 상징을 생활 속 질문으로 바꾼 참고용 풀이입니다.</p><p><a href="/ko/saju/">만세력 계산 방식 자세히 보기</a></p>`);
}
if($('saju-result')){
  const clear=()=>{try{sessionStorage.removeItem(KEY);}catch{}};
  $('saju-delete').addEventListener('click',()=>{clear();location.replace('/ko/saju/');});
  $('saju-restart').addEventListener('click',clear);
  try{
    const stored=JSON.parse(sessionStorage.getItem(KEY)??'null');
    if(!stored?.input||!Number.isFinite(stored.expires)||stored.expires<Date.now())throw Error('expired');
    render(stored.input,engine.reading(stored.input));
  }catch{
    clear();
    $('saju-result-subtitle').textContent='이 탭에 남아 있는 사주 정보가 없어요.';
    $('saju-result').innerHTML='<article><p>다시 생년월일을 입력하면 만세력을 계산할 수 있어요.</p><a class="article-cta" href="/ko/saju/">사주 입력하기</a></article>';
  }
}
