import test from 'node:test';
import assert from 'node:assert/strict';
import {SearchSunLongitude} from 'astronomy-engine';
import KoreanLunarCalendar from 'korean-lunar-calendar';
import {createSajuEngine,dayPillar,tenGod,kstParts} from '../app/saju-engine.js';
import {lifeJourney,futureLife,ageDate} from '../app/saju-life.js';
import {natalProfile,periodProfile} from '../app/saju-insights.js';
import {sajuStory} from '../app/saju-story.js';
import {personalPeriodProfile} from '../app/saju-period.js';
const engine=createSajuEngine({SearchSunLongitude,KoreanLunarCalendar});
const now=new Date('2027-01-02T06:00:00Z');
const base={year:2024,month:2,day:10,calendar:'solar',hour:9,minute:0,direction:'male'};
const read=input=>engine.reading({...base,...input},now);
test('Gregorian and Korean lunar dates agree with KASI 2024 and 2025 calendars',()=>{
  const a=read({});
  assert.equal(a.lunarDate,'2024-01-01');
  assert.deepEqual(a.chart.map(x=>x?.han),['甲辰','丙寅','甲辰','己巳']);
  const b=read({year:2025,month:6,day:1,calendar:'lunar',leap:true,hour:null});
  assert.equal(b.date,'2025-07-25');
  assert.equal(b.lunar.intercalation,true);
  assert.equal(b.chart[2].han,'乙未');
  assert.equal(b.chart[3],null);
  assert.equal(b.counts.reduce((x,y)=>x+y),6);
  assert.equal(dayPillar(2000,1,1).han,'戊午');
});
test('solar term crossings within two minutes of published KASI values',()=>{
  // KASI 2024: Feb 4 17:27 KST; 2027: Feb 4 10:46 KST.
  for(const [year,expected] of [[2024,'2024-02-04T08:27:00Z'],[2027,'2027-02-04T01:46:00Z']]){
    assert.ok(Math.abs(engine.terms(year)[1].time-Date.parse(expected))<120000);
  }
  assert.equal(read({day:4,hour:17,minute:20}).chart[0].han,'癸卯');
  assert.equal(read({day:4,hour:17,minute:35}).chart[0].han,'甲辰');
  const unknown=read({day:4,hour:null,minute:null});
  assert.equal(unknown.alternatives.before.month.han,'乙丑');
  assert.equal(unknown.alternatives.after.month.han,'丙寅');
  assert.equal(unknown.counts.reduce((x,y)=>x+y),2);
  assert.equal(unknown.luck,null);
});
test('validate real Gregorian dates, lunar leap month, and future birth dates',()=>{
  assert.throws(()=>read({day:30}),/양력/);
  assert.throws(()=>read({year:2024,month:2,day:1,calendar:'lunar',leap:true}),/음력|윤달/);
  assert.throws(()=>read({year:2027,month:1,day:3}),/미래/);
  assert.throws(()=>read({hour:24}),/시간/);
});
test('civil-midnight hour rule and ten gods',()=>{
  const late=read({hour:23}), early=read({day:11,hour:0});
  assert.equal(late.chart[3].han,'甲子');
  assert.equal(early.chart[3].han,'丙子');
  assert.equal(tenGod(0,0),'비견');
  assert.equal(tenGod(0,1),'겁재');
  assert.equal(tenGod(0,2),'식신');
  assert.equal(tenGod(0,5),'정재');
  assert.equal(tenGod(0,7),'정관');
  assert.equal(tenGod(0,9),'정인');
});
test('annual/monthly year boundaries and optional luck direction',()=>{
  const r=read({});
  assert.equal(r.annual.han,'丁未');
  assert.equal(r.months.length,12);
  assert.equal(r.months[0].pillar.han,'辛丑');
  assert.equal(r.months[1].pillar.han,'壬寅');
  assert.equal(r.luck.forward,true);
  assert.equal(r.luck.periods[0].pillar.han,'丁卯');
  const reverse=read({direction:'female'});
  assert.equal(reverse.luck.forward,false);
  assert.equal(reverse.luck.periods[0].pillar.han,'乙丑');
  assert.equal(read({direction:''}).luck,null);
  assert.equal(read({hour:null}).luck,null);
});
test('birth decade sample: library day Ganji agrees with independently calculated Gregorian day pillar',()=>{
  for(let year=1900;year<=2026;year+=7){
    for(const [month,day] of [[1,1],[2,28],[7,15],[12,31]]){
      const c=new KoreanLunarCalendar();
      assert.equal(c.setSolarDate(year,month,day),true);
      const actual=c.getGapJaIndex();
      const p=dayPillar(year,month,day);
      assert.equal(p.stem,actual.cheongan.day);
      assert.equal(p.branch,actual.ganji.day);
    }
  }
});

