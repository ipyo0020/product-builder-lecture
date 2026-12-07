export function hallView({copy,esc,panel,balls,games,game,filters,data,button,official,hideExamples,statistics}) {
  const stats = data?.stats ?? {};
  const records = data?.records ?? [];
  const tierText = tier => copy('hallTier').replace('{tier}',tier);
  const gameTabs = Object.entries(games).map(([id,item])=>
    `<button type="button" class="chip" data-global="hall-game" data-game="${id}" aria-pressed="${id===game}">${esc(item.name)}</button>`).join('');
  const tiers = ['',...games[game].rules.at(-1).tiers.map((_,index)=>index+1)].map(tier=>
    `<option value="${tier}" ${String(tier)===filters.tier?'selected':''}>${tier?tierText(tier):copy('all')}</option>`).join('');
  const sorts = ['latest','tier','round'].map(sort=>
    `<option value="${sort}" ${sort===filters.sort?'selected':''}>${copy('hallSort_'+sort)}</option>`).join('');
  const secondary = (label,text)=>`<p><strong>${label}</strong> ${esc(text)}</p>`;
  const numbers = (item,fiction=false)=>`<p>${copy('hallProvided')}</p>${balls({numbers:item.numbers,special:item.special},
    game==='lotto645' && item.bonus_matched?[...item.matched,item.bonus]:item.matched,game!=='lotto645' && Boolean(item.bonus_matched),games[game])}
    <p>${copy(fiction?'hallExample':'official')} · ${game==='lotto645'?copy('bonus'):game==='powerball'?'Powerball':'Mega Ball'} ${esc(item.bonus)}</p>${balls({numbers:item.winning,special:item.bonus},item.matched,Boolean(item.bonus_matched),games[game])}
    <p>${copy('hallMatchCount').replace('{count}',item.matched.length)}${item.bonus_matched?' · '+copy('hallBonusMatch'):''}</p>`;
  const card = item=>`<article class="global-example hall-card">
    <h3>${tierText(item.tier)} · ${esc(item.summary?.title || copy('hallAnonymous'))}</h3>
    <p>${esc(games[game].name)} · ${copy('hallRound')} ${esc(item.round)}</p>
    ${numbers(item)}
    ${item.summary ? [
      secondary(copy('hallDream'),item.summary.content),
      secondary(copy('hallSummary'),item.summary.interpretation),
      item.reference ? secondary(copy('hallPublicationReference'),item.reference) : ''
    ].join('') : `<p>${copy('hallPrivate')}</p>`}
    </article>`;
  const fixtures = [
    {tier:1,numbers:[4,11,18,26,32,41],matched:[4,11,18,26,32,41]},
    {tier:3,numbers:[4,11,18,26,32,42],matched:[4,11,18,26,32]},
    {tier:5,numbers:[4,11,18,27,33,42],matched:[4,11,18]}
  ];
  const examples = game==='lotto645' && !hideExamples ? fixtures.filter(item=>!filters.tier || filters.tier===String(item.tier))
    .map(item=>`<article class="global-example hall-card"><h3>${copy('hallExample')} · ${tierText(item.tier)}</h3>
      <p><strong>${copy('hallFiction')}</strong> · ${copy('hallFictionNote')}</p>
      ${numbers({...item,winning:fixtures[0].numbers,bonus:7},true)}</article>`).join(''):'';
  const noRows = (stats.matches??0)>0 ? `<p>${copy('noMatch')}</p>` :
    `<p>${copy('hallEmpty')}</p><p>${copy('hallEmptyDetail')}</p>${examples?`<div class="hall-cards hall-fixtures">${examples}</div>`: ''}`;
  return `<header class="page-intro"><h1>${copy('hallTitle')}</h1><p>${copy('hallLead')}</p><p>${copy('hallIntro')}</p></header>
    ${statistics}
    ${panel(copy('hall'),`<nav class="chips" aria-label="${copy('game')}">${gameTabs}</nav>
    ${official}
    <div class="global-controls hall-filters">
      <label>${copy('tier')} <select id="hall-tier">${tiers}</select></label>
      <label>${copy('hallSort')} <select id="hall-sort">${sorts}</select></label>
    </div>
    <div aria-live="polite">${data?.error ? `<p>${copy('unavailable')}</p>${button('retry','hall-retry')}` :
      !data ? `<p>${copy('loading')}</p>` :
      records.length ? `<div class="hall-cards">${records.map(card).join('')}</div>` : noRows}</div>
    <div class="actions">${filters.page ? button('hallPrevious','hall-previous'):''}${data?.hasMore?button('hallNext','hall-next'):''}</div>
    <p>${copy('hallPolicy')}</p><p>${copy('hallNotice')}</p>`)}`;
}

