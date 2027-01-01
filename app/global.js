import {measure} from './measurement.js';
import {pushControls} from './push.js';
import {saveReading,removeReading,lastReading} from './dream-history.js';
import {lotteryChoice} from './lottery-choice.js';
import {siteOrigin,socialCaption,socialPreviewAlt} from './site.js';
import {analytics,revokeAnalytics} from './analytics.js';
import ko from './locales/ko.js';
import en from './locales/en.js';
import {articles} from './locales/symbol-pages.js';
import {lotterySnapshots} from './lottery-snapshots.js';
import {context, development, flags, read, settings, write} from './config.js';
import {compare, games, ruleFor, scheduledDraw, validNumbers} from './lottery.js';
import {turnstileToken} from './turnstile.js';
import {securityAdmin,updateSecurityAdmin} from './security-admin.js';
import {hallView,hallSummaryView} from './hall.js';
import {hallStats} from './service-stats.js';
import {clearStatsVisitor} from './stats-visitor.js';
import {mockDream, testAd} from './mock.js';
import {luckyRevealText} from './lucky-reveal-copy.js';

export {analytics};

const locales = {ko,en};
const supported = value => Object.hasOwn(locales,value) && settings.enabledLanguages[value];
let storyChoices=false, country, live = false, liveReports = false, lotteryId;
const draws = new Map();
const drawHistory = new Map();
const filters = {game:'lotto645',tier:'',sort:'latest',page:0};
const hallCache = new Map();
const hiddenExamples = new Set();
const demoDraws = {
  lotto645:{numbers:[1,8,13,22,31,44],special:45},
  powerball:{numbers:[2,13,27,41,66],special:8},
  mega:{numbers:[4,17,28,46,69],special:11}
};
const demoTitles = {ko:'달빛 아래 물가',en:'Water under moonlight'};
const demoDream = {ko:'달빛 아래 물가에서 물결이 잦아드는 모습을 보았어요.',en:'I watched the water grow still under the moonlight.'};
const demoReading = {ko:'물결이 잦아드는 장면은 긴장이 풀리는 순간을 떠올리게 해요.',en:'The quieting water invites you to reflect on a moment when tension eased.'};
const demoDate = '2025-06-14';
const demoEntries = structuredClone(demoDraws);

const dreamError = error => {
  const labels={busy:'aiBusy',refused:'aiRefused',timeout:'aiTimeout',rate_limited:'securityRate',
    daily_limit:'securityDaily',duplicate:'securityDuplicate',turnstile:'securityChallenge',session:'securitySession'};
  return Object.hasOwn(labels,error.message) ? labels[error.message] :
    error.name==='TimeoutError' ? 'aiTimeout' : 'aiFirstError';
};

export function initialLanguage() {
  const path = location.pathname.split('/')[1];
  const manual = read('language');
  const browser = navigator.language?.toLowerCase().split('-')[0];
  return (supported(path) && path) || (supported(manual) && manual) || (supported(browser) && browser) || (supported(settings.defaultLanguage) && settings.defaultLanguage) || 'en';
}
export function metadata(language) {
  const origin = siteOrigin;
  for (const code of Object.keys(locales)) {
    let link = document.querySelector(`link[hreflang="${code}"]`);
    if (!link) {
      link = Object.assign(document.createElement('link'),{rel:'alternate',hreflang:code});
      document.head.append(link);
    }
    link.href = origin+'/'+code+'/';
  }
  let canonical = document.querySelector('link[rel="canonical"]');
  if (!canonical) {
    canonical = Object.assign(document.createElement('link'),{rel:'canonical'});
    document.head.append(canonical);
  }
  const root = location.pathname==='/';
  const locale = locales[language];
  const title = root ? locale.siteTitle : locale.title;
  const description = root ? locale.siteDescription : locale.description;
  canonical.href = origin+(root ? '/' : '/'+language+'/');
  document.title = title;
  const descriptionTag = document.querySelector('meta[name="description"]');
  if (descriptionTag) descriptionTag.content = description;
  const openGraph = {
    'og:url':canonical.href,
    'og:title':title,
    'og:description':socialCaption(language,' '),
    'og:image:alt':socialPreviewAlt[language],
    'og:locale':language==='ko' ? 'ko_KR' : 'en_US',
    'og:locale:alternate':language==='ko' ? 'en_US' : 'ko_KR'
  };
  for (const [property, value] of Object.entries(openGraph)) {
    const tag = document.querySelector(`meta[property="${property}"]`);
    if (tag) tag.content = value;
  }
  const xCard = {
    'twitter:title':title,
    'twitter:description':socialCaption(language,' '),
    'twitter:image:alt':socialPreviewAlt[language]
  };
  for (const [name,value] of Object.entries(xCard)) {
    const tag = document.querySelector(`meta[name="${name}"]`);
    if (tag) tag.content = value;
  }
}

