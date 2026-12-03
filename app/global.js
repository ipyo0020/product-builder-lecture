import ko from './locales/ko.js';
import en from './locales/en.js';
import {articles} from './locales/symbol-pages.js';
import {lotterySnapshots} from './lottery-snapshots.js';
import {context, development, flags, read, settings, write} from './config.js';
import {compare, games, ruleFor, scheduledDraw, validNumbers} from './lottery.js';
import {mockDream, testAd} from './mock.js';

const locales = {ko,en};
const supported = value => Object.hasOwn(locales,value) && settings.enabledLanguages[value];
let country, live = false, liveReports = false, liveStatus = 'live', lotteryId;
const draws = new Map();
const filters = {game:'',date:'',tier:''};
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

export function initialLanguage() {
  const path = location.pathname.split('/')[1];
  const manual = read('language');
  const browser = navigator.language?.toLowerCase().split('-')[0];
  return (supported(path) && path) || (supported(manual) && manual) || (supported(browser) && browser) || 'en';
}
export function metadata(language) {
  const origin = 'https://product-builder-lecture-5sa.pages.dev';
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
  canonical.href = origin+'/'+language+'/';
}
export function analytics() {
  const template = document.querySelector('#optional-analytics');
  if (development || read('analytics') !== 'allow' || !template || template.dataset.started) return;
  template.dataset.started = 'true';
  for (const original of template.content.querySelectorAll('script')) {
    const script = document.createElement('script');
    for (const {name,value} of original.attributes) script.setAttribute(name,value);
    script.textContent = original.textContent;
    document.head.append(script);
  }
}