test('six lifetime stages, current age and actual overlapping daewoon periods',()=>{
  const r=read({year:1990,month:5,day:14,hour:10,minute:30});
  assert.equal(r.ageYears,36);
  const stages=lifeJourney(r);
  assert.deepEqual(stages.map(s=>s.title),['유년기','소년기','청년기','중년기','장년기','노년기']);
  assert.deepEqual(stages.map(s=>[s.start,s.end]),[[0,13],[13,20],[20,35],[35,50],[50,65],[65,null]]);
  assert.deepEqual(stages.filter(s=>s.phase==='current').map(s=>s.id),['midlife']);
  assert.equal(stages[0].pillar.han,r.chart[0].han);
  assert.equal(stages[3].pillar.basis,'일지 주기운');
  for(const stage of stages){
    assert.ok(stage.interpretation.length>10);
    for(const period of stage.periods){
      assert.ok(period.age<(stage.end??Infinity)&&period.endAge>stage.start);
      assert.ok(r.luck.periods.some(p=>p.age===period.age&&p.pillar.han===period.pillar.han));
    }
  }
  assert.equal(stages[0].beforeFirst,true);
  assert.equal(stages.at(-1).beyondLast,true);
});
test('birthdays change current stage and missing/ambiguous pillars are not invented',()=>{
  assert.equal(read({year:1992,month:1,day:3}).ageYears,34);
  assert.equal(read({year:1992,month:1,day:2}).ageYears,35);
  const unknown=lifeJourney(read({hour:null}));
  assert.ok(unknown.every(s=>s.periods.length===0));
  assert.equal(unknown[4].pillar,null);
  assert.equal(unknown[5].pillar,null);
  assert.match(unknown[5].unresolved,/출생시각/);
  const ambiguous=lifeJourney(read({day:4,hour:null,minute:null}));
  assert.ok(ambiguous.slice(0,3).every(s=>!s.pillar));
  assert.ok(ambiguous[3].pillar);
  assert.equal(lifeJourney(read({direction:''})).flatMap(s=>s.periods).length,0);
});

