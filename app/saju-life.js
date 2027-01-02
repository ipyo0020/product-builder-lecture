import {tenGod,kstParts} from './saju-engine.js';

// These six viewing ranges are editorial age bands, not a traditional fixed
// age formula. The pillar associations are symbolic and the actual daewoon
// intervals are taken from the calculated chart.
const bands=[
  {id:'childhood',title:'유년기',start:0,end:13,pillar:0,topic:'처음 세상을 배우는 때',
    context:'놀이를 즐기고 가족과 지내면서 좋아하는 것과 편안한 생활을 알아가는 때예요.',
    angles:['직접 골라 보는 놀이와 친구와 함께하는 경험에 관심이 갈 수 있어요.','그림을 그리거나 무언가 만드는 놀이에 재미를 느낄 수 있어요.','물건을 나누어 쓰거나 작은 약속을 지키는 경험에 흥미가 생길 수 있어요.','놀이의 차례와 역할을 알고 스스로 해냈을 때 기분이 좋아질 수 있어요.','궁금한 것을 물어보고 천천히 새로운 것을 배우는 일이 즐거울 수 있어요.']},
  {id:'adolescence',title:'소년기',start:13,end:20,pillar:1,topic:'내가 좋아하는 것을 찾는 때',
    context:'공부하고 친구를 만나면서 점점 나만의 관심사와 생각을 알아가는 시기로 읽어요.',
    angles:['친구들과 함께 지내며 나만의 관심사를 키워 보는 이야기에 가까워요.','좋아하는 것을 발표하거나 작품으로 표현할 때 재미를 느낄 수 있어요.','여러 수업과 활동을 직접 해 보며 무엇을 하고 싶은지 찾아보세요.','규칙이나 기대에 치우치지 않고 나에게 맞는 속도로 배우는 것이 중요할 수 있어요.','궁금한 분야가 생기면 시간을 들여 알아가고 배워 보세요.']},
  {id:'young-adult',title:'청년기',start:20,end:35,pillar:1,topic:'나만의 길을 찾아가는 때',
    context:'내가 원하는 일과 생활, 새로운 관계가 어떤 것인지 찾아가는 시기로 읽어요.',
    angles:['다른 사람과 경쟁하는 것보다 내 실력을 키우며 좋은 동료를 찾아보세요.','관심 있던 분야에서 직접 무언가 만들거나 작은 일을 시작해 보는 흐름이에요.','여러 길이 눈에 들어올 수 있어요. 무엇이 나에게 재미있고 실제로 가능한지 비교해 보세요.','일을 맡을 때 어디까지 책임질 수 있는지 살피고 할 수 있는 도전부터 시작해 보세요.','새로운 지식이나 기술을 배우고 좋은 사람들과 경험을 나누는 흐름이에요.']},
  {id:'midlife',title:'중년기',start:35,end:50,pillar:2,topic:'일과 소중한 사람을 함께 돌보는 때',
    context:'지금까지 해 온 일에서 잘하는 것을 살리고 앞으로 어떤 생활을 만들고 싶은지 생각해 보는 시기예요.',
    angles:['혼자 잘해 내는 일과 사람들과 함께하는 일을 나누어 보세요.','쌓아 온 경험을 새로운 일이나 취미에 써 보며 일 밖의 즐거움도 찾아보세요.','많은 일을 하기보다 내가 정말 중요하게 여기는 일과 생활에 힘을 써 보는 흐름이에요.','책임이 많아질 때 혼자 모든 것을 맡지 않고 필요한 일을 나누어 보세요.','이미 잘 아는 분야를 더 배워 보거나 전에 관심 있던 일을 다시 만나 보는 때로 생각해 보세요.']},
  {id:'mature',title:'장년기',start:50,end:65,pillar:3,topic:'앞으로의 생활을 준비하는 때',
    context:'오래 해 온 일 가운데 계속하고 싶은 것과 새롭게 시작할 것을 골라 보는 시기예요.',
    angles:['좋은 사람들과 이어 온 관계를 돌아보고 나에게 의미 있는 모임을 찾아보세요.','살아오며 배운 것을 글이나 취미, 가르치는 일로 나누는 흐름이에요.','실제 생활비를 살펴보며 시간과 돈을 어디에 쓰고 싶은지 생각해 보세요.','일의 역할이 바뀌더라도 소중한 약속을 지키고 힘든 일은 나누어 보세요.','새롭게 배우고 싶었던 것이나 다른 사람에게 알려 주고 싶은 일을 찾아보세요.']},
  {id:'later-life',title:'노년기',start:65,end:null,pillar:3,topic:'내가 좋아하는 하루를 꾸리는 때',
    context:'소중한 사람들과 지내고 관심 있는 일을 계속 즐기는 시간으로 읽어요. 얼마나 오래 살거나 건강할지는 사주로 알 수 없어요.',
    angles:['나만의 생활을 꾸리며 믿을 만한 사람과 좋은 관계를 이어 가 보세요.','좋아하는 취미를 즐기고 재미있었던 경험을 가까운 사람에게 들려주세요.','생활에 꼭 필요한 것과 마음을 기쁘게 하는 일에 시간과 힘을 나누어 보세요.','스스로 하고 싶은 일과 다른 사람에게 도움을 받고 싶은 일을 나누어 이야기해 보세요.','새로운 것을 배우고 오래 간직한 이야기를 사람들과 나누어 보세요.']}
];
const stageFocus={
  childhood:['좋아하는 놀이를 스스로 골라 볼 때 재미를 느끼기 쉬워요.','무엇이 궁금한지 가까운 어른에게 이야기해 보세요.'],
  adolescence:['점수만 보지 말고 어떤 활동에 오래 빠져들었는지 살펴보세요.','앞으로 하고 싶은 일이나 고민을 믿을 만한 사람에게 들려주세요.'],
  'young-adult':['배운 것을 직접 써 보면서 어떤 일을 오래 즐길 수 있을지 생각해 보세요.','처음 고른 길이 평생의 정답일 필요는 없어요. 다른 선택도 천천히 살펴보세요.'],
  midlife:['지금 해 온 일에서 더 잘하고 싶은 것과 아직 해 보지 못한 일을 나누어 생각해 보세요.','소중한 사람과 내 자신을 위한 시간도 잊지 마세요.'],
  mature:['오래 이어 온 일 중 남기고 싶은 것과 새로운 관심사를 나누어 보세요.','앞으로 어떤 하루를 보내고 싶은지 가까운 사람과 이야기해 보세요.'],
  'later-life':['내가 즐겁게 할 수 있는 활동과 소중한 사람을 생각해 보세요.','도움이 필요한 부분과 직접 하고 싶은 부분도 솔직하게 이야기해 보세요.']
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
      unresolved:!p&&(band.pillar===3?'출생시각을 몰라 태어난 시간의 사주 글자를 하나로 정할 수 없어요.':'태어난 때가 계절이 바뀌는 날과 가까워 사주 글자를 정확하게 정하기 어려워요.'),
      interpretation:god?band.angles[godGroups[god]]:`${generic[index]}에 대한 일반적인 이야기만 준비했어요.`,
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
