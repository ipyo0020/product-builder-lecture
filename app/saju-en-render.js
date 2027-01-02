// English readings use the same calculated natal chart, solar terms and
// ten-year cycles. All prose is original English, with plain-language prompts.
import {STEM_HAN,BRANCH_HAN,tenGod} from './saju-engine.js';
import {futureLife,ageDate} from './saju-life.js';
import {TRAITS,ELEMENT_NAMES} from './compatibility-engine.js';
const STEMS=['Jia','Yi','Bing','Ding','Wu','Ji','Geng','Xin','Ren','Gui'];
const ANIMALS=['Rat','Ox','Tiger','Rabbit','Dragon','Snake','Horse','Goat','Monkey','Rooster','Dog','Pig'];
const GODS={
 비견:['Self-direction','Choose something you genuinely want to do rather than measuring yourself against others.','Work at your own pace and ask for help with the part that is difficult.','Name the time you need alone and the time you want together.','Practice a skill a little at a time.'],
 겁재:['Teamwork','Learn from the strengths of the people around you while keeping your own boundaries.','Divide the task fairly and agree on what each person will finish.','Thank someone for a small contribution.','Try a shared activity without comparing results.'],
 식신:['Making and enjoying','Give steady attention to an activity you enjoy and make something you can see or share.','Finish one small piece, then decide how to improve it.','Share a meal, an activity or something you made.','Keep one manageable creative routine.'],
 상관:['Fresh ideas','Notice an inconvenient routine and imagine a simpler or more expressive approach.','Try one change before rewriting the whole plan.','Respect a different opinion and explain your own kindly.','Test a new approach to a familiar activity.'],
 편재:['Exploring options','Look for experiences that broaden your perspective; choose the ones that matter most to you.','Compare choices before taking on more than you can handle.','Plan a new experience with someone you trust.','Choose one place, hobby or activity to explore.'],
 정재:['Steady progress','Build comfort through small promises, useful routines and realistic choices.','Choose one practical task and finish it before opening another.','Follow through on an agreement and review it together if needed.','Write down one achievable goal for the day.'],
 편관:['Meeting a challenge','Approach a difficult goal one manageable step at a time, with enough room for rest.','Break the demanding task into its smallest first step.','Tell a trusted person what help would make a difficult day easier.','Take a small step instead of forcing yourself through exhaustion.'],
 정관:['Trust and commitments','Notice the commitments you value and how you build dependable relationships.','Clarify what is expected and what you can reasonably promise.','Revisit agreements that feel unfair rather than silently resenting them.','Keep one small commitment you choose yourself.'],
 편인:['Curiosity and reflection','Give yourself time to investigate an interesting question, then try what you learned in practice.','Write down one question and find a simple way to explore it.','Respect quiet time and share the interesting things you discover.','Explain a new idea in your own words.'],
 정인:['Learning and care','Make room for learning at a comfortable pace and for sharing what you understand.','Ask for an explanation rather than pretending you already know.','Listen fully and offer specific help when invited.','Teach someone one small thing you have learned.']
};
const monthScenes=['Use a quiet moment to choose a small beginning.','Review what is unfinished and what can wait.','Try the first step of something that has interested you.','Give a small useful habit a few consecutive days.','Organize what you have learned so you can use it later.','Find a way to express an interest through words, art or a project.','Enjoy activity while protecting time to rest.','Choose which ongoing commitments you want to keep.','Review what is going well and what needs a change.','Prioritize the experiences that have meant most to you.','Finish one neglected task to make room for something new.','Think about something you would enjoy learning next.'];
const STAGES={
 childhood:['Childhood','Exploring the world through play and trusted adults.','Notice which games, stories and hands-on activities bring joy.'],
 adolescence:['Adolescence','Developing interests, friendships and an independent point of view.','Explore different subjects without turning every interest into a test.'],
 'young-adult':['Young adulthood','Discovering work, learning, relationships and your own approach to everyday life.','The first path you choose does not have to be the answer for the rest of your life.'],
 midlife:['Midlife','Balancing existing skills, everyday responsibilities and people who matter.','Separate the things you want to continue from the things you want to change.'],
 mature:['Later adulthood','Choosing how to spend time and share experience while preparing for changes in routines.','Talk with trusted people about the life you want to build next.'],
 'later-life':['Older adulthood','Keeping meaningful connections and interests at a pace that feels comfortable.','Think about activities you enjoy and help you are comfortable asking for.']
};
const interests=[
 ['gardening or caring for plants','planning a trip','crafting a new project','learning a practical skill','hiking or exploring a park','creative problem solving'],
 ['music and performance','cooking or hosting','storytelling','art and design','group activities','learning through conversation'],
 ['organizing a comfortable space','cooking familiar meals','hands-on crafts','collecting meaningful objects','steady exercise','helping with community activities'],
 ['puzzles or strategy games','designing systems','making detailed lists','photography','learning a precise craft','reviewing how things work'],
 ['reading or journaling','exploring new places','researching an interesting topic','quiet walks','language learning','observing nature']
];
const extras=[
 ['Try choosing one clear direction rather than adding a new goal every week.','Offer people an invitation to join, not pressure to keep up.'],
 ['Give your enthusiasm time to cool before agreeing to a new obligation.','Ask how someone likes to receive affection instead of assuming that words are enough.'],
 ['Make room for a small change without abandoning the routine that supports you.','Ask for help before taking on all the work yourself.'],
 ['Share your standard clearly and kindly before expecting others to follow it.','Leave room for imperfect first attempts.'],
 ['Give yourself a time limit for reflection before trying a small experiment.','Let people know when you need time to think instead of disappearing.']
];
const labelGod=g=>GODS[g]?.[0]??'Reflection';
const section=(heading,body)=>`<section class="saju-section"><h2>${heading}</h2>${body}</section>`;
const p=s=>`<p>${s}</p>`;
const monthName=m=>new Intl.DateTimeFormat('en-US',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(2000,m-1,1)));
const ageMonth=(r,a)=>{const d=ageDate(r,a);return monthName(d.month)+' '+d.year;};
const pillarName=x=>x?x.han+' · '+STEMS[x.stem]+' '+ANIMALS[x.branch]:'Unknown';
const pillarRead=(r,x)=>x?GODS[tenGod(r.dayStem,x.stem)]:null;
const branchRead=(r,x)=>x?GODS[tenGod(r.dayStem,x.hidden[0])]:null;
function fields(g,b,natal,age){
 const young=age<18;
 return `<dl class="saju-detail-fields"><div><dt>${young?'Learning & play':'Work & activities'}</dt><dd>${g[2]} ${natal?'Your birth-chart activity theme is '+natal[0].toLowerCase()+'.':''}</dd></div>
 <div><dt>${young?'Pocket money & belongings':'Money & everyday life'}</dt><dd>${young?'Choose something you need and something you want; talk to a trusted adult before spending.':'Review everyday needs before commitments; this is a reflection prompt, not a financial forecast.'} ${b[4]}</dd></div>
 <div><dt>${young?'Family & friends':'Relationships'}</dt><dd>${b[3]}</dd></div><div><dt>What to watch for</dt><dd>Do not turn a symbolic theme into an obligation. Adjust the plan to what is actually happening.</dd></div><div><dt>One thing to try</dt><dd>${g[4]}</dd></div></dl>`;
}
function timeBlock(r,x,age,scene=''){
 const g=pillarRead(r,x),b=branchRead(r,x),natal=(!r.alternatives&&!r.nearby?.length)?pillarRead(r,r.chart[1]):branchRead(r,r.chart[2]);
 return `<div class="saju-highlight"><small>${pillarName(x)} · ${g[0]} / ${b[0]}</small><h3>${g[0]}</h3>${p(g[1])}</div>${scene?p(scene):''}<div class="saju-personal-period"><strong>Reading this alongside your birth chart</strong>${p(`The branch theme is ${b[0].toLowerCase()}. ${b[1]}`)}${natal?p(`Your own natal theme is ${natal[0].toLowerCase()}. ${natal[2]}`):''}</div>${fields(g,b,natal,age)}`;
}
export function renderEnglishSaju(input,r,doc=document){
 const $=id=>doc.getElementById(id);
 const day=r.chart[2],i=day.stemElement,trait=TRAITS[i].en,inner=branchRead(r,day),month=!r.alternatives&&!r.nearby?.length?pillarRead(r,r.chart[1]):null;
 const dominant=r.counts.map((sum,index)=>({sum,index})).sort((x,y)=>y.sum-x.sum);
 const most=dominant.filter(x=>x.sum===dominant[0].sum).map(x=>ELEMENT_NAMES[x.index]).join(' and ');
 const polarity=day.stem%2?'Yin — receptive and inward-facing':'Yang — active and outward-facing';
 const young=r.ageYears<18,lead=input.name?input.name+'’s':'Your';
 $('saju-result-title').textContent=lead+' Four Pillars reading';
 $('saju-result-subtitle').textContent=`Solar ${r.date} · Korean lunar ${r.lunarDate}${r.lunar.intercalation?' (leap month)':''} · ${r.known?String(input.hour).padStart(2,'0')+':'+String(input.minute).padStart(2,'0'):'Birth time unknown'} · ${r.zone} · Age ${r.ageYears}`;
 const chapters=[
 ['nature','What kind of person might you be?',`In the traditional symbolism, your day stem is ${STEMS[day.stem]}, ${ELEMENT_NAMES[i]} (${polarity}). Think of yourself as ${trait[0].toLowerCase()}. This suggests ${trait[2].toLowerCase()}, not a personality diagnosis. ${extras[i][0]}`],
 ['childhood',young?'How might you enjoy growing up?':'What might have interested you as a child?',`The symbolism invites you to look back at experiences you enjoyed: ${interests[i].slice(0,3).join(', ')}. ${month?month[1]:inner[1]} Only your own memories can tell you how you actually grew up; the chart cannot reconstruct your childhood.`],
 ['preferences','What might you enjoy?',`You may recognize the theme of ${trait[1].toLowerCase()}. Choose activities that feel meaningful to you rather than treating this list as a fixed set of likes. ${inner[4]}`],
 ['relationship',young?'How might you connect with family and friends?':'How might you connect with people?',`Your day branch points to ${inner[0].toLowerCase()} as a traditional relationship theme. ${inner[3]} ${extras[i][1]} Ask others how they want to be supported, rather than assuming their needs are the same as yours.`],
 ['work',young?'How might you learn and play?':'What might suit your work and learning?',`${trait[2]} is the central symbolic strength. ${month?month[2]:'Your birth month is uncertain; use your day branch as a reflection prompt instead. '+inner[2]} Choose a small task where you can observe the way you actually learn.`],
 ['challenges','What may throw you off balance?',`One possible tension is ${trait[3].toLowerCase()}. This is a prompt, not a claim about your personality. ${trait[4]}. Reflect on whether a recent situation actually fits this idea.`],
 ['growth','What could you try next?',`${extras[i][0]} ${inner[4]} ${extras[i][1]} Keep what works for you and let go of interpretations that do not match your life.`]
 ];
 const story=`<div id="saju-natal" class="saju-story"><div class="saju-story-hero"><small>${day.han} · ${ELEMENT_NAMES[i]}</small><h3>${trait[0]}</h3>${p(`Your central element is ${ELEMENT_NAMES[i]}. Mongmong reads this as a story about ${trait[1].toLowerCase()}.`)}<p class="saju-story-note">Traditional symbolism for self-reflection, not a personality test or a statement of what happened in your childhood.</p></div><div class="saju-story-chapters">${chapters.map(([key,title,body])=>`<article class="saju-story-chapter" data-story="${key}"><h3>${title}</h3>${p(body)}${key==='preferences'?`<div class="story-likes"><strong>Experiences and hobbies to consider</strong><ul>${interests[i].map(s=>`<li>${s}</li>`).join('')}</ul></div>`:''}<details class="story-basis"><summary>Basis of this interpretation</summary>${p(`Day stem: ${STEMS[day.stem]} (${ELEMENT_NAMES[i]}). Day branch: ${ANIMALS[day.branch]}, traditionally linked to ${inner[0].toLowerCase()}.`)}</details></article>`).join('')}</div></div>`;
 const areas=[
 [young?'Learning and play':'Work and purpose',month?.[1]??inner[1]],
 [young?'Pocket money and belongings':'Money and planning',`${inner[2]} Consider actual needs and written plans rather than treating a chart as a prediction of wealth.`],
 [young?'Family and friends':'Relationships and affection',inner[3]+' '+extras[i][1]],
 ['Everyday balance',trait[4]+'. '+extras[i][0]]
 ];
 const stages=futureLife(r);
 const life=`<div id="saju-life"><div class="saju-highlight life-now"><small>Current age: ${r.ageYears}</small><h3>From ${STAGES[stages[0].id][0].toLowerCase()} onward</h3>${p('This timeline starts with your present age. Earlier years are not presented as future predictions.')}</div>${!r.luck?p('Without reliable birth time and a selected cycle direction, ten-year cycles are unavailable. The remaining timeline uses the available birth chart.'):''}<ol class="saju-life-list">${stages.map(s=>{
  const v=STAGES[s.id],g=s.pillar?GODS[s.pillar.god]:null;
  const range=s.end===null?`Age ${s.phase==='current'?r.ageYears:s.start} and older`:`Ages ${s.phase==='current'?r.ageYears:s.start}–${s.end-1}`;
  return `<li class="saju-life-stage ${s.phase==='current'?'life-current':''}" data-stage="${s.id}"${s.phase==='current'?' aria-current="step"':''}><div class="life-stage-head"><div><small>${range}</small><h3>${v[0]}</h3></div><span class="life-phase">${s.phase==='current'?'Current':'Future'}</span></div>${p(v[1])}${g?p(g[1]):p('A relevant pillar is missing or unclear; this is a general life-stage prompt.')}${p(v[2])}${s.periods.length?`<div class="life-periods"><h4>Ten-year cycles within this stage</h4>${s.periods.map(q=>`<details class="life-period${q.active?' active-period':''}"${q.active?' open':''}><summary><small>${q.active?'Present':ageMonth(r,q.fromAge)} – ${ageMonth(r,q.toAge)}</small><strong>${labelGod(q.god)}</strong><span>${pillarName(q.pillar)}</span></summary>${timeBlock(r,q.pillar,Math.floor(q.fromAge))}</details>`).join('')}</div>`:''}${s.beyondLast?p('After the calculated cycles end, this reading uses your natal chart only; it says nothing about lifespan.'):''}</li>`;
 }).join('')}</ol></div>`;
 const names=['Year','Month','Day','Hour'];
 const chart=`<div id="saju-chart"><p>The day stem is the traditional reference for the rest of the chart.</p><div class="saju-chart">${r.chart.map((x,n)=>{
  if(!x)return '<div class="saju-pillar"><span>Hour</span><strong>—</strong><p>Time unknown</p></div>';
  if(r.alternatives&&n<2){const k=n===0?'year':'month';return `<div class="saju-pillar"><span>${names[n]}</span><strong>${r.alternatives.before[k].han}</strong><small>or</small><strong>${r.alternatives.after[k].han}</strong><p>Term boundary</p></div>`;}
  return `<div class="saju-pillar ${n===2?'day-master':''}"><span>${names[n]}</span><small>${n===2?'Day master':labelGod(tenGod(day.stem,x.stem))}</small><strong class="element-${x.stemElement}">${STEM_HAN[x.stem]}</strong><small>${STEMS[x.stem]} · ${ELEMENT_NAMES[x.stemElement]}</small><strong class="element-${x.branchElement}">${BRANCH_HAN[x.branch]}</strong><small>${ANIMALS[x.branch]} · ${ELEMENT_NAMES[x.branchElement]}</small><p>Hidden stems: ${x.hidden.map(j=>STEM_HAN[j]).join(' · ')}</p></div>`;}).join('')}</div>${r.alternatives||r.nearby.length?p('Birth is near a solar-term boundary. Uncertain year/month symbols are excluded from the element distribution and corresponding interpretation.'):''}${r.ambiguousTime?p('That clock time occurred twice during a time-zone change. The earlier occurrence is used; if a pillar changes, alternatives are shown.'):''}</div>`;
 const total=r.counts.reduce((a,b)=>a+b,0);
 const elements=r.counts.map((n,j)=>`<div class="element-row"><span class="element-${j}">${ELEMENT_NAMES[j]}</span><div class="element-track"><div class="element-fill element-bg-${j}" style="width:${total?100*n/total:0}%"></div></div><strong>${n}<small>/${total}</small></strong></div>`).join('');
 const luck=r.luck?`<p>The first approximate cycle starts at age ${r.luck.age.toFixed(1)}. ${r.luck.forward?'Forward':'Reverse'} cycle convention.</p><div class="saju-luck">${r.luck.periods.map(q=>`<div><small>Age ${q.age.toFixed(1)}</small><strong>${q.pillar.han}</strong><span>${labelGod(tenGod(day.stem,q.pillar.stem))}</span></div>`).join('')}</div>`:'<p>A birth time and traditional direction are needed for a ten-year cycle calculation.</p>';
 $('saju-result').innerHTML='<nav class="saju-result-nav" aria-label="Jump to a section"><a href="#saju-natal">My story</a><a href="#saju-life">Life stages</a><a href="#saju-annual">This year</a><a href="#saju-monthly">Months</a><a href="#saju-chart">Birth chart</a></nav>'+
 section('Mongmong’s story about you',story)+section('Different areas of your life',`<div class="saju-insights">${areas.map(([h,v])=>`<div><h3>${h}</h3>${p(v)}</div>`).join('')}</div>`)+section('Lifetime reading — from now',life)+
 section(r.currentYear+' annual reading',`<div id="saju-annual">${timeBlock(r,r.annual,r.ageYears)}${r.currentSolar.zodiacYear!==r.currentYear?`<p class="saju-note">The traditional year changes at the start-of-spring solar term. Until then, the current cycle is still ${r.currentSolar.zodiacYear}: ${labelGod(tenGod(day.stem,r.currentSolar.year.stem))}.</p>`:''}</div>`)+
 section(r.currentYear+' month-by-month reading',`<div id="saju-monthly"><p>Months start at traditional solar-term boundaries, rather than the first day of the Gregorian month.</p>${r.months.map(m=>`<details class="saju-month"${m.time===r.currentSolar.term.time?' open':''}><summary><span>${monthName(m.month)} <small>${new Date(m.time).toLocaleDateString('en-US',{timeZone:r.zone,month:'short',day:'numeric'})}</small></span><strong>${labelGod(tenGod(day.stem,m.pillar.stem))}</strong></summary>${timeBlock(r,m.pillar,r.ageYears,monthScenes[m.pillar.branch])}</details>`).join('')}</div>`)+
 section('Your Four Pillars birth chart',chart)+section('Five elements and traditional roles',elements+p(`The most visible element(s): ${most}. Counts describe only the available surface characters, not health, fate or real personality.`))+section('Ten-year cycles',luck)+section('How this was calculated',p('Gregorian and Korean lunar dates, absolute solar-term transitions, local civil birth time (midnight day change), and traditional hidden stems. Korean births retain the original fixed UTC+9 convention. Other supported time zones use historical IANA offsets and daylight saving. This is a cultural reflection tool, not a prediction or advice about important life decisions.'));
}