test('future life starts at the exact age and never includes elapsed daewoon intervals',()=>{
  for(const birthday of [{year:1992,month:5,day:14},{year:1980,month:12,day:28},{year:1960,month:2,day:3},{year:2024,month:2,day:10},{year:1910,month:1,day:1}]){
    const r=read(birthday);
    const stages=futureLife(r);
    assert.equal(stages[0].phase,'current');
    assert.equal(stages[0].fromAge,r.ageExact);
    assert.ok(stages.every(s=>s.phase!=='past'));
    assert.ok(r.ageExact>=r.ageYears&&r.ageExact<r.ageYears+1);
    assert.deepEqual(ageDate(r,r.ageExact),{year:2027,month:1,day:2,hour:0,minute:0});
    for(const s of stages)for(const p of s.periods){
      assert.ok(p.fromAge>=r.ageExact&&p.toAge>p.fromAge);
      assert.ok(p.fromAge>=p.age&&p.toAge<=p.endAge);
      assert.ok(p.fromAge>=s.start&&p.toAge<=(s.end??Infinity));
    }
    assert.equal(stages.flatMap(s=>s.periods).filter(p=>p.active).length,r.luck.periods.some(p=>p.age<=r.ageExact&&r.ageExact<p.age+10)?1:0);
  }
  const r=read({year:1992,month:1,day:3});
  assert.equal(futureLife(r)[0].title,'청년기');
  assert.equal(ageDate(r,35).year,2027);
  assert.equal(ageDate(r,35).day,3);
  const leap=read({year:2000,month:2,day:29});
  assert.equal(ageDate(leap,27).month,3);
});
test('rich profile uses actual natal pillars, not this year, and excludes ambiguous ones',()=>{
  const samples=[
    {year:1992,month:5,day:14,hour:10,minute:30},
    {year:1960,month:2,day:3,hour:23,minute:15,direction:'female'},
    {year:2001,month:11,day:20,hour:18,direction:'female'},
    {year:1992,month:1,day:3,hour:null,direction:''},
    {year:2024,month:2,day:4,hour:null,direction:''},
    {year:2025,month:6,day:1,calendar:'lunar',leap:true,hour:null},
  ];
  const outputs=samples.map(s=>natalProfile(read(s)));
  assert.equal(new Set(outputs.map(p=>p.summary)).size,samples.length);
  for(const p of outputs){
    assert.equal(p.cards.length,4);
    assert.ok(p.summary.length>100);
    assert.ok(p.cards.every(c=>c.body.length>30&&c.basis));
    assert.ok(p.cards.every(c=>!c.body.includes('undefined')));
  }
  const ambiguous=outputs[4];
  assert.match(ambiguous.cards[0].basis,/월주 불확실/);
  assert.match(ambiguous.cards[3].basis,/출생시각 미상/);
  assert.doesNotMatch(ambiguous.cards[1].basis,/연주|월주/);
  const input={...base,...samples[0]};
  assert.deepEqual(natalProfile(engine.reading(input,now)),natalProfile(engine.reading(input,new Date('2028-12-03T12:00:00Z'))));
});
test('period reading distinguishes both ten gods and current seasonal year',()=>{
  const r=read({year:1992,month:5,day:14});
  const v=periodProfile(r.dayStem,r.annual);
  assert.equal(v.god,tenGod(r.dayStem,r.annual.stem));
  assert.equal(v.branchGod,tenGod(r.dayStem,r.annual.hidden[0]));
  for(const key of ['description','work','money','relation','watch','action'])assert.ok(v[key].length>20);
  assert.notEqual(v.god,periodProfile(r.dayStem,r.months[0].pillar).god);
  assert.equal(r.currentSolar.zodiacYear,2026);
  assert.equal(r.currentSolar.term.month,12);
  assert.equal(r.currentSolar.year.han,'丙午');
  const after=engine.reading({...base},new Date('2027-02-04T03:00:00Z'));
  assert.equal(after.currentSolar.zodiacYear,2027);
});


