// Shared server-built and hydrated home layout, with no fake statistics or records.
const icons={
 home:'<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>',
 moon:'<path d="M20 15a9 9 0 0 1-11-11A9 9 0 1 0 20 15Z"/><path d="M17 3v6m-3-3h6"/>',
 stars:'<path d="m12 3 2.7 6.3L21 12l-6.3 2.7L12 21l-2.7-6.3L3 12l6.3-2.7zM20 2v4m-2-2h4"/>',
 bookmark:'<path d="M6 4h12v17l-6-4-6 4z"/>',
 book:'<path d="M12 19V6M3 5c3-1 6 0 9 1 3-1 6-2 9-1v13c-3-1-6 0-9 1-3-1-6-2-9-1Z"/>',
 trophy:'<path d="M8 4h8v6a4 4 0 0 1-8 0Zm0 2H5v2a4 4 0 0 0 3 4m8-6h3v2a4 4 0 0 1-3 4m-4 2v5m-4 1h8"/>',
 users:'<circle cx="9" cy="8" r="3"/><path d="M2 21v-3a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v3M16 5a3 3 0 0 1 0 6m2 3c2 0 4 2 4 5v2"/>',
 orbit:'<circle cx="12" cy="12" r="4.5"/><ellipse cx="12" cy="12" rx="10" ry="3.7" transform="rotate(-35 12 12)"/><path d="M20 2v4m-2-2h4M4 17v4m-2-2h4"/>',
 arrow:'<path d="M4 12h15m-6-6 6 6-6 6"/>',
 chevron:'<path d="m9 6 6 6-6 6"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10v.1"/>'
};
export const icon=name=>`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${icons[name]}</svg>`;
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function dashboardNavigation(language,{development=false,staticPage=false,crossPage=false,current=staticPage?"#start":""}={}){
 const ko=language==='ko',t=(a,b)=>ko?a:b;
 const items=[
  ['#start',t('홈','Home'),'home'],
  ['#home',t('꿈 해몽','Dream reading'),'moon'],
  ['/'+language+'/saju/',ko?'사주':'Saju','stars'],
  ['#dream-square',t('꿈 광장','Dream Square'),'users'],
  ['#records',t('내 기록','My readings'),'bookmark']
 ];
 const extra=[
  [staticPage?'/'+language+'/dictionary/':'#dictionary',t('꿈 해몽 사전','Dictionary'),'book'],
  ['#hall',t('명예의 전당','Hall of Fame'),'trophy'],
  ['#info',t('이용 안내','Settings & info'),'info']
 ];
 const link=([href,label,symbol])=>`<a href="${crossPage&&href.startsWith("#")?"/"+language+"/"+href:href}"${href===current?' aria-current="page"':''}><span class="nav-icon">${icon(symbol)}</span><span>${label}</span></a>`;
 return `<div class="navigation-primary">${items.map(item=>link(item)).join('')}</div>
 <details class="navigation-more"><summary class="navigation-more-toggle" aria-label="${t('전체 메뉴','All menus')}">${icon('menu')}</summary>
 <div class="navigation-secondary">${extra.map(item=>link(item)).join('')}${development?`<a class="navigation-demo" href="#demo">${t('데모 체험','Try the demo')}</a>`:''}</div></details>`;
}
export function dashboardHome(language,{stats='',record=null,count=0,staticPage=false}={}){
 const ko=language==='ko',t=(a,b)=>ko?a:b;
 const dictionary=staticPage?'/'+language+'/dictionary/':'#dictionary';
 const tool=(href,label,description,symbol,color)=>`<a class="mm-tool" href="${href}"><span class="mm-tool-icon mm-${color}">${icon(symbol)}</span><span class="mm-tool-text"><strong>${label}</strong><small>${description}</small></span><span class="mm-chevron">${icon('chevron')}</span></a>`;
 const latest=record?`<div class="mm-record-info"><strong>${escape(record.title)}</strong><small>${escape(record.date)} · ${count}${t('개의 꿈 기록',' saved dreams')}</small>${record.numbers?.length?`<div class="mm-balls" aria-label="${t('최근 행운번호','Recent lucky numbers')}">${record.numbers.map(n=>`<span>${escape(n)}</span>`).join('')}${Number.isInteger(record.special)?`<span class="mm-special" aria-label="${t("특별 번호","Special number")} ${record.special}">${record.special}</span>`:""}</div>`:''}</div>`:
 `<div class="mm-record-info"><strong>${t('최근 꿈을 다시 만나보세요','Revisit your recent dreams')}</strong><small>${t('해몽 결과와 행운번호를 확인할 수 있어요.','See your readings and lucky numbers.')}</small></div>`;
 return `<div class="mm-dashboard site-width">
 <header class="mm-home-heading"><h1>${t('꿈과 나를 만나는 시간','A little time for your dreams')}</h1><p>${t('몽몽이와 꿈의 의미를 찾아보세요.','Discover the meaning of your dreams with Mongmong.')}</p></header>
 <div class="mm-dashboard-grid">
 <section class="mm-hero"><div class="mm-hero-copy"><h2>${t('어젯밤<br>무슨 꿈을<br>꾸셨나요?','What did<br>you dream<br>last night?')}</h2><p>${t('꿈 이야기와 함께<br>나만의 행운번호를 만나보세요.','Explore your dream and discover your lucky numbers.')}</p></div><span class="mm-star" aria-hidden="true">✦</span><img src="/mongmongi-mascot.webp" width="1170" height="1344" alt="" class="mm-hero-dog" fetchpriority="high"><a class="primary mm-hero-action" href="#home">${t('꿈 해몽 시작','Start reading')} ${icon('arrow')}</a></section>
 ${`<section class="mm-saju"><a href="/${language}/saju/"><span class="mm-saju-orbit">${icon('orbit')}</span><span class="mm-tool-text"><strong>${t('나의 무료 사주','Free Four Pillars')}</strong><small>${t('나의 성향부터 올해와 평생의 운세까지','Explore personality, this year and life stages')}</small></span><span class="mm-chevron">${icon('chevron')}</span></a></section>`}
 <section class="mm-services"><h2>${t('몽몽이와 더 알아보기','Explore with Mongmong')}</h2><div class="mm-tool-list">
 ${tool('/'+language+'/saju/compatibility/',t('궁합 보기','Compatibility'),t('연인, 결혼, 친구 등 여섯 가지 관계','Romance, marriage, friends and more'),'users','rose')}
 ${tool(dictionary,t('꿈 해몽 사전','Dream dictionary'),t('꿈속에 등장한 상징을 찾아요','Find symbols from your dream'),'book','gold')}
 ${tool('#hall',t('명예의 전당','Hall of Fame'),t('회차별 행운번호 일치 기록','Explore official number matches'),'trophy','green')}
 ${tool('#dream-square',t('꿈 광장','Dream Square'),t('다른 사람들의 꿈 이야기','Dream stories from the community'),'users','rose')}
 </div></section>
 <section class="mm-records"><div class="mm-section-head"><h2>${t('내 기록','My readings')}</h2><a href="#records">${t('전체 보기','See all')} ${icon('chevron')}</a></div><div class="mm-record-card"><div class="mm-record-top"><span class="mm-tool-icon mm-blue">${icon('bookmark')}</span>${latest}</div><a class="mm-record-link" href="#records">${t('내 기록 보기','View my readings')}</a><p>${t('꿈·사주·궁합 각각 최근 10건이 저장돼요.','Your last 10 readings of each type stay in this browser.')}</p></div></section>
 <div class="mm-dashboard-stats">${stats}</div>
 </div></div>`;
}
