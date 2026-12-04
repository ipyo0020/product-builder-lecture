export function hallView({copy,esc,panel,balls,games,game,filters,data,button,number,official,hideExamples}) {
  const stats = data?.stats ?? {};
  const records = data?.records ?? [];
  const tierText = tier => copy('hallTier').replace('{tier}',tier);
  const gameTabs = Object.entries(games).map(([id,item])=>
    `<button type="button" class="chip" data-global="hall-game" data-game="${id}" aria-pressed="${id===game}">${esc(item.name)}</button>`).join('');
  const tiers = ['',1,2,3,4,5].map(tier=>
    `<option value="${tier}" ${String(tier)===filters.tier?'selected':''}>${tier?tierText(tier):copy('all')}</option>`).join('');
  const sorts = ['latest','tier','round'].map(sort=>
    `<option value="${sort}" ${sort===filters.sort?'selected':''}>${copy('hallSort_'+sort)}</option>`).join('');
  const counts = [['hallGenerated','generated'],['hallUnique','unique'],['hallMatches','matches']]
    .map(([label,key])=>[copy(label),stats[key]??0]);
  for (let tier=1;tier<=5;tier++) counts.push([tierText(tier),stats['t'+tier]??0]);
  const totals = `<dl class="hall-stats">${counts.map(([label,value])=>
    `<div><dt>${label}</dt><dd>${number(value)}</dd></div>`).join('')}</dl>`;
  const secondary = (label,text)=>`<p><strong>${label}</strong> ${esc(text)}</p>`;
  const numbers = (item,fiction=false)=>`<p>${copy('hallProvided')}</p>${balls({numbers:item.numbers},
    item.bonus_matched?[...item.matched,item.bonus]:item.matched,false,games[game])}
    <p>${copy(fiction?'hallExample':'official')} · ${copy('bonus')} ${esc(item.bonus)}</p>${balls({numbers:item.winning,special:item.bonus},item.matched,Boolean(item.bonus_matched),games[game])}
    <p>${copy('hallMatchCount').replace('{count}',item.matched.length)}${item.bonus_matched?' · '+copy('hallBonusMatch'):''}</p>`;
  const card = item=>`<article class="global-example hall-card">
    <h3>${tierText(item.tier)} · ${esc(item.summary?.title || copy('hallAnonymous'))}</h3>
    <p>${esc(games[game].name)} · ${copy('hallRound')} ${esc(item.round)}</p>
    ${numbers(item)}
    ${item.summary ? [
      item.summary.question ? secondary(copy('hallQuestion'),item.summary.question) : '',
      secondary(copy('hallDream'),item.summary.content),
      secondary(copy('hallSummary'),item.summary.interpretation),
      item.report ? button('hallFull','hall-full',`data-id="${esc(item.id)}"`) : ''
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
    ${panel(copy('hall'),`<nav class="chips" aria-label="${copy('game')}">${gameTabs}</nav>
    ${official}${totals}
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

export function fullStory(item,copy,esc) {
  const report = item.report;
  const section = (label,content) => content ? `<h3>${esc(label)}</h3><p class="preserve">${esc(content)}</p>`:'';
  const list = (label,items) => Array.isArray(items) ? items.map(([heading,body])=>section(heading||label,body)).join(''):'';
  return section(copy('hallDream'),item.dream)+section(copy('hallSummary'),report.summary)+
    section(copy('hallInterpretation'),report.interpretation)+section(copy('hallTraditional'),report.traditional_interpretation)+
    list(copy('hallInterpretation'),(report.scenario_interpretations??[]).map(item=>[item.scenario,item.interpretation]))+
    list(copy('symbols'),(report.symbols??[]).map(item=>[item.name,[item.context,item.meaning].filter(Boolean).join(' ')]))+
    section(copy('hallPsychological'),report.psychological_interpretation)+
    list(copy('hallInterpretation'),(report.life_areas??[]).map(item=>[item.category,item.interpretation]))+
    section(copy('hallAdvice'),report.daily_message)+section(copy('hallNoticeTitle'),report.disclaimer)+
    section(copy('hallNoticeTitle'),report.notice)+
    (Array.isArray(item.reasons)&&item.reasons.length ? `<h3>${copy('luckyReason')}</h3><ul>${item.reasons.map(reason=>
      `<li>${esc(reason.number)} · ${esc(reason.reason)}${reason.source_title?' · '+esc(reason.source_title):''}</li>`).join('')}</ul>`:'');
}