test('personality story uses separate natal roles, varied life scenes and age-appropriate headings',()=>{
  const samples=[
    {year:1992,month:5,day:14,hour:10,minute:30},
    {year:1960,month:2,day:3,hour:23,minute:15,direction:'female'},
    {year:2001,month:11,day:20,hour:18,direction:'female'},
    {year:1992,month:1,day:3,hour:null,direction:''},
    {year:2024,month:2,day:4,hour:null,direction:''},
    {year:2025,month:6,day:1,calendar:'lunar',leap:true,hour:null}
  ].map(s=>sajuStory(read(s)));
  assert.equal(new Set(samples.map(s=>s.intro)).size,6);
  assert.equal(new Set(samples.map(s=>s.chapters.find(c=>c.id==='preferences').paragraphs[0])).size,6);
  for(const s of samples){
    assert.deepEqual(s.chapters.map(c=>c.id),['temperament','childhood','school','preferences','relationship','hidden','strength']);
    assert.ok(s.chapters.every(c=>c.basis&&c.paragraphs.length>=2&&c.paragraphs.every(p=>p.length>20)));
    assert.ok(s.chapters.find(c=>c.id==='preferences').hobbies.length>=3);
    assert.doesNotMatch(JSON.stringify(s),/undefined|null/);
  }
  assert.match(samples[0].chapters.find(c=>c.id==='childhood').title,/어떤 아이였을까/);
  assert.match(samples[4].chapters.find(c=>c.id==='childhood').title,/자랄까/);
  assert.doesNotMatch(samples[4].chapters.find(c=>c.id==='relationship').title,/연애/);
  assert.match(samples[4].chapters.find(c=>c.id==='school').basis,/월주 미확정/);
  assert.match(samples[3].chapters.find(c=>c.id==='hidden').basis,/시주 미확정/);
  // Birth hour changes the private chapter but not stable day-master story.
  const a=sajuStory(read({year:1992,month:5,day:14,hour:10,minute:30}));
  const b=sajuStory(read({year:1992,month:5,day:14,hour:14,minute:30}));
  assert.equal(a.intro,b.intro);
  assert.notDeepEqual(a.chapters.find(c=>c.id==='hidden'),b.chapters.find(c=>c.id==='hidden'));
});

test('plain-language story stays varied across 120 different adult birthdays',()=>{
  const rows=[];
  for(let i=0;i<120;i++){
    const r=read({year:1950+(i*37)%56,month:(i*7)%12+1,day:(i*11)%27+1,hour:(i*5)%24,minute:17});
    const s=sajuStory(r);
    const prose=[s.intro,...s.chapters.flatMap(c=>c.paragraphs)].join(' ');
    const sentences=prose.split(/(?<=[.!?])\s+/).map(x=>x.trim()).filter(Boolean);
    assert.equal(new Set(sentences).size,sentences.length,'no duplicate sentence in one story');
    assert.ok(prose.length>=1100);
    assert.doesNotMatch(prose,/성찰|자기 검열|몰입도|기질|시사점|전문성|정립|조율|undefined|null/);
    rows.push({intro:s.intro,prose,sentences:new Set(sentences)});
  }
  assert.equal(new Set(rows.map(r=>r.prose)).size,120);
  assert.ok(new Set(rows.map(r=>r.intro)).size>=40);
  let pairs=0,overlap=0,maxOverlap=0;
  for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){
    const a=rows[i].sentences,b=rows[j].sentences;
    const same=[...a].filter(x=>b.has(x)).length/Math.min(a.size,b.size);
    overlap += same;
    maxOverlap=Math.max(maxOverlap,same);
    pairs++;
  }
  assert.ok(overlap/pairs<0.15,'average exact sentence overlap under 15%');
  assert.ok(maxOverlap<0.9,'even closest sampled pair has distinct phrases');
  // Similar chart combinations can still share a reading. Names and the
  // direction choice must not randomly change personality text.
  const input={year:1992,month:5,day:14,hour:10,minute:30};
  assert.deepEqual(sajuStory(read({...input,direction:'male'})),sajuStory(read({...input,direction:'female'})));
});

