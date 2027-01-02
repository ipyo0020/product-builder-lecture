import {tenGod,kstParts} from './saju-engine.js';

// These six viewing ranges are editorial age bands, not a traditional fixed
// age formula. The pillar associations are symbolic and the actual daewoon
// intervals are taken from the calculated chart.
const bands=[
  {id:'childhood',title:'유년기',start:0,end:13,pillar:0,topic:'가족과 생활의 첫 기반',
    context:'어린 시절은 안전한 관계 속에서 감각과 습관을 익혀 가는 시기로 살펴봅니다.',
    angles:['스스로 선택할 작은 기회와 함께 어울리는 경험을 중요하게 보는 관점이에요.','그림, 놀이, 말과 같은 다양한 표현을 경험하며 흥미를 발견하는 관점이에요.','물건과 시간을 나누어 쓰며 선택과 약속을 배우는 관점이에요.','일상의 약속이 편안한 환경을 만드는 데 어떤 역할을 했는지 돌아보는 관점이에요.','호기심을 존중받고 도움을 요청하는 경험이 배움의 기반이 된다는 관점이에요.']},
  {id:'adolescence',title:'소년기',start:13,end:20,pillar:1,topic:'자아의 발견과 배움',
    context:'학교생활, 친구 관계, 흥미와 가치관을 탐색하는 시기를 중심으로 읽습니다.',
    angles:['친구들과의 관계 안에서도 자신의 관심사와 가치관을 찾는 데 초점을 맞춰 보세요.','피하고 싶은 과목보다 즐겁게 몰입했던 활동에서 자신의 표현 방식을 발견해 보세요.','선택 가능한 활동을 비교하고, 무엇을 얻기 위해 무엇을 포기할지 살펴보는 주제예요.','규칙과 책임을 이해하면서 무리한 기대를 구별하고 스스로의 속도를 찾아가는 주제예요.','한 분야를 깊이 파거나 낯선 관점에 호기심을 키우는 배움의 과정을 살펴보세요.']},
  {id:'young-adult',title:'청년기',start:20,end:35,pillar:1,topic:'진로와 관계의 시작',
    context:'일과 학습, 독립, 새로운 관계처럼 스스로 선택하는 경험을 중심으로 읽습니다.',
    angles:['동료와 함께 성장하면서 비교에 매이지 않는 자신의 기준을 세워 보세요.','관심을 실제 프로젝트와 결과물로 연결하며 어떤 일이 오래 지속 가능한지 살펴보세요.','여러 진로와 생활 선택지의 비용·필요 시간·가치관을 실제 조건으로 비교해 보세요.','직무의 책임과 약속을 명확히 하고, 무리하지 않는 범위에서 도전을 설계해 보세요.','새로운 지식과 경험을 축적하고 도움을 주고받을 수 있는 관계를 가꾸는 주제예요.']},
  {id:'midlife',title:'중년기',start:35,end:50,pillar:2,topic:'일·가정·생활의 균형',
    context:'일의 전문성, 관계에서의 책임, 자신에게 중요한 생활 기준을 함께 돌아봅니다.',
    angles:['자신의 역할을 확인하고 중요한 사람들과 책임과 시간을 공평하게 나누는 주제예요.','쌓은 경험을 새로운 방식으로 표현하고, 일이 삶 전체를 차지하지 않는지 점검해 보세요.','생활의 우선순위와 시간·비용의 현실적 균형을 검토해 보세요.','기대와 책임을 명료하게 구분하며 맡은 일의 범위를 다시 조정하는 주제예요.','기존 전문성을 심화하거나 새로운 관심사를 배울 시간을 확보해 보세요.']},
  {id:'mature',title:'장년기',start:50,end:65,pillar:3,topic:'경험의 축적과 재정비',
    context:'지금까지 쌓은 경험을 정리하고 향후 생활의 방향을 다시 선택하는 시기로 살펴봅니다.',
    angles:['협력 관계를 돌아보고 자신에게 의미 있는 일과 공동체 활동의 범위를 조정해 보세요.','쌓은 경험을 글, 가르침, 취미와 같은 형태로 나누는 주제예요.','생활 계획은 실제 수입·지출·필요와 함께 점검하고 가치 있는 선택을 구별해 보세요.','일의 역할이 바뀌더라도 중요한 약속을 정하고 과도한 부담을 나누는 주제예요.','지식을 새롭게 익히고 경험을 공유하며 앞으로 익히고 싶은 일을 찾아보세요.']},
  {id:'later-life',title:'노년기',start:65,end:null,pillar:3,topic:'여유와 관계의 의미',
    context:'나에게 중요한 일상, 관계, 관심사를 이어 가는 시기로 읽습니다. 수명이나 건강 상태를 예측하지 않습니다.',
    angles:['자기 생활의 선택권을 존중하면서 믿을 만한 사람들과 협력하는 주제예요.','즐거운 취미나 관심사를 지속하고 경험을 주위에 나누어 보세요.','생활의 필요에 맞추어 시간과 자원을 정리하고 중요한 기쁨에 집중하는 주제예요.','원하는 역할과 도움받을 부분을 명확히 하고 관계의 부담을 나누는 주제예요.','새로운 배움과 대화에 열린 마음을 갖고 과거의 경험도 소중히 여기는 주제예요.']}
];
// Life transitions differ by age even when a daewoon calculation is unavailable.
const stageFocus={
  childhood:['놀이와 배움의 과정에서 스스로 선택하고 즐거움을 느끼는 활동을 찾아보는 시기예요.','보호자와 안정적으로 대화하고, 다양한 활동을 무리 없이 경험하는 것이 관심사입니다.'],
  adolescence:['평가 결과뿐 아니라 어떤 활동을 지속하고 싶은지, 혼자 또는 함께하는 것이 편한지를 관찰하는 시기예요.','진로에 대한 기대가 서로 다를 때 자신의 관심사와 고민을 믿을 만한 어른에게 이야기해 보세요.'],
  'young-adult':['학습한 기술을 실제 업무에 연결하고, 독립적인 생활과 가까운 관계를 어떻게 함께 가져갈지 살펴보는 시기예요.','처음의 선택을 평생의 정답으로 볼 필요는 없어요. 현재의 환경, 역량과 원하는 생활 방식이 맞는지 점검해 보세요.'],
  midlife:['이미 쌓인 경험을 전문성으로 발전시킬지, 새로운 역할로 옮길지 고민할 수 있는 시기예요.','일에 쓰는 시간과 가족·나 자신을 위한 시간을 비교하고, 중요한 관계의 기대를 구체적으로 조율해 보세요.'],
  mature:['오래 지속해 온 일에서 남기고 싶은 경험과 새롭게 시도할 관심사를 구분하는 시기예요.','앞으로 원하는 생활의 속도와 역할, 실제 생활비와 책임을 점검하며 주변과 기대를 공유해 보세요.'],
  'later-life':['자신에게 의미 있는 일과 관계를 선택하고 배운 경험을 다른 방식으로 이어 가는 시기예요.','필요한 지원과 스스로 하고 싶은 활동을 구분하고, 가족·친구와 원하는 생활 방식에 대해 대화를 나누어 보세요.']
};
const godGroups={
  비견:0,겁재:0,식신:1,상관:1,편재:2,정재:2,편관:3,정관:3,편인:4,정인:4
};
const pillarNames=['연주','월주','일주','시주'];
const generic=['놀이와 안정적인 생활의 기반','친구 관계와 관심 분야의 발견','자신에게 맞는 일과 관계의 탐색','우선순위와 생활의 균형','경험 정리와 다음 생활의 준비','관계와 관심사를 이어 가는 일상'];
export function lifeJourney(reading){
  const {chart,alternatives,nearby,luck,dayStem,ageYears,ageExact=ageYears}=reading;
  return bands.map((band,index)=>{
    // Do not use either ambiguous year/month pillar as if it were known.
    const unresolved=alternatives&&band.pillar<2 || nearby?.length&&band.pillar<2;
    const p=unresolved?null:chart[band.pillar];
    // For the day pillar, use the principal hidden stem of its branch:
    // the day stem is the reference self, making its own ten god always 비견.
    const god=p?tenGod(dayStem,band.pillar===2?p.hidden[0]:p.stem):null;
    const phase=ageYears<band.start?'future':band.end!==null&&ageYears>=band.end?'past':'current';
    const end=band.end??Infinity;
    const fromAge=phase==='current'?ageExact:band.start;
    const periods=(luck?.periods??[]).filter(period=>period.age<end&&period.age+10>fromAge).map(period=>({
      age:period.age,endAge:period.age+10,pillar:period.pillar,god:tenGod(dayStem,period.pillar.stem),
      fromAge:Math.max(fromAge,period.age),toAge:Math.min(end,period.age+10),
      active:phase==='current'&&period.age<=ageExact&&ageExact<period.age+10
    }));
    return {
      id:band.id,title:band.title,start:band.start,end:band.end,fromAge,phase,topic:band.topic,context:band.context,focus:stageFocus[band.id],
      pillar:p?{label:pillarNames[band.pillar],han:p.han,god,basis:band.pillar===2?'일지 주기운':'천간'}:null,
      unresolved:!p&&(band.pillar===3?'출생시각을 몰라 시주를 확정할 수 없어요.':'절입 경계에 있어 해당 기둥을 확정하기 어려워요.'),
      interpretation:god?band.angles[godGroups[god]]:`${generic[index]}을 중심으로 일반적인 성찰 주제만 안내해요.`,
      periods,
      beforeFirst:Boolean(luck&&fromAge<luck.age),
      beyondLast:Boolean(luck&&end>luck.periods.at(-1).age+10)
    };
  });
}

// Convert approximate daewoon age to a Gregorian calendar month. Calendar
// ranges are approximate, not claims of exact events or physical lifespan.
export function ageDate(reading,age){
  const {year,month,day}=reading.solar;
  const n=Math.floor(age);
  const start=Date.UTC(year+n,month-1,day, -9);
  const end=Date.UTC(year+n+1,month-1,day,-9);
  return kstParts(new Date(start+(age-n)*(end-start)));
}
export function futureLife(reading){
  return lifeJourney(reading).filter(stage=>stage.phase!=='past');
}