export function installGlobal({getLanguage, changeLanguage, root, renderChrome, render, state, esc, panel, modal, notice, navigate, interpret, followup}) {
  const copy = key => locales[getLanguage()][key];
  const revealCopy=key=>luckyRevealText[getLanguage()][key];
  const hallLoading=new Map();
  const shownHistory=new Set();
  const hallKey = () => new URLSearchParams({...filters,lang:getLanguage()}).toString();
  const counts = {initialReadings:0,followups:0,adRequests:0,adRewards:0};
  const generated = {};
  let demoGame;
  let recoveredEntry;
  const previewLucky=session=>development && session?.source==='mock' && flags.lucky && session.entry;
  const shareLucky=session=>(session?.source==='live' || previewLucky(session)) && state.active===session && session.entry
    ? {game:session.game,numbers:[...session.entry.numbers],special:session.entry.special} : undefined;
  let turnstileSiteKey;
  let contextSettled=false;
  const button = (label, action, data='') => `<button type="button" class="secondary" data-global="${action}" ${data}>${copy(label)}</button>`;
  const enabled = id => Object.hasOwn(games,id) && settings.enabledGames[id];
  const options = (selected, placeholder='select') => `<option value="">${copy(placeholder)}</option>`+
    Object.entries(games).filter(([id])=>enabled(id)).map(([id,game])=>`<option value="${id}" ${id===selected?'selected':''}>${game.name}</option>`).join('');
  const specialLabel = game => game===games.powerball ? 'Powerball' : game===games.mega ? 'Mega Ball' : copy('bonus');
  const balls = (data, matched=[], specialMatch=false, game=games[lotteryId]) => {
    const isLotto645 = game===games.lotto645;
    const color = number => isLotto645 ? ` lotto-range-${Math.ceil(number/10)}` : '';
    const main = data.numbers.map(number=>
      `<li class="${matched.includes(number)?'matched':''}${color(number)}">${number}</li>`).join('');
    const special = data.special == null ? '' :
      `${isLotto645?'<li class="lotto-plus" aria-hidden="true">+</li>':''}
      <li class="lotto-bonus ${specialMatch?'matched':''}${color(data.special)}" aria-label="${specialLabel(game)} ${data.special}">${data.special}</li>`;
    return `<ul class="lotto-numbers">${main}${special}</ul>`;
  };
  const motif = session => session.result.tags[0] ?? session.result.elements[0]?.name ?? copy('motif');
  const localTime = value => new Intl.DateTimeFormat(getLanguage(),{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));

  const push=pushControls(root,getLanguage,()=>state.active?.hallReceipt);
  const notificationGame=new URLSearchParams(location.search).get('pushGame');
  if (location.hash==='#hall' && enabled(notificationGame)) filters.game=notificationGame;
  const manual = read('lottery');
  if (enabled(manual)) lotteryId=manual;
  if (!enabled(notificationGame) && enabled(manual)) filters.game=manual;

  context().then(info => {
    contextSettled=true;
    void push.refresh();
    country = info.country;
    turnstileSiteKey=info.turnstileSiteKey;
    live = info.liveLottery === true;
    const regionalGame=settings.countryGames[country];
    if (lotteryId==null && enabled(regionalGame)) lotteryId=regionalGame;
    if (live && !development) flags.lottery = true;
    storyChoices=info.storyChoices===true;
    liveReports = info.dreamReports === true;
    if (liveReports) {
      flags.interpretation = true;
      flags.lucky = info.dreamLucky === true;
      renderChrome();
      render();
    }
    const lotteryBox = root.querySelector('#global-lottery');
    if (lotteryBox) {
      lotteryBox.innerHTML = lotteryBody();
      if (live && enabled(lotteryId) && !draws.has(lotteryId)) void load();
    }
  });

  const loadingDraws = new Set();
  window.setInterval?.(()=>{
    if (live && document.visibilityState==='visible' && root.querySelector('#global-lottery')) {
      void load();
    }
    if (document.visibilityState==='visible' && ['#hall','#lottery'].includes(location.hash)) {
      void loadHall(true);
    }
  },300_000);

  async function load(before) {
    const id = lotteryId;
    if (!enabled(id)) return;
    const view = draws.get(id);
    if (loadingDraws.has(id)) return;
    loadingDraws.add(id);
    if (!before) draws.set(id,{...view,status:'loading'});
    const redraw = () => {
      const box = root.querySelector('#global-lottery');
      if (box) box.innerHTML = lotteryBody();
    };
    if (!before) redraw();
    try {
      if (!live) throw Error('Live API disabled');
      const params = new URLSearchParams({game:id});
      if (before) params.set('before',before);
      const response = await fetch('/api/lottery?'+params,{cache:'no-store',signal:AbortSignal.timeout(8500)});
      const data = await response.json();
      if (data.kind!=='official' || (data.game && data.game!==id)) throw Error('Unknown feed');
      if (before) {
        if (!Array.isArray(data.draws)) throw Error('History unavailable');
        const earlier=drawHistory.get(id)?.draws ?? [];
        drawHistory.set(id,{draws:[...new Map([...earlier,...data.draws].map(draw=>[draw.id,draw])).values()],before:data.before});
        return;
      }
      if (!response.ok || !data.draws?.length || !Number.isFinite(Date.parse(data.updatedAt))) throw Error('Unavailable feed');
      if (view?.draws?.[0]?.date>data.draws[0].date) {
        draws.set(id,{...view,status:'stale'});
      } else {
        draws.set(id,data);
      }
    } catch {
      if (before) drawHistory.set(id,{...drawHistory.get(id),before,error:true});
      else draws.set(id,{...view,status:view?.draws?.length?'stale':'unavailable'});
    } finally {
      loadingDraws.delete(id);
      if (lotteryId===id) redraw();
    }
  }

  function lotteryBody() {
    const game = games[lotteryId];
    const view = draws.get(lotteryId);
    // Do not flash a bundled archival draw while current official data is being requested.
    // A last-verified draw is useful only after the current request settles.
    if (!contextSettled || (live && (!view || view.status==='loading'))) {
      const pendingNext=game && scheduledDraw(game);
      return (pendingNext ? `<p>${copy('next')} · <time>${pendingNext.date} ${pendingNext.time}</time> (${pendingNext.zone})</p>` : '')+
        `<p role="status" aria-live="polite">${copy('loading')}</p>`;
    }
    const archived = lotterySnapshots[lotteryId];
    const confirmed = hallCache.get(hallKey())?.latest;
    const confirmedDraw = confirmed?.game===lotteryId ? {
      source:'https://m.dhlottery.co.kr/lt645/result',verifiedOn:confirmed.observed_at.slice(0,10),
      draw:{id:String(confirmed.round),date:confirmed.date,numbers:confirmed.numbers,special:confirmed.bonus}
    } : null;
    const lastVerified = confirmedDraw && (!archived || confirmedDraw.draw.date>=archived.draw.date) ? confirmedDraw : archived;
    const latest = view?.draws?.[0];
    const current=view?.status==='ok' && latest?.date===scheduledDraw(game,new Date(),true).date;
    const status=view?.status==='ok' && !current?'delayed':view?.status;
    const verified = lastVerified && (!latest || latest.date<lastVerified.draw.date) ? lastVerified : null;
    const snapshot = verified ? `<h3>${copy('verifiedDraw')}</h3><p>${copy('date')} · ${verified.draw.date}${verified.draw.id===verified.draw.date?'':' · '+verified.draw.id}</p>${balls(verified.draw)}<p>${specialLabel(game)} · ${verified.draw.special}</p>
      <p><a href="${verified.source}">${copy('source')}</a> · ${copy('verifiedOn')} ${verified.verifiedOn}</p>` : '';
    const next = game && (view?.next ?? scheduledDraw(game));
    const history=drawHistory.get(lotteryId);
    const expanded=shownHistory.has(lotteryId);
    const drawDetails=draw=>`<details><summary>${esc(draw.date)}${draw.id===draw.date?'':' · '+esc(draw.id)}</summary>${balls(draw)}</details>`;
    const previous=[...(view?.draws?.slice(1) ?? []),...(history?.draws ?? [])]
      .filter(draw=>draw.id!==latest?.id);
    const canShow=previous.length || view?.before || expanded;
    return (next ? `<p>${copy('next')} · <time>${next.date} ${next.time}</time> (${next.zone})</p>` : '')+
      (snapshot + (view ? `
      <div aria-live="polite">${['loading','unavailable','delayed','stale'].includes(status)?`<p>${copy(status)}</p>`:''}</div>
       ${latest ? `<h3>${copy(current&&!verified?'latestWinningNumbers':'verifiedDraw')}</h3>
        <p>${copy('date')} · <time>${esc(latest.date)}</time>${latest.id===latest.date?'':' · '+esc(latest.id)}</p>
        ${balls(latest)}<p>${specialLabel(game)} · ${latest.special}</p>` : ''}
      ${view.source ? `<p><a href="${esc(view.source)}">${copy('source')}</a></p>`:''}
      ${view.updatedAt?`<p>${copy('updated')} · ${localTime(view.updatedAt)}</p>`:''}
      ${canShow ? button(expanded?'closeOlder':'older','toggle-history',`aria-controls="draw-history" aria-expanded="${expanded}"`) : ''}
      <div id="draw-history" ${expanded?'':'hidden'}>
        ${[...new Map(previous.map(draw=>[draw.id,draw])).values()].map(drawDetails).join('')}
        ${history?.error ? '<p role="status">'+copy('unavailable')+'</p>' : ''}
        ${(history ? history.before : view.before) ? button(history?.error?'retry':'loadOlder','older',loadingDraws.has(lotteryId)?'disabled':'') : ''}
      </div>
      ${view.status==='unavailable'||view.status==='stale' ? button('retry','reload') : ''}` :
      live ? `<p role="status">${copy('loading')}</p>` : `<p role="status">${copy('unavailable')}</p>`));
  }
  function lottery() {
    if (flags.lottery && live && enabled(lotteryId) && !draws.has(lotteryId)) queueMicrotask(()=>load());
    return `<section class="official-draw" aria-label="${copy('lottery')}"><div id="global-lottery" class="global-controls">${lotteryBody()}</div></section>`;
  }

  function example(id) {
    const game = games[id];
    const draw = {...demoDraws[id],date:demoDate,game:id,id:demoDate,cutoff:'2025-06-14T12:00:00Z'};
    const fixture = demoEntries[id];
    const entry = {game:id,drawId:draw.id,createdAt:'2025-06-13T08:00:00Z',numbers:fixture.numbers,special:game.country==='KR'?null:fixture.special};
    const match = compare(game,entry,draw);
    return {id,draw,entry,match};
  }
  function demoBody(id) {
    const {draw,match} = example(id);
    const tiers = ruleFor(games[id],draw.date).tiers;
    return `<p>${copy('mock')}</p>${balls(draw,[],false,games[id])}<p>${copy('stats')} · 1</p><p>${copy('matches')} · ${tiers.map((_,index)=>`${index+1}: ${match?.tier===index+1?1:0}`).join(' / ')}</p>
      <p>${copy('lotteryNote')}</p>${flags.hall?`<a href="#hall">${copy('hall')}</a>`:''}`;
  }
  async function loadHall(refresh=false) {
    const key=hallKey();
    if ((!refresh && hallCache.has(key)) || hallLoading.has(key)) return;
    const token=Symbol();
    hallLoading.set(key,token);
    const previous=hallCache.get(key);
    hallCache.set(key,null);
    if (previous && hallKey()===key && ['#hall','#lottery'].includes(location.hash)) render();
    let result;
    try {
      const response=await fetch('/api/hall?'+key,{cache:'no-store',signal:AbortSignal.timeout(8500)});
      if (!response.ok && (!development || response.status!==404)) throw Error('unavailable');
      result=response.status===404?{stats:{},records:[]}:await response.json();
      if (result.game && result.game!==new URLSearchParams(key).get('game')) throw Error('Unexpected Hall game');
    } catch {
      result=development ? {stats:{},records:[]} : {error:true,latest:previous?.latest,checked:previous?.checked};
    }
    if (hallLoading.get(key)!==token) return;
    hallLoading.delete(key);
    if (result.stats?.matches>0 || result.records?.length) hiddenExamples.add(new URLSearchParams(key).get('game'));
    if (!result.error) result.checked=Date.now();
    hallCache.set(key,result);
    if (hallKey()===key && ['#hall','#lottery'].includes(location.hash)) {
      const focusedTab=document.activeElement?.id===('hall-tab-'+filters.game);
      render();
      if (focusedTab) root.querySelector('#hall-tab-'+filters.game)?.focus({preventScroll:true});
    }
  }
  function selectHallGame(game) {
    Object.assign(filters,{game,tier:'',page:0});
    lotteryId=game;
    selectedReadingGame=game;
    write('lottery',game);
    render();
    root.querySelector('#hall-tab-'+game)?.focus({preventScroll:true});
  }

  root.addEventListener?.('keydown',event=>{
    const tab=event.target.closest('[role="tab"][data-game]');
    if (!tab || !['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
    event.preventDefault();
    const options=Object.keys(games).filter(enabled);
    const offset=event.key==='ArrowLeft'?-1:1;
    const index=event.key==='Home'?0:event.key==='End'?options.length-1:
      (options.indexOf(tab.dataset.game)+offset+options.length)%options.length;
    selectHallGame(options[index]);
  });

  function hall() {
    const key=hallKey();
    lotteryId=filters.game;
    if (!hallCache.has(key)) queueMicrotask(loadHall);
    return hallView({copy,esc,panel,balls,games,game:filters.game,filters,
      data:hallCache.get(key),button,hideExamples:hiddenExamples.has(filters.game),statistics:hallStats(getLanguage(),filters.game),official:lottery(),language:getLanguage(),enabled});
  }

  async function requestDream(input,onRequest) {
    if (turnstileSiteKey) input={...input,turnstile_token:await turnstileToken(turnstileSiteKey,input.request_type)};
    onRequest();
    const send=()=>fetch('/api/dream',{
      method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(65000),
      body:JSON.stringify(input)
    });
    let response=await send();
    let data=await response.json();
    if (response.status===403 && data.error==='session' && input.request_type==='initial') {
      const info=await context();
      if (info.dreamReports) {
        response=await send();
        data=await response.json();
      }
    }
    if (!response.ok) throw Error(data.error);
    return data;
  }
  const rememberReveal=receipt=>{
    try {
      if (receipt) sessionStorage.setItem('mongmongi.reveal',receipt);
      else sessionStorage.removeItem('mongmongi.reveal');
    } catch {}
  };
  const revealReceipt=()=>{
    try { return sessionStorage.getItem('mongmongi.reveal'); } catch { return null; }
  };
  const previousLucky=()=>liveReports&&revealReceipt()?button('securityPreviousLucky','previous-lucky'):'';

  let selectedReadingGame;
  const readingGame=()=>[selectedReadingGame,read('lottery'),settings.countryGames[country],
    getLanguage()==='ko'?'lotto645':'powerball',...Object.keys(games)].find(enabled);
  const readingGameField=()=>flags.lucky
    ? lotteryChoice(getLanguage(),copy,esc,readingGame(),Object.keys(games).filter(enabled)) : '';

  function normalizedLucky(lucky) {
    if (lucky?.status!=='complete' || !Object.hasOwn(games,lucky.game)) return null;
    const rule=ruleFor(games[lucky.game]);
    const specialCount=rule.special==='ball' ? 1 : 0;
    if (!validNumbers(lucky.main_numbers,rule.count,rule.max) ||
        !validNumbers(lucky.special_numbers,specialCount,rule.specialMax)) return null;
    return {game:lucky.game,entry:{numbers:lucky.main_numbers,special:lucky.special_numbers[0]??null,
      generation_summary:lucky.generation_summary}};
  }

  function luckyContent(session) {
    const game=games[session.game] ?? games[readingGame()] ?? games.lotto645;
    const rule=ruleFor(game);
    const {entry}=session;
    const count=session.revealedCount??0;
    const total=rule.count+(rule.special==='ball'?1:0);
    const reveal=session.revealing && count===0;
    const done=count===total && Boolean(entry) && !session.revealing;
    const numbers=entry ? [...entry.numbers,...(entry.special===null?[]:[entry.special])] : [];
    const drawLabel=session.round ? (session.game==='lotto645'
      ? (getLanguage()==='ko' ? `제 ${session.round}회` : `Draw ${session.round}`)
      : String(session.round).replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3')) : '';
    const status=session.luckyError ? revealCopy('luckyUnavailable') :
      done ? revealCopy('luckyComplete') : session.revealing ? revealCopy('luckySpell') : revealCopy('luckyCollecting');
    const tiles=Array.from({length:total},(_,index)=>{
      const visible=index<count && numbers[index]!=null;
      const number=visible?numbers[index]:'?';
      const classes=[index===rule.count?'lotto-bonus':'',
        visible && game===games.lotto645?`lotto-range-${Math.ceil(number/10)}`:'',
        visible?'':'lucky-question',
        session.revealing && index===count-1?'lucky-arriving':''].filter(Boolean).join(' ');
      const label=index===rule.count?` aria-label="${esc(specialLabel(game))} ${number}"`:'';
      return `<li class="${classes}"${label}>${number}</li>`;
    }).join('');
    return `<div class="lucky-reveal-body${reveal?' is-casting':''}">
      <h2>${copy('lucky')}${previewLucky(session)?' · '+copy('mock'):''}</h2>
      <p class="lucky-reveal-status" role="status">${esc(status)}</p>
      <ul class="lotto-numbers" aria-label="${esc(game.name)}">${tiles}</ul>
      ${done?`<p>${game.name}${drawLabel?' · '+esc(drawLabel):''}</p>
        ${entry.generation_summary?`<details><summary>${copy('luckyReason')}</summary><p>${esc(entry.generation_summary)}</p></details>`:''}
        <button type="button" class="text-button lucky-copy" data-global="copy">${getLanguage()==='ko'?'행운번호 복사':'Copy lucky numbers'}</button>
        <p class="lucky-disclaimer">${copy('luckyDisclaimer')}</p>${session.source==='live' && session.hallReceipt?push.card():''}`:
        `<button type="button" class="primary lucky-open" data-global="open-lucky"${session.revealing||(!entry&&!session.hallReceipt)?' disabled':''}>${revealCopy('luckyOpen')}</button>`}
    </div>`;
  }

  async function openLucky(session) {
    if (!session || (session.source!=='live' && !previewLucky(session)) || session.revealing || session.revealedCount ||
        (!session.entry && !session.hallReceipt)) return;
    session.revealing=true;
    session.luckyError=false;
    const refresh=()=>{
      if (state.active!==session || location.hash!=='#result') return;
      const pane=root.querySelector('.lucky-panel');
      if (pane) pane.innerHTML=luckyContent(session);
    };
    refresh();
    try {
      if (!session.entry) {
        const response=await fetch('/api/hall/numbers',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({receipt:session.hallReceipt}),signal:AbortSignal.timeout(8500)
        });
        if (!response.ok) throw Error('unavailable');
        const data=await response.json();
        const normalized=normalizedLucky(data.lucky);
        if (!normalized) throw Error('invalid_lucky_number_rules');
        Object.assign(session,normalized,{management:data.record?.management,round:data.record?.round});
        measure('lucky_number_issued');
        rememberReveal(session.hallReceipt);
        saveReading(session);
        if (session.management) write('hallManagement',session.management);
      }
      const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
      const total=session.entry.numbers.length+(session.entry.special===null?0:1);
      await wait(reduced?150:1150);
      for (let index=1;index<=total;index++) {
        session.revealedCount=index;
        refresh();
        await wait(reduced?30:150);
      }
    } catch {
      session.luckyError=true;
    } finally {
      session.revealing=false;
      refresh();
    }
  }

  function lucky(session) {
    if (session.source==='live' && !session.game && !session.entry) return '';
    if (session.source==='live' || previewLucky(session)) {
      if (session.source==='live' && session.report.status!=='ok') return '';
      return `<section class="panel result-panel lucky-panel">${luckyContent(session)}</section>`;
    }
    return flags.lucky ? panel(copy('game'),`<select id="global-game" aria-label="${copy('game')}">${options(lotteryId)}</select>`) : '';
  }
  function question(session) {
    if (session.source==='live') return '';
    const pending = ['loading','answering','ready'].includes(session.status);
    const allowed = flags.followup && flags.rewarded;
    const suggestions = ['symbols','feelings','interests'].slice(0,settings.suggestions);
    const suggestion = key => key==='symbols' && session.result.tags[0]
      ? copy('symbolQuestion').replace('{symbol}',()=>session.result.tags[0]) : copy(key);
    return panel(copy('ask'),`<ul class="answers">${state.answers.map(item=>`<li><strong>${esc(item.question)}</strong><p>${esc(item.answer)}</p></li>`).join('')}</ul>
      ${allowed?`<div class="chips">${suggestions.map(key=>`<button type="button" class="chip" data-global="suggest" data-question="${esc(suggestion(key))}" ${pending||session.reward?'disabled':''}>${esc(suggestion(key))}</button>`).join('')}</div>
      <form id="global-question" class="inline-form"><input id="follow-question" name="question" maxlength="300" required aria-label="${copy('question')}" value="${esc(session.question)}" ${pending||session.reward?'readonly':''}><button class="secondary" ${pending?'disabled':''}>${copy(session.reward?'retry':'askButton')}</button></form>` : ''}
      <p role="status">${session.status ? copy(session.status) ?? '' : ''}</p>`);
  }
  async function answer(session) {
    if (state.active!==session || !session.reward || session.status==='answering') return;
    session.status='answering';
    render();
    try {
      const answer = await mockDream.reply({session,question:session.reward.question,history:[...state.answers],interpret:followup});
      if (state.active!==session) return;
      state.answers.push({question:session.reward.question,answer});
      counts.followups++;
      session.question='';
      session.reward=null;
      session.status='rewarded';
    } catch { session.status='aiError'; }
    if (state.active===session && location.hash==='#result') render();
  }
  function prompt(session) {
    if (!development || !flags.rewarded || !flags.followup || !session?.question || ['loading','answering','ready'].includes(session.status)) return;
    if (session.reward) { void answer(session); return; }
    modal(copy('rewardTitle'),`<p>${copy('rewardBody')}</p><p>${copy('mock')}</p><div class="actions">${button('rewardStart','prepare')}${button('rewardLater','cancel')}</div>`);
  }
  const dialog = document.querySelector('#modal');
  function cancel(session) {
    if (!session || session.reward) return;
    session.status='cancelled';
    dialog.close();
    if (location.hash==='#result') render();
  }
  dialog.addEventListener('cancel',()=> {
    if (dialog.querySelector('[data-global="cancel"]')) cancel(state.active);
  });
  dialog.addEventListener('click',event=>{
    if (event.target.closest('[data-action="close"]') && dialog.querySelector('[data-global="cancel"]')) cancel(state.active);
  });
  function showPrivacyChoices() {
    const session=state.active;
    const dreamControls=session ? button('delete','delete') : '';
    const explanation=getLanguage()==='ko'
      ? '선택적 분석에 동의하거나 거부할 수 있어요. 공개 동의와 개인정보는 개인정보 관리에서 확인하세요.'
      : 'Choose whether to allow optional analytics. Manage your publication consent and personal data under Privacy management.';
    modal(copy('cookies'),`<p>${explanation}</p><div class="actions">
      ${button('allow','allow')}${button('decline','decline')}${button('hallManage','hall-manage')}
      </div>${dreamControls}`);
  }
  function articleLinks(home = false) {
    const code = getLanguage();
    return panel(copy(home?'dictionary':'articleTitle'),
      `<div class="chips">${Object.entries(articles).map(([slug,variants])=>`<a class="chip" href="/${code}/dictionary/${slug}/">${esc(variants[code==='ko'?0:1][0])}</a>`).join('')}</div>
       <div class="actions">
        ${home?`<a class="primary" href="#dictionary">${copy('searchDictionary')}</a>`:''}
        <a class="secondary" href="/${code}/dictionary/">${copy('browseDictionary')}</a>
       </div>`);
  }
  function navigation() {
    const links=[
      ['home',copy('homeMenu'),'<path d="M19 15a7 7 0 0 1-10-10 7.5 7.5 0 1 0 10 10ZM17 3v6m-3-3h6"/>'],
      ['dictionary',copy('dictionary'),'<path d="M12 19V6M3 5c3-1 6 0 9 1 3-1 6-2 9-1v13c-3-1-6 0-9 1-3-1-6-2-9-1Z"/>'],
      ['hall',copy('hall'),'<path d="M8 4h8v6a4 4 0 0 1-8 0Zm0 2H5v2a4 4 0 0 0 3 4m8-6h3v2a4 4 0 0 1-3 4m-4 2v5m-4 1h8"/>'],
      ['dream-square',getLanguage()==='ko'?'꿈 광장':'Dream Square','<path d="M4 4h12v8H9l-5 4Zm9 12h3l4 4V9h-1"/>']
    ];
    const primary=links.map(([route,label,icon])=>
      `<a href="#${route}"><span class="nav-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${icon}</svg></span><span>${label}</span></a>`).join('');
    return `<div class="navigation-primary">${primary}</div>
      <a data-route="info" href="#info"><span class="nav-info-icon" aria-hidden="true">ⓘ</span><span class="nav-info-label">${copy('menuMore')}</span></a>
      ${development?`<a class="navigation-demo" href="#demo">${copy('demo')}</a>`:''}`;
  }

  function info() {
    const code=getLanguage();
    const pages=['about','contact','terms','ads'];
    return panel(copy('menuMore'),`<div class="chips">${pages.map(key=>`<a class="chip" href="/${code}/${key}/">${copy(key)}</a>`).join('')}${button('cookies','legal','data-key="cookies"')}</div>`)+
      push.settings(panel)+panel(copy('hallPrivacyMenu'),`<p>${copy('hallPolicy')}</p>${button('hallManage','hall-manage')}`);
  }
  function demo(examples) {
    return panel(copy('demo'),`<p>${copy('demoIntro')}</p><h3>${copy('demoDreams')}</h3><p>${copy('demoSteps')}</p><div class="chips">${examples}</div>
      <div class="global-links">
        <a class="chip" href="#dictionary">${copy('dictionary')}</a>
        ${flags.lottery?`<button type="button" class="chip" data-global="demo-lottery">${copy('demoResults')}</button>`:''}
        ${flags.hall?`<a class="chip" href="#hall">${copy('demoHall')}</a>`:''}
        <a class="chip" href="#admin">${copy('demoAdmin')}</a>
      </div>
      ${demoGame?`<section class="global-example"><h3>${copy('hallExample')}</h3>
        <p>${copy('hallFictionNote')}</p><label>${copy('game')} <select id="demo-game">${options(demoGame)}</select></label>
        ${demoBody(demoGame)}</section>`:''}`);
  }
  function ads(placement) {
    if (!development || !settings.adPages.split(',').map(value=>value.trim()).includes(placement)) return '';
    const allowed = settings.adCountries.split(',').map(value=>value.trim()).filter(Boolean);
    if (allowed.length && !allowed.includes(country)) return '';
    return [['adsense',true],['coupang',country==='KR'],['ownAds',true]].filter(([key,eligible])=>flags[key]&&eligible)
      .map(([key])=>`<aside class="ad-slot" aria-label="${copy('ads')}">${key} · ${copy('mock')}</aside>`).join('');
  }
  function admin() {
    if (!development) return securityAdmin(copy,panel);
    const input = (key,value) => `<label>${key} <input name="${key}" value="${esc(value)}" ${typeof value==='number'?'type="number" min="0"':''}></label>`;
    const check = (name,value) => `<label><input type="checkbox" name="${name}" ${value?'checked':''}> ${name}</label>`;
    return securityAdmin(copy,panel)+panel(copy('admin'),`<p>${copy('mock')}</p><details><summary>${copy('metrics')}</summary><dl class="details">${[
      ['visitorsToday',1],['visitorsByCountry',country??'—'],['visitorsByLanguage',getLanguage()],['newVisitors','—'],['returningVisitors','—'],
      ...Object.entries(counts),['tokens','—'],['cost','—'],['conversion',counts.adRequests?Math.round(100*counts.adRewards/counts.adRequests)+'%':'—'],
      ['entriesByGame',Object.entries(generated).map(([id,count])=>games[id].name+' '+count).join(' · ')||'—'],
      ['matchesByTier',Object.keys(games).map(id=>games[id].name+' '+(example(id).match?.tier||'—')).join(' · ')]
    ].map(([key,value])=>`<div><dt>${key}</dt><dd>${esc(value)}</dd></div>`).join('')}</dl></details><form id="global-admin" class="global-admin">
    <fieldset><legend>Feature flags</legend>${Object.entries(flags).map(([key,value])=>check('flag.'+key,value)).join('')}</fieldset>
    <fieldset><legend>AI / ads</legend>${['model','initialLength','replyLength','maxInput','dailyCost','requestLimit','suggestions','prompt','adCountries','adPages','adFallback','questionsPerReward','bannerImage','bannerLink'].map(key=>input(key,settings[key])).join('')}
      <label>${copy('adminAdOutcome')} <select name="adOutcome">${['normal','adminNoAd','adminNetwork'].map(key=>`<option value="${key}" ${settings.adOutcome===key?'selected':''}>${copy(key)}</option>`).join('')}</select></label>
      ${check('failReply',settings.failReply)}</fieldset>
    <fieldset><legend>Lottery / locale</legend>${Object.entries(settings.enabledGames).map(([key,value])=>check('game.'+key,value)).join('')}${check('latest',settings.latest)}
      ${Object.entries(settings.enabledLanguages).map(([key,value])=>check('locale.'+key,value)).join('')}${['defaultLanguage'].map(key=>input(key,settings[key])).join('')}${Object.entries(settings.countryGames).map(([key,value])=>input('country.'+key,value)).join('')}</fieldset>
    <button class="primary">${copy('save')}</button></form>
    <form id="manual-draw" class="global-controls"><h3>${copy('adminManual')}</h3><select name="game" required aria-label="${copy('game')}">${options('')}</select><input name="numbers" required placeholder="1 2 3 4 5" aria-label="${copy('official')}"><input name="special" type="number" min="1" required aria-label="${copy('special')}"><button class="secondary">${copy('save')}</button></form>
      ${button('adminRecount','recount')}<h3>${copy('adminReview')}</h3>${Object.keys(games).map(id=>`<p>${games[id].name} ${hiddenExamples.has(id)?'—':button('hide','hide',`data-key="${id}"`)}</p>`).join('')}`);
  }
  document.addEventListener('change',event=>{
    const {id,value,checked} = event.target;
    if (event.target.name==='dream-game' && checked && enabled(value)) {
      selectedReadingGame=value;
      Object.assign(filters,{game:value,tier:'',page:0});
      write('lottery',value);
    }
    if (id==='demo-game' && enabled(value)) {demoGame=value;render();}
    if (id==='hall-tier' || id==='hall-sort') {
      filters[id.slice(5)]=value;
      filters.page=0;
      render();
      root.querySelector('#'+id)?.focus();
    }
    if (id==='dream-consent' && state.active) state.active.consent=checked;
  });
  document.addEventListener('input',event=>{
    if (event.target.id==='follow-question' && state.active) state.active.question=event.target.value;
  });
  document.addEventListener('submit',event=>{
    const form=event.target;
    if (form.id==='security-admin') return void updateSecurityAdmin(event,copy);
    if (form.id==='global-question' && state.active) {
      event.preventDefault();
      state.active.question=form.elements.question.value.trim();
      prompt(state.active);
    }
    if (!development) return;
    if (form.id==='global-admin') {
      event.preventDefault();
      const data=new FormData(form);
      for (const key of Object.keys(flags)) flags[key]=data.has('flag.'+key);
      for (const [key, value] of Object.entries(settings)) {
        if (typeof value==='boolean') settings[key]=data.has(key);
        if (typeof value==='string' && data.has(key)) settings[key]=data.get(key);
        if (typeof value==='number' && data.has(key)) settings[key]=Math.max(0,Number(data.get(key)));
      }
      settings.maxInput=Math.min(2000,Math.max(1,settings.maxInput));
      settings.questionsPerReward=1;
      for (const id of Object.keys(games)) settings.enabledGames[id]=data.has('game.'+id);
      for (const code of Object.keys(locales)) settings.enabledLanguages[code]=data.has('locale.'+code);
      for (const code of ['KR','US']) settings.countryGames[code]=data.get('country.'+code);
      render();
      notice(copy('saved'));
    }
    if (form.id==='manual-draw') {
      event.preventDefault();
      const data=new FormData(form);
      const id=data.get('game');
      const rule=enabled(id) && ruleFor(games[id],demoDate);
      const numbers=data.get('numbers').trim().split(/[\s,]+/).map(Number);
      const special=Number(data.get('special'));
      if (!rule || !validNumbers(numbers,rule.count,rule.max) || !validNumbers([special],1,rule.specialMax) ||
          (rule.special==='bonus' && numbers.includes(special))) {notice(copy('invalidDraw'));return;}
      demoDraws[id]={numbers:numbers.sort((a,b)=>a-b),special};
      notice(copy('drawSaved'));
    }
  });
  document.addEventListener('click',async event=>{
    const target=event.target.closest('[data-global]');
    if (!target) return;
    const action=target.dataset.global;
    const session=state.active;
    if (action==='open-lucky') return openLucky(session);
    if (action==='toggle-history') {
      if (shownHistory.has(lotteryId)) shownHistory.delete(lotteryId);
      else shownHistory.add(lotteryId);
      root.querySelector('#global-lottery').innerHTML=lotteryBody();
      root.querySelector('[data-global="toggle-history"]')?.focus();
      return;
    }
    if (action==='older') {
      const before=drawHistory.has(lotteryId)?drawHistory.get(lotteryId).before:draws.get(lotteryId)?.before;
      if (before) await load(before);
      root.querySelector('[data-global="older"],[data-global="toggle-history"]')?.focus();
      return;
    }
    if (action==='hall-example-story') {
      return modal(copy('hallLuckyDream'),`<p>${esc(copy('hallExampleFull'))}</p><p><strong>${copy('hallReading')}</strong> ${esc(copy('hallExampleReading'))}</p><p>${copy('hallFictionLabel')}</p>`);
    }
    if (action==='reload') return load();
    if (action==='legal' && target.dataset.key==='cookies') showPrivacyChoices();
    if (action==='allow'||action==='decline') {
      write('analytics',action);
      if (action==='allow') analytics();
      if (action==='decline') {
        revokeAnalytics();
        await clearStatsVisitor();
        if (document.querySelector('#optional-analytics')?.dataset.started) location.reload();
      }
      dialog.close();
    }
    if (action==='hall-game' && enabled(target.dataset.game)) return selectHallGame(target.dataset.game);
    if (action==='hall-retry') {void loadHall(true);return render();}
    if (action==='hall-next' || action==='hall-previous') {
      filters.page=Math.max(0,filters.page+(action==='hall-next'?1:-1));
      return render();
    }
    if (action==='hall-copy-code') {
      const code=dialog.querySelector('#hall-code')?.value.trim();
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        notice(getLanguage()==='ko'?'관리 코드를 복사했어요.':'Management code copied.');
      } catch {notice(copy('copyError'));}
      return;
    }
    if (action==='hall-manage') {
      modal(copy('hallManage'),`<label>${copy('hallCode')} <input id="hall-code" type="password"
        value="${esc(session?.management || read('hallManagement') || '')}" autocomplete="off"></label><p>${copy('hallPolicy')}</p>
        <div class="actions">${button('hallCopyCode','hall-copy-code')}${button('hallWithdraw','hall-withdraw')}${button('hallDelete','hall-delete')}</div>`);
      return;
    }
    if (action==='hall-withdraw' || action==='hall-delete') {
      const code=dialog.querySelector('#hall-code')?.value.trim();
      if (!code) return;
      target.disabled=true;
      try {
        const response=await fetch('/api/hall/manage',{
          method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(8500),
          body:JSON.stringify({code,action:action==='hall-withdraw'?'withdraw':'delete'})
        });
        if (!response.ok) throw Error('unavailable');
        if (action==='hall-delete' && read('hallManagement')===code) {
          write('hallManagement','');
          rememberReveal(null);
        }
        if (action==='hall-delete' && session?.management===code) {
          removeReading(session.createdAt);
          session.management=null;
          Object.assign(state,{active:null,dream:'',moods:[],answers:[],selectedWord:''});
          recoveredEntry=undefined;
        }
        hallLoading.clear();
        hallCache.clear();
        dialog.close();
        render();
        notice(copy('hallManaged'));
      } catch {notice(copy('unavailable'));}
      finally {target.disabled=false;}
      return;
    }
    if (action==='previous-lucky') {
      const previous=lastReading();
      if (previous?.entry) {
        recoveredEntry=previous.entry;
        modal(copy('lucky'),`<p>${esc(games[previous.game]?.name)}</p>${balls(recoveredEntry,[],false,games[previous.game])}<p>${copy('odds')}</p>${button('copy','copy-recovered')}`);
        return;
      }
      const receipt=revealReceipt();
      if (!receipt) return;
      target.disabled=true;
      try {
        const response=await fetch('/api/hall/numbers',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({receipt}),signal:AbortSignal.timeout(8500)
        });
        if ([403,404].includes(response.status)) {
          rememberReveal(null);
          render();
          notice(copy('unavailable'));
          return;
        }
        const data=await response.json();
        if (!response.ok) throw Error(data.error);
        if (data.record?.management) write('hallManagement',data.record.management);
        const lucky=data.lucky;
        recoveredEntry={numbers:lucky.main_numbers,special:lucky.special_numbers[0]??null};
        modal(copy('lucky'),`<p>${esc(games[lucky.game]?.name)}</p>${balls(recoveredEntry,[],false,games[lucky.game])}<p>${copy('odds')}</p>${button('copy','copy-recovered')}`);
      } catch (error) {notice(copy(dreamError(error)));}
      finally {target.disabled=false;}
      return;
    }
    if ((action==='copy' && session?.entry) || (action==='copy-recovered' && recoveredEntry)) {
      const {numbers,special}=action==='copy'?session.entry:recoveredEntry;
      try {await navigator.clipboard.writeText(numbers.join(', ')+(special===null?'':' + '+special));notice(copy('copied'));}
      catch {notice(copy('copyError'));}
    }
    if (action==='delete') {
      if (dialog.open) dialog.close();
      recoveredEntry=undefined;
      if (session) removeReading(session.createdAt);
      Object.assign(state,{active:null,answers:[],dream:'',moods:[],selectedWord:''});
      navigate('home');
      notice(copy('deleted'));
    }
    if (!development) return;
    if (action==='demo-lottery' && flags.lottery) {
      demoGame=enabled(lotteryId)?lotteryId:Object.keys(games).find(enabled);
      render();
    }
    if (action==='suggest' && session) {session.question=target.dataset.question;render();prompt(session);}
    if (action==='cancel') cancel(session);
    if (action==='prepare' && session && !session.reward && session.status!=='loading') {
      session.status='loading';
      counts.adRequests++;
      modal(copy('rewardTitle'),`<p role="status">${copy('loading')}</p>${button('rewardLater','cancel')}`);
      const outcome=await testAd.prepare();
      if (state.active!==session || session.status!=='loading') return;
      if (outcome==='normal') {
        session.status='ready';
        modal(copy('rewardReady'),`<p>${copy('mock')}</p>${button('rewardFinish','complete')}${button('rewardLater','cancel')}`);
      } else {
        session.status=outcome==='adminNoAd'?'rewardNone':'rewardNetwork';
        dialog.close();
        render();
      }
    }
    if (action==='complete' && session?.status==='ready') {
      session.reward=testAd.complete(session.question);
      counts.adRewards++;
      dialog.close();
      await answer(session);
    }
    if (action==='hide') {hiddenExamples.add(target.dataset.key);render();}
    if (action==='recount') {Object.keys(games).forEach(example);notice(copy('saved'));}
  });

  function privacyFromLink() {
    if (location.hash==='#privacy-choices') showPrivacyChoices();
  }
  window.addEventListener('hashchange',privacyFromLink);
  queueMicrotask(privacyFromLink);
  function savedHallPreview(session) {
    const status=session.hallSummary?.status;
    if (!status) return '';
    const saved=status==='saved' && session.hallSummary.summary;
    return panel(copy('hallPreviewTitle'),saved
      ? `<p class="hall-summary-status" role="status">${copy('hallPreviewSaved')}</p>${hallSummaryView(saved,{copy,esc})}`
      : `<p class="hall-summary-status" role="status">${copy(status==='withheld'?'hallPreviewWithheld':'hallPreviewUnavailable')}</p>`);
  }
  return {savedHallPreview,storyChoices:()=>storyChoices,dreamError,previousLucky,shareLucky,liveReports:()=>liveReports, otherLanguage:()=>Object.keys(locales).find(code=>code!==getLanguage()&&supported(code)), copy, flags, settings, navigation, info, demo, articleLinks, admin, hall, lottery, lucky, readingGameField, question, ads, development,
    initial: async (input,onRequest=()=>{})=>{
      const game=flags.lucky ? (enabled(input.game)?input.game:readingGame()) : null;
      if (liveReports) {
        const {report,hall,record,hallSummary}=await requestDream({
          request_type:'initial',story_notice:storyChoices?'text-v1':undefined,dream_text:input.text,moods:input.moods,locale:getLanguage(),game:game??'lotto645'
        },()=>{measure('dream_start');onRequest();});
        const result={
          title:report.title || copy('articleTitle'),summary:report.summary,
          overview:report.interpretation,traditional:report.traditional_interpretation,
          psychological:report.psychological_interpretation,message:report.daily_message,
          tags:report.symbols.map(symbol=>symbol.name),
          elements:report.symbols.map(symbol=>({name:symbol.name,
            description:[symbol.context,symbol.meaning].filter(Boolean).join(' ')})),
          areas:report.life_areas.map(area=>[area.category,area.interpretation])
        };
        const normalized=normalizedLucky(report.lucky_numbers);
        if (report.status==='ok') measure('dream_complete');
        if (normalized) measure('lucky_number_issued');
        const hallReceipt=hall?.receipt;
        if (normalized && hallReceipt) rememberReveal(hallReceipt);
        if (normalized && record?.management) write('hallManagement',record.management);
        return {source:'live',input,result,report,game:game??'lotto645',entry:null,...normalized,hallReceipt,
          luckyError:report.status==='ok' && !normalized && !hallReceipt,
          management:record?.management,round:record?.round,hallSummary};
      }
      onRequest();
      const session=await mockDream.initial({input,interpret,game});
      if (session.entry) {
        const tags=session.result.tags.join(', ');
        session.entry.generation_summary=getLanguage()==='ko'
          ? `꿈 내용과 선택한 감정, 해몽 키워드(${tags || motif(session)})를 조합해 복권 규칙에 맞춰 만든 예시 번호입니다.`
          : `Sample numbers generated from your dream, selected emotions and reading keywords (${tags || motif(session)}) using the selected lottery rules.`;
      }
      counts.initialReadings++;
      if(session.game) generated[session.game]=(generated[session.game]??0)+1;
      return session;
    },
    title: session=>session.result.title ?? (copy('articleTitle')+' · '+motif(session))};
}