test('1200 diverse birth conditions: no repeated story sentences, individualized annual/monthly and future periods',()=>{
  let seed=20270102;
  const rnd=n=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)%n);
  const annual=new Set(),monthly=new Set(),stories=new Set(),charts=new Set();
  const shown=v=>[v.description,...v.personal,v.work,v.money,v.relation,v.watch,v.action].join(' ');
  for(let i=0;i<1200;i++){
    const r=read({year:1900+rnd(127),month:1+rnd(12),day:1+rnd(28),hour:i%7===0?null:rnd(24),minute:rnd(60),direction:['male','female',''][i%3]});
    const story=sajuStory(r), text=[story.intro,...story.chapters.flatMap(c=>c.paragraphs)].join(' ');
    const sentences=text.split(/(?<=[.!?])\s+/).filter(Boolean);
    assert.equal(new Set(sentences).size,sentences.length,`repeated sentence: ${r.date}`);
    assert.ok(text.length>=950);
    stories.add(text); charts.add(r.chart.map(p=>p?.han).join(' '));
    const year=personalPeriodProfile(r,r.annual);
    const months=r.months.map(t=>personalPeriodProfile(r,t.pillar,{kind:'monthly'}));
    annual.add(shown(year));monthly.add(months.map(shown).join(' '));
    assert.equal(new Set(months.map(shown)).size,12);
    assert.ok([year,...months].every(v=>v.personal.length>0&&!/undefined|null/.test(shown(v))));
    assert.equal(year.god,tenGod(r.dayStem,r.annual.stem));
    assert.equal(year.branchGod,tenGod(r.dayStem,r.annual.hidden[0]));
    if(r.ageYears<18){
      assert.equal(year.workLabel,'공부·놀이'); assert.equal(year.moneyLabel,'용돈·물건');
      assert.doesNotMatch(natalProfile(r).cards.map(c=>c.title).join(' '),/연애|직업|재물/);
    }
    const stages=futureLife(r); assert.ok(stages.length);
    assert.equal(stages[0].phase,'current');
    for(const s of stages)for(const x of s.periods){
      assert.ok(x.toAge>x.fromAge&&x.fromAge>=r.ageExact);
      const v=personalPeriodProfile(r,x.pillar,{kind:'decade',age:Math.floor(x.fromAge)});
      assert.ok(v.personal.length>=2&&!/undefined|null/.test(shown(v)));
    }
  }
  assert.ok(stories.size>=1100&&charts.size>=1100);
  assert.ok(annual.size>=800);
  assert.ok(monthly.size>=180);
});
test('near-term births only count confirmed pillars and do not use ambiguous year/month in interpretation',()=>{
  for(const y of [1980,1990,2000,2024]){
    const term=engine.terms(y)[1],p=kstParts(new Date(term.time));
    const r=read({year:p.year,month:p.month,day:p.day,hour:p.hour,minute:p.minute});
    assert.ok(r.nearby.length>0);
    assert.equal(r.counts.reduce((a,b)=>a+b),4);
    assert.equal(r.luck,null);
    const v=personalPeriodProfile(r,r.annual);
    assert.equal(v.tasteGod,null);
    assert.equal(v.focus,v.bondGod);
    assert.equal(sajuStory(r).chapters.find(c=>c.id==='childhood').basis,'연주 미확정');
  }
});
test('same day stem should not make all annual readings identical; equivalent solar/lunar input is stable',()=>{
  const a=read({year:1992,month:5,day:14,hour:10,minute:30});
  const b=read({year:1992,month:6,day:3,hour:14,minute:30});
  assert.equal(a.dayStem,b.dayStem);
  const display=v=>[v.description,...v.personal,v.work,v.money,v.relation].join(' ');
  assert.notEqual(display(personalPeriodProfile(a,a.annual)),display(personalPeriodProfile(b,b.annual)));
  const c=read({year:a.lunar.year,month:a.lunar.month,day:a.lunar.day,calendar:'lunar',leap:a.lunar.intercalation,hour:10,minute:30});
  assert.deepEqual(a.chart,c.chart);
  assert.deepEqual(sajuStory(a),sajuStory(c));
  assert.deepEqual(personalPeriodProfile(a,a.annual),personalPeriodProfile(c,c.annual));
});


test('US local clock time respects daylight saving and solar term crossing',()=>{
  const a=read({zone:'America/Los_Angeles',day:4,hour:0,minute:15});
  const b=read({zone:'America/Los_Angeles',day:4,hour:0,minute:40});
  assert.notEqual(a.chart[0].han,b.chart[0].han);
  assert.notEqual(a.chart[1].han,b.chart[1].han);
  assert.throws(()=>read({zone:'America/New_York',month:3,day:10,hour:2,minute:30}));
  assert.equal(read({zone:'America/New_York',month:11,day:3,hour:1,minute:30}).ambiguousTime,true);
});
