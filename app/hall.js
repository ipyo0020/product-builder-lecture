import {generalGuide} from './hall-guides.js';

const labels = {
  ko:{lotto645:'한국 로또 6/45',powerball:'미국 Powerball',mega:'미국 Mega Millions'},
  en:{lotto645:'Korea Lotto 6/45',powerball:'US Powerball',mega:'US Mega Millions'}
};
export const lotteryLabel = (id,language) => (labels[language] ?? labels.en)[id];

const examples = {
  lotto645:{round:1254,date:'2026-12-12',numbers:[4,11,18,26,32,42],winning:[4,11,18,26,32,41],bonus:7,matched:[4,11,18,26,32]},
  powerball:{round:20261212,date:'2026-12-12',numbers:[4,11,18,26,42],winning:[4,11,18,26,41],special:7,bonus:7,matched:[4,11,18,26],bonus_matched:true},
  mega:{round:20261211,date:'2026-12-11',numbers:[4,11,18,26,42],winning:[4,11,18,26,41],special:7,bonus:7,matched:[4,11,18,26],bonus_matched:true}
};

export function hallView({copy,esc,panel,balls,games,game,filters,data,button,official,hideExamples,statistics,language,enabled=()=>true}) {
  const records = data?.records ?? [];
  const tierText = tier => copy('hallTier').replace('{tier}',tier);
  const flag = id => games[id].country==='KR'?'🇰🇷':'🇺🇸';
  const gameTabs = Object.keys(games).filter(enabled).map(id=>
    `<button type="button" class="hall-game-tab" role="tab" id="hall-tab-${id}" aria-controls="hall-game-panel"
      data-global="hall-game" data-game="${id}" aria-selected="${id===game}" tabindex="${id===game?0:-1}"><span aria-hidden="true">${flag(id)}</span> ${esc(lotteryLabel(id,language))}</button>`).join('');
  const tiers = ['',...games[game].rules.at(-1).tiers.map((_,index)=>index+1)].map(tier=>
    `<option value="${tier}" ${String(tier)===filters.tier?'selected':''}>${tier?tierText(tier):copy('all')}</option>`).join('');
  const sorts = ['latest','tier','round'].map(sort=>
    `<option value="${sort}" ${sort===filters.sort?'selected':''}>${copy('hallSort_'+sort)}</option>`).join('');
  const secondary = (label,text)=>`<p><strong>${label}</strong> ${esc(text)}</p>`;
  const numbers = item=>`<p>${copy('hallProvided')}</p>${balls({numbers:item.numbers,special:item.special},
    game==='lotto645' && item.bonus_matched?[...item.matched,item.bonus]:item.matched,game!=='lotto645' && Boolean(item.bonus_matched),games[game])}
    <p>${copy('official')} · ${game==='lotto645'?copy('bonus'):game==='powerball'?'Powerball':'Mega Ball'} ${esc(item.bonus)}</p>${balls({numbers:item.winning,special:item.bonus},item.matched,Boolean(item.bonus_matched),games[game])}
    <p class="hall-match-summary"><span class="hall-match-count">${copy('hallMatchCount').replace('{count}',item.matched.length)}</span>${item.bonus_matched?' · '+copy('hallBonusMatch'):''}</p>`;
  const drawLabel=item=>`<p>${esc(lotteryLabel(game,language))} · ${copy('hallRound')} ${esc(item.round)}${item.date?` · <time datetime="${esc(item.date)}">${esc(item.date)}</time>`:''}</p>`;
  const tags=keywords=>`<div class="hall-keywords">${keywords.map(word=>`<span>${esc(word)}</span>`).join('')}</div>`;
  function guideView(item,index) {
    const guide=item.generalGuide?.kind==='general' ? item.generalGuide :
      generalGuide(game,item.round,language,(filters.page||0)*20+index);
    const lang=language==='ko'?'ko':'en';
    const destination=lang==='en' && ['호랑이','싸움','나비'].includes(guide.slug)
      ? '/en/dictionary/' : '/'+lang+'/dictionary/'+encodeURIComponent(guide.slug)+'/';
    return `<section class="hall-dream-card hall-general" data-guide="general">
      <div class="hall-guide-type"><span aria-hidden="true">✦</span> ${copy('hallGeneral')}</div>
      <p class="hall-guide-note">${copy('hallGeneralNote')}</p>
      <h4>${esc(guide.title)}</h4>
      ${tags(guide.keywords)}
      ${secondary(copy('hallScene'),guide.scene)}
      ${secondary(copy('hallReading'),guide.interpretation)}
      <a href="${destination}">${copy('hallDictionary')} <span aria-hidden="true">→</span></a>
    </section>`;
  }
  const card = (item,index)=>`<article class="global-example hall-card hall-celebration lottery-match-emphasis">
    <div class="hall-celebrate-heading"><span aria-hidden="true">🏆</span>
      <h3>${copy('hallCongratulations')} · ${tierText(item.tier)}</h3></div>
    ${drawLabel(item)}${numbers(item)}
    ${item.summary ? `<section class="hall-dream-card">
      <div class="hall-guide-type">☾ ${copy('hallApproved')}</div>
      <h4>${esc(item.summary.title)}</h4>
      ${tags(item.summary.keywords??[])}
      ${secondary(copy('hallDream'),item.summary.content)}
      ${secondary(copy('hallReading'),item.summary.interpretation)}
      ${item.reference ? `<small>${copy('hallPublicationReference')} · ${esc(item.reference)}</small>` : ''}
    </section>` : guideView(item,index)}
    </article>`;
  const hasMatches=records.length>0 || data?.stats?.matches>0 || data?.hasPublishedStories;
  const showEmpty=Boolean(data && !data.error && !hasMatches && !hideExamples);
  const sample = examples[game];
  const empty = `<section class="hall-empty-story">
    <img src="/app/mongmong-hall-empty.webp" width="400" height="400" alt="" loading="lazy">
    <div><h3>${copy('hallNoStory')}</h3>
    <p>${copy('hallStoryGrowing')}</p><strong>${copy('hallFirstStory')}</strong>
    <a class="primary" href="#home">${copy('hallStartDream')}</a></div></section>`;
  const example = `<article class="global-example hall-card hall-celebration lottery-match-emphasis">
    <div class="hall-celebrate-heading"><span aria-hidden="true">🏆</span><div>
    <p class="hall-fiction-label">${copy('hallFictionLabel')}</p><h3>${copy('hallCongratulations')} · ${tierText(3)}</h3></div></div>
    ${drawLabel(sample)}${numbers(sample)}
    ${secondary(copy('hallLuckyDream'),copy('hallExampleDream'))}
    ${secondary(copy('hallReading'),copy('hallExampleReading'))}
    ${button('hallReadExample','hall-example-story')}</article>`;
  return `<header class="page-intro"><h1>${copy('hallTitle')}</h1><p>${copy('hallLead')}</p><p>${copy('hallIntro')}</p></header>
    <div class="hall-game-tabs" role="tablist" aria-label="${copy('game')}">${gameTabs}</div>
    <div id="hall-game-panel" role="tabpanel" aria-labelledby="hall-tab-${game}" tabindex="0">
    ${panel(copy('hall'),`${official}
    ${statistics}
    <div class="global-controls hall-filters">
      <label>${copy('tier')} <select id="hall-tier">${tiers}</select></label>
      <label>${copy('hallSort')} <select id="hall-sort">${sorts}</select></label>
    </div>
    <div aria-live="polite">${data?.error ? `<p>${copy('unavailable')}</p>${button('retry','hall-retry')}` :
      !data ? `<p>${copy('loading')}</p>` :
      records.length ? `<div class="hall-cards">${records.map(card).join('')}</div>` : (hasMatches ? `<p>${copy('noMatch')}</p>` : '')}</div>
    <div class="actions">${filters.page ? button('hallPrevious','hall-previous'):''}${data?.hasMore?button('hallNext','hall-next'):''}</div>
    ${showEmpty ? empty+example : ''}
    <p>${copy('hallNotice')}</p><p class="hall-guide"><a href="/${language==='ko'?'ko':'en'}/about/#hall-guide">${copy('hallGuideLink')}</a></p>`)}</div>`;
}
