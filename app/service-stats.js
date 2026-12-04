import {games} from './lottery.js';

const locales={
  ko:{
    heading:'몽몽이와 함께하는 꿈 이야기',description:'오늘도 세상의 꿈 이야기가 쌓이고 있어요.',
    todayVisitors:'오늘 방문자',totalVisits:'누적 방문',dreamReadings:'누적 꿈 해몽',matches:'당첨번호 일치 기록',
    visitsNote:'방문 통계는 선택적 분석에 동의한 브라우저를 기준으로, 한국 시간 하루에 한 번 집계합니다.',
    matchNote:'공식 복권 당첨번호와 비교한 일치 기록이며, 실제 복권 구매 또는 당첨금 수령을 의미하지 않습니다.',
    hallHeading:'공식 추첨 비교 통계',issued:'누적 공개 행운 번호 조합',compared:'공식 추첨 비교를 완료한 조합',
    byGame:'복권별·등급별 일치 기록',game:'복권',tier:'등급',notAvailable:'통계를 불러올 수 없는 항목은 —로 표시합니다.'
  },
  en:{
    heading:'Dream stories with Mongmong',description:'Dream stories from around the world keep adding up today.',
    todayVisitors:'Today’s visitors',totalVisits:'Total visits',dreamReadings:'Dream readings',matches:'Lottery matches',
    visitsNote:'Visit totals include browsers that opted into optional analytics, counted once per day in Korean time.',
    matchNote:'These are combinations matched against official lottery results. They do not indicate a ticket purchase or a prize claim.',
    hallHeading:'Official draw comparison statistics',issued:'Lucky combinations revealed',compared:'Combinations compared with official draws',
    byGame:'Matches by lottery and prize tier',game:'Lottery',tier:'Tier',notAvailable:'A dash indicates an unavailable statistic.'
  }
};

const icons={
  todayVisitors:'<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m15-6a4 4 0 0 1 4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M17 3a4 4 0 0 1 0 8"/>',
  totalVisits:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18m0-18a15 15 0 0 0 0 18"/>',
  dreamReadings:'<path d="M20 15a9 9 0 0 1-11-11A9 9 0 1 0 20 15Z"/><path d="M17 3v7m-3-3.5h6"/>',
  matches:'<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.3 2.3 4.7-4.7M12 1v2m0 18v2M1 12h2m18 0h2"/>'
};
const icon=key=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${icons[key]}</svg>`;
const value=key=>`<dd class="service-stat-value"><span data-stat-value="${key}" aria-hidden="true">—</span><span class="service-stats-sr">—</span></dd>`;
const textFor=language=>language==='ko'?locales.ko:locales.en;
const keys=['todayVisitors','totalVisits','dreamReadings','matches'];

export function homeStats(language){
  const text=textFor(language);
  return `<section class="service-stats" data-service-stats="home" lang="${language}" aria-labelledby="service-stats-title">
    <header><h2 id="service-stats-title">${text.heading}</h2><p>${text.description}</p></header>
    <dl class="service-stats-grid">
      ${keys.map(key=>{
        const winning=key==='matches';
        const label=winning?`<a href="#hall" aria-describedby="service-stats-match-note">${text[key]} <span aria-hidden="true">↗</span></a>`:text[key];
        return `<div class="service-stat${winning?' service-stat-gold':''}">
          <dt>${icon(key)}<span>${label}</span></dt>${value(key)}
        </div>`;
      }).join('')}
    </dl>
    <p class="service-stats-note">${text.visitsNote}</p>
    <p class="service-stats-note" id="service-stats-match-note">${text.matchNote}</p>
    <p class="service-stats-status" data-stats-status role="status" hidden>${text.notAvailable}</p>
  </section>`;
}

export function hallStats(language){
  const text=textFor(language);
  return `<section class="service-stats service-stats-hall" data-service-stats="hall" lang="${language}" aria-labelledby="hall-service-stats-title">
    <header><h2 id="hall-service-stats-title">${text.hallHeading}</h2></header>
    <dl class="service-stats-grid">${['issued','compared','matches'].map(key=>
      `<div class="service-stat${key==='matches'?' service-stat-gold':''}"><dt>${text[key]}</dt>${value(key)}</div>`
    ).join('')}</dl>
    <details class="service-stats-breakdown">
      <summary>${text.byGame}</summary>
      <div>${Object.entries(games).map(([id,game])=>{
        const tiers=game.rules.at(-1).tiers;
        return `<section><h3>${game.name}</h3><dl>${tiers.map((_,index)=>{
          const tier=index+1;
          return `<div><dt>${language==='ko'?tier+'등':text.tier+' '+tier}</dt>${value(id+'.'+tier)}</div>`;
        }).join('')}</dl></section>`;
      }).join('')}</div>
    </details>
    <p class="service-stats-note">${text.matchNote}</p>
    <p class="service-stats-status" data-stats-status role="status" hidden>${text.notAvailable}</p>
  </section>`;
}

function metric(snapshot,key){
  if (keys.includes(key) && key!=='matches') return snapshot?.[key];
  const [game,tier]=key.split('.');
  return tier?snapshot?.hall?.byGame?.[game]?.byTier?.[tier]:snapshot?.hall?.[key];
}

export function createStatsDisplay(){
  let section;
  let snapshot;
  let lastRead=0;
  let pending;
  let timer;
  const rendered=new Set();
  const animations=new WeakMap();

  function paint(){
    if(!section || snapshot===undefined)return;
    const formatter=new Intl.NumberFormat(section.lang==='ko'?'ko-KR':'en-US');
    const reduceMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    let unavailable=false;
    for(const element of section.querySelectorAll('[data-stat-value]')){
      const key=element.dataset.statValue;
      const amount=metric(snapshot,key);
      const valid=Number.isSafeInteger(amount) && amount>=0;
      unavailable ||= !valid;
      const finalText=valid?formatter.format(amount):'—';
      animations.delete(element);
      element.nextElementSibling.textContent=finalText;
      if(!valid || amount===0 || reduceMotion || rendered.has(key) || !globalThis.requestAnimationFrame){
        element.textContent=finalText;
      } else {
        const marker={};
        animations.set(element,marker);
        const start=performance.now();
        const frame=now=>{
          if(!element.isConnected || animations.get(element)!==marker)return;
          const progress=Math.max(0,Math.min(1,(now-start)/540));
          element.textContent=formatter.format(Math.round(amount*(1-(1-progress)**3)));
          if(progress<1)requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }
      if(valid)rendered.add(key);
    }
    const status=section.querySelector('[data-stats-status]');
    if(status)status.hidden=!unavailable;
  }

  async function refresh(){
    if(pending)return pending;
    pending=(async()=>{
      try {
        const response=await fetch('/api/stats',{signal:AbortSignal.timeout(5000)});
        snapshot=response.ok?await response.json():null;
      } catch {snapshot=null;}
      lastRead=Date.now();
      paint();
    })().finally(()=>{pending=undefined;});
    return pending;
  }

  function schedule(){
    clearTimeout(timer);
    if(!section || document.visibilityState!=='visible')return;
    timer=setTimeout(async()=>{
      if(!section || document.visibilityState!=='visible')return;
      await refresh();
      schedule();
    },60000);
  }

  return {
    mount(next){
      if(section===next)return;
      section=next?.dataset.serviceStats?next:null;
      paint();
      if(section && Date.now()-lastRead>=60000)void refresh();
      schedule();
    },
    onVisibility(){
      if(section && document.visibilityState==='visible' && Date.now()-lastRead>=60000)void refresh();
      schedule();
    }
  };
}