export function installGlobal({getLanguage, changeLanguage, root, renderChrome, render, state, esc, panel, modal, notice, navigate, interpret, followup}) {
  const copy = key => locales[getLanguage()][key];
  const counts = {initialReadings:0,followups:0,adRequests:0,adRewards:0};
  const generated = {};
  const button = (label, action, data='') => `<button type="button" class="secondary" data-global="${action}" ${data}>${copy(label)}</button>`;
  const enabled = id => Object.hasOwn(games,id) && settings.enabledGames[id];
  const options = (selected, placeholder='select') => `<option value="">${copy(placeholder)}</option>`+
    Object.entries(games).filter(([id])=>enabled(id)).map(([id,game])=>`<option value="${id}" ${id===selected?'selected':''}>${game.name}</option>`).join('');
  const specialLabel = game => game===games.powerball ? 'Powerball' : game===games.mega ? 'Mega Ball' : copy('bonus');
  const balls = (data, matched=[], specialMatch=false, game=games[lotteryId]) =>
    `<ul class="lotto-numbers">${data.numbers.map(number=>`<li class="${matched.includes(number)?'matched':''}">${number}</li>`).join('')}${data.special == null ? '' :
      `<li class="lotto-bonus ${specialMatch?'matched':''}" aria-label="${specialLabel(game)} ${data.special}">${data.special}</li>`}</ul>`;
  const motif = session => session.result.tags[0] ?? session.result.elements[0]?.name ?? copy('motif');
  const localTime = value => new Intl.DateTimeFormat(getLanguage(),{dateStyle:'medium',timeStyle:'short'}).format(new Date(value));

  const manual = read('lottery');
  if (enabled(manual)) lotteryId=manual;

  context().then(info => {
    country = info.country;
    live = info.liveLottery === true;
    if (live && !development) flags.lottery = true;
    liveReports = !development && info.dreamReports === true;
    if (liveReports) {
      flags.interpretation = true;
      flags.lucky = info.dreamLucky === true;
      renderChrome();
      render();
    }
    const regionalGame=settings.countryGames[country];
    if (lotteryId==null && enabled(regionalGame)) lotteryId=regionalGame;
    const browser = navigator.language?.toLowerCase().split('-')[0];
    if (!read('language') && !supported(location.pathname.split('/')[1]) && !supported(browser)) {
      changeLanguage(country==='KR' && supported('ko') ? 'ko' : supported(settings.defaultLanguage) ? settings.defaultLanguage : 'en',false);
    } else {
      const lotteryBox = root.querySelector('#global-lottery');
      if (lotteryBox) {
        lotteryBox.innerHTML = lotteryBody();
        if (live && enabled(lotteryId) && !draws.has(lotteryId) && liveStatus==='live') void load();
      }
    }
  });

  async function load(before) {
    const id = lotteryId;
    if (!enabled(id)) return;
    const view = draws.get(id);
    if (view?.status === 'loading') return;
    draws.set(id,{...view,status:'loading'});
    liveStatus = 'live';
    const redraw = () => {
      const box = root.querySelector('#global-lottery');
      if (box) box.innerHTML = lotteryBody();
    };
    redraw();
    try {
      if (!live) throw Error('Live API disabled');
      const params = new URLSearchParams({game:id});
      if (before) params.set('before',before);
      const response = await fetch('/api/lottery?'+params,{signal:AbortSignal.timeout(8500)});
      const data = await response.json();
      if (data.kind !== 'official') throw Error('Unknown feed');
      draws.set(id,before ? {...view,status:data.status,draws:[...(view?.draws ?? []),...(data.draws ?? [])],before:data.draws ? data.before : before} : data);
    } catch {
      draws.set(id,{...view,status:view?.draws?.length?'stale':'unavailable'});
    }
    if (lotteryId===id) redraw();
  }

  function lotteryBody() {
    const game = games[lotteryId];
    const view = draws.get(lotteryId);
    const lastVerified = lotterySnapshots[lotteryId];
    const latest = view?.draws?.[0];
    const verified = lastVerified && (!latest || latest.date<lastVerified.draw.date) ? lastVerified : null;
    const snapshot = verified ? `<h3>${copy('verifiedDraw')}</h3><p>${copy('date')} · ${verified.draw.date}${verified.draw.id===verified.draw.date?'':' · '+verified.draw.id}</p>${balls(verified.draw)}<p>${specialLabel(game)} · ${verified.draw.special}</p>
      <p><a href="${verified.source}">${copy('source')}</a> · ${copy('verifiedOn')} ${verified.verifiedOn}</p>` : '';
    const next = game && (view?.next ?? scheduledDraw(game));
    return `<label>${copy('game')} <select id="global-game">${options(lotteryId)}</select></label>`+
      (development ? ` <label><select id="global-data" aria-label="${copy('source')}"><option value="live">${copy('live')}</option><option value="demo" ${liveStatus==='demo'?'selected':''}>${copy('examples')}</option></select></label>` : '')+
      (next ? `<p>${copy('next')} · <time>${next.date} ${next.time}</time> (${next.zone})</p>` : '')+
      (development && liveStatus==='demo' && game ? demoBody(lotteryId) : snapshot + (view ? `
      <div aria-live="polite">${['loading','unavailable','delayed','stale'].includes(view.status)?`<p>${copy(view.status)}</p>`:''}</div>
      ${view.draws?.length ? `<h3>${copy(verified?'official':'latestWinningNumbers')}</h3>`+view.draws.map((draw,index)=>index===0 ?
        `<p>${copy('date')} · <time>${esc(draw.date)}</time>${draw.id===draw.date?'':' · '+esc(draw.id)}</p>${balls(draw)}<p>${specialLabel(game)} · ${draw.special}</p>` :
        `<details><summary>${esc(draw.date)} · ${esc(draw.id)}</summary>${balls(draw)}</details>`).join('') : ''}
      ${view.source ? `<p><a href="${esc(view.source)}">${copy('source')}</a> ${view.updatedAt?'· '+copy('updated')+' '+localTime(view.updatedAt):''}</p>`:''}
      ${view.before ? button('older','older') : ''}
      ${view.status==='unavailable'||view.status==='stale' ? button('retry','reload') : ''}` :
      !live ? `<p role="status">${copy('unavailable')}</p>` : ''));
  }
  function lottery() {
    if (!settings.latest) return '';
    if (!flags.lottery && development) return '';
    if (flags.lottery && live && enabled(lotteryId) && !draws.has(lotteryId) && liveStatus==='live') queueMicrotask(()=>load());
    return panel(copy('lottery'),`<div id="global-lottery" class="global-controls">${lotteryBody()}</div>`);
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
    return `<p>${copy('mock')}</p>${balls(draw)}<p>${copy('stats')} · 1</p><p>${copy('matches')} · ${tiers.map((_,index)=>`${index+1}: ${match?.tier===index+1?1:0}`).join(' / ')}</p>
      <p>${copy('lotteryNote')}</p>${flags.hall?`<a href="#hall">${copy('hall')}</a>`:''}`;
  }
  function hall() {
    const code = getLanguage();
    const examples = Object.keys(games).filter(id=>enabled(id)&&!hiddenExamples.has(id)).map(example)
      .filter(({id,draw,match})=>(!filters.game||filters.game===id)&&(!filters.date||filters.date===draw.date)&&match?.tier&&(!filters.tier||filters.tier===String(match.tier)));
    return panel(copy('hall'),`<p>${copy('mock')} · ${copy('lotteryNote')}</p><div class="global-controls">
      <label>${copy('game')} <select id="hall-game">${options(filters.game,'all')}</select></label>
      <label>${copy('date')} <input type="date" id="hall-date" value="${filters.date}"></label>
      <label>${copy('tier')} <select id="hall-tier"><option value="">${copy('all')}</option>${Array.from({length:9},(_,i)=>`<option ${filters.tier===String(i+1)?'selected':''}>${i+1}</option>`).join('')}</select></label></div>
      ${examples.map(({id,draw,entry,match})=>`<article class="global-example"><h3>${demoTitles[code]}</h3><p>${games[id].country} · ${games[id].name} · ${draw.date} · ${copy('tier')} ${match.tier}</p>
      <p>${demoDream[code]}</p><p>${demoReading[code]}</p><p>${copy('lucky')}</p>${balls(entry,match.matched,match.special,games[id])}<p>${copy('examples')}</p>${balls(draw,match.matched,match.special,games[id])}
      <p>${copy('reason')} · ${demoTitles[code]}</p><p>${copy('generated')} · ${localTime(entry.createdAt)}</p></article>`).join('')||`<p>${copy('noMatch')}</p>`}`);
  }

  function lucky(session) {
    if (!flags.lucky || !session.entry) return flags.lucky ? panel(copy('game'),`<select id="global-game" aria-label="${copy('game')}">${options(lotteryId)}</select>`) : '';
    const entry = session.entry;
    return panel(copy('lucky'),`<p>${games[session.game].name}${session.source==='live'?'':' · '+copy('mock')}</p>${balls(entry,[],false,games[session.game])}
      <details><summary>${copy(session.source==='live'?'luckyReason':'reason')}</summary><ul>${[...entry.numbers,...(entry.special===null?[]:[entry.special])].map((number,index)=>`<li>${number} · ${esc(session.result.tags[index%Math.max(1,session.result.tags.length)]??motif(session))}</li>`).join('')}</ul></details>
      <p>${copy('odds')}</p>${button('copy','copy')}`);
  }
  function question(session) {
    if (session.source==='live') return panel(copy('ask'),
      `<ul>${session.result.suggestions.map(question=>`<li>${esc(question)}</li>`).join('')}</ul><p>${copy('liveFollowupLater')}</p>`);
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
  function livePrivacy() {
    return `<p>${copy('livePrivacy')}</p>${button('delete','delete')}`;
  }
  function consent(session) {
    return `<p><label><input type="checkbox" id="dream-consent" ${session.consent?'checked':''}> ${copy('accepted')}</label></p><p>${copy('consentInfo')}</p>${button('delete','delete')}`;
  }
  function articleLinks(home = false) {
    const code = getLanguage();
    return panel(copy(home?'dictionary':'articleTitle'),
      `<div class="chips">${Object.entries(articles).map(([slug,variants])=>`<a class="chip" href="/${code}/dictionary/${slug}/">${esc(variants[code==='ko'?0:1][0])}</a>`).join('')}</div>
       ${home?`<div class="actions"><a class="primary" href="#dictionary">${copy('searchDictionary')}</a></div>`:''}`);
  }
  function navigation() {
    const links = [['home','homeMenu'],['dictionary','dictionary'],['lottery','lottery'],['info','menuMore']];
    if (development) links.push(['demo','demo']);
    return links.map(([route,key])=>`<a href="#${route}">${copy(key)}</a>`).join('');
  }
  function info() {
    const code=getLanguage();
    const pages=['about','contact','terms','privacy','ads'];
    return panel(copy('menuMore'),`<div class="chips">${pages.map(key=>`<a class="chip" href="/${code}/${key}/">${copy(key)}</a>`).join('')}${button('cookies','legal','data-key="cookies"')}</div>`);
  }
  function demo(examples) {
    return panel(copy('demo'),`<p>${copy('demoIntro')}</p><h3>${copy('demoDreams')}</h3><p>${copy('demoSteps')}</p><div class="chips">${examples}</div>
      <div class="global-links">
        <a class="chip" href="#dictionary">${copy('dictionary')}</a>
        ${flags.lottery?`<button type="button" class="chip" data-global="demo-lottery">${copy('demoResults')}</button>`:''}
        ${flags.hall?`<a class="chip" href="#hall">${copy('demoHall')}</a>`:''}
        <a class="chip" href="#admin">${copy('demoAdmin')}</a>
      </div>`);
  }
  function legal() {
    return `<div class="global-links">${['about','contact','terms','privacy','ads','cookies'].map(key=>`<button type="button" class="text-button" data-global="legal" data-key="${key}">${copy(key)}</button>`).join(' ')}
    ${development?`<a href="#admin">${copy('admin')}</a>${flags.hall?' <a href="#hall">'+copy('hall')+'</a>':''}`:''}</div>`;
  }
  function ads(placement) {
    if (!development || !settings.adPages.split(',').map(value=>value.trim()).includes(placement)) return '';
    const allowed = settings.adCountries.split(',').map(value=>value.trim()).filter(Boolean);
    if (allowed.length && !allowed.includes(country)) return '';
    return [['adsense',true],['coupang',country==='KR'],['ownAds',true]].filter(([key,eligible])=>flags[key]&&eligible)
      .map(([key])=>`<aside class="ad-slot" aria-label="${copy('ads')}">${key} · ${copy('mock')}</aside>`).join('');
  }
  function admin() {
    const input = (key,value) => `<label>${key} <input name="${key}" value="${esc(value)}" ${typeof value==='number'?'type="number" min="0"':''}></label>`;
    const check = (name,value) => `<label><input type="checkbox" name="${name}" ${value?'checked':''}> ${name}</label>`;
    return panel(copy('admin'),`<p>${copy('mock')}</p><details><summary>${copy('metrics')}</summary><dl class="details">${[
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
    if (id==='global-game') {
      lotteryId=enabled(value)?value:'';
      write('lottery',lotteryId);
      render();
    }
    if (id==='global-data') { liveStatus=value; render(); }
    if (id.startsWith('hall-')) {
      const field=id.slice(5);
      filters[field]=value;
      render();
      document.getElementById(id)?.focus();
    }
    if (id==='dream-consent' && state.active) state.active.consent=checked;
  });
  document.addEventListener('input',event=>{
    if (event.target.id==='follow-question' && state.active) state.active.question=event.target.value;
  });
  document.addEventListener('submit',event=>{
    const form=event.target;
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
    if (action==='older') return load(draws.get(lotteryId)?.before);
    if (action==='reload') return load();
    if (action==='legal') {
      const key=target.dataset.key;
      if (!['about','contact','terms','privacy','ads','cookies'].includes(key)) return;
      const body=key==='cookies'?`<p>${copy('privacyBody')}</p>${button('allow','allow')}${button('decline','decline')}`:`<p>${copy('legalDraft')}</p><p>${copy(key+'Body')}</p>`;
      modal(copy(key),body);
    }
    if (action==='allow'||action==='decline') {
      write('analytics',action);
      if (action==='allow') analytics();
      if (action==='decline' && document.querySelector('#optional-analytics').dataset.started) location.reload();
      dialog.close();
    }
    if (action==='copy' && session?.entry) {
      const {numbers,special}=session.entry;
      try {await navigator.clipboard.writeText(numbers.join(', ')+(special===null?'':' + '+special));notice(copy('copied'));}
      catch {notice(copy('copyError'));}
    }
    if (action==='delete') {
      Object.assign(state,{active:null,answers:[],dream:'',moods:[],selectedWord:''});
      navigate('home');
      notice(copy('deleted'));
    }
    if (!development) return;
    if (action==='demo-lottery' && flags.lottery) {
      if (!enabled(lotteryId)) lotteryId=Object.keys(games).find(enabled);
      liveStatus='demo';
      navigate('lottery');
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
    if (location.hash==='#privacy-choices') {
      modal(copy('cookies'),`<p>${copy('privacyBody')}</p>${button('allow','allow')}${button('decline','decline')}`);
    }
  }
  window.addEventListener('hashchange',privacyFromLink);
  queueMicrotask(privacyFromLink);
  return {liveReports:()=>liveReports, otherLanguage:()=>Object.keys(locales).find(code=>code!==getLanguage()&&supported(code)), copy, flags, settings, legal, navigation, info, demo, articleLinks, admin, hall, lottery, lucky, question, consent, livePrivacy, ads, development,
    initial: async input=>{
      const game=flags.lucky&&enabled(lotteryId)?lotteryId:null;
      if (liveReports) {
        const response=await fetch('/api/dream',{
          method:'POST', headers:{'Content-Type':'application/json'}, signal:AbortSignal.timeout(30000),
          body:JSON.stringify({dream:input.text,moods:input.moods,language:getLanguage(),game})
        });
        const data=await response.json();
        if (!response.ok) throw Error(data.error);
        const result={...data.report,tags:data.report.elements.map(element=>element.name),
          areas:data.report.areas.map(({area,description})=>[copy('area_'+area),description])};
        return {source:'live', input,result,game:data.game,entry:data.entry};
      }
      const session=await mockDream.initial({input,interpret,game});
      counts.initialReadings++;
      if(session.game) generated[session.game]=(generated[session.game]??0)+1;
      return session;
    },
    title: session=>session.result.title ?? (copy('articleTitle')+' · '+motif(session))};
}
