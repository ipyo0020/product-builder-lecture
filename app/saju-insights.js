import {ELEMENTS, STEMS, STEM_HAN,tenGod} from './saju-engine.js';

// Original plain-language interpretations. The calculated ten-god relationships
// select the text; none of these cultural symbols is a verified prediction.
export const GODS={
  비견:{title:'내 힘으로 해내기',meaning:'스스로 결정하고 내 힘으로 해 보고 싶은 마음과 닿아 있어요.',strength:'배운 것을 여러 번 써 보면서 자신만의 실력을 키우기 좋은 이야기예요.',watch:'모든 일을 혼자 해결하려고 애쓰지 않아도 괜찮아요.',work:'혼자 집중할 수 있는 일이나 내가 잘하는 기술을 써 보는 일이 어울려요.',money:'매달 꼭 필요한 돈과 자유롭게 쓸 돈을 나누어 기록해 보세요.',relation:'친한 사람과도 서로 하고 싶은 일을 존중하고 혼자만의 시간을 챙겨 보세요.',action:'오늘 내 힘으로 바꿀 수 있는 작은 일 하나를 골라 보세요.'},
  겁재:{title:'친구와 힘을 합치기',meaning:'사람들과 같이 움직이며 서로 배우는 즐거움과 관련된 이야기예요.',strength:'혼자 벅찬 일도 다른 사람과 힘을 모아 해결하는 데 관심을 가져 보세요.',watch:'한 사람에게만 힘든 일이 쏠리지 않는지 살펴보면 좋아요.',work:'동료와 함께 목표를 정하거나 각자 잘할 수 있는 일을 맡는 활동이 어울려요.',money:'같이 돈을 써야 하는 일이 있다면 누구에게 얼마를 맡길지 미리 정해 두세요.',relation:'부탁을 받았을 때 어디까지 도울 수 있는지 편하게 이야기해 보세요.',action:'함께 하는 일에서 서로 무엇을 맡았는지 한 번 확인해 보세요.'},
  식신:{title:'좋아하는 것을 직접 만들기',meaning:'내가 좋아하는 일을 손에 잡히는 것으로 만들어 보는 흐름이에요.',strength:'작은 작품이라도 직접 완성해 보는 데 즐거움을 찾아보세요.',watch:'익숙한 것만 계속 하기보다 재미있는 새 방법도 한 번 시도해 보세요.',work:'요리, 그림, 만들기, 가르치기처럼 직접 눈에 보이는 결과를 만드는 일과 어울려요.',money:'일에 들인 시간과 실제로 받은 돈을 기록하며 생활을 돌아보세요.',relation:'함께 밥을 먹거나 작은 선물을 챙기는 평범한 하루에서 정을 나누어 보세요.',action:'좋아하는 것을 직접 하나 만들어 보고 어떤 부분이 재미있었는지 생각해 보세요.'},
  상관:{title:'새로운 방법 찾기',meaning:'기존 방법이 불편하다면 더 좋은 방법을 생각해 보는 흐름이에요.',strength:'왜 그래야 하는지 질문하고 새로운 생각을 말로 표현해 보세요.',watch:'생각이 빨리 떠올라도 상대가 이해할 시간을 조금 기다려 주세요.',work:'글, 디자인, 새로운 아이디어, 불편한 문제 고치기처럼 생각을 자유롭게 펼치는 일이 어울려요.',money:'새 물건이 사고 싶을 때 지금 꼭 필요한지, 가격만큼 편한지 생각해 보세요.',relation:'내가 원하는 것과 상대가 원하는 것이 무엇인지 차근차근 이야기해 보세요.',action:'불편한 점 하나를 찾아 더 쉬운 방법을 직접 떠올려 보세요.'},
  편재:{title:'새로운 기회와 경험',meaning:'새로운 사람이나 장소를 만나고 여러 가지 선택을 살펴보는 흐름이에요.',strength:'몰랐던 이야기를 듣고 다른 경험과 연결해 보는 재미를 찾아보세요.',watch:'여러 일을 동시에 한다면 힘과 시간이 부족하지 않은지 돌아보세요.',work:'사람을 만나는 일, 물건을 소개하는 일, 여러 방법을 비교하고 준비하는 일이 어울려요.',money:'새로 벌 수 있을 것 같은 돈과 이미 가진 돈을 구분하고 실제 생활비를 확인하세요.',relation:'새로운 경험도 즐기고 소중한 사람에게도 시간을 내 보세요.',action:'관심이 생긴 일에 필요한 시간, 비용, 내가 맡을 일을 종이에 적어 보세요.'},
  정재:{title:'작은 성과를 차곡차곡 쌓기',meaning:'할 일을 정리하고 꾸준히 해내는 편안한 생활과 관련된 흐름이에요.',strength:'정해 놓은 일을 조금씩 끝내가며 내 노력의 결과를 확인해 보세요.',watch:'계획을 세웠더라도 바꿀 필요가 생기면 다른 방법을 찾아도 괜찮아요.',work:'물건이나 일정을 정리하고 약속한 일을 차근차근 마치는 역할이 어울려요.',money:'매달 들어오는 돈과 꼭 나가는 돈을 적어서 남은 돈을 확인하세요.',relation:'작은 약속을 지키고 서로의 생활을 챙기는 데 관심을 가져 보세요.',action:'매일 반복하는 일 중 불필요한 것을 찾아 조금 더 편하게 바꿔 보세요.'},
  편관:{title:'어려운 일에 도전하기',meaning:'쉽지 않은 일을 만나도 목표를 정해 한 걸음씩 해결해 보는 흐름이에요.',strength:'처음에는 어려워도 할 수 있는 것부터 나누어 시작해 보세요.',watch:'힘든 일도 무조건 견뎌야 한다고 생각하지 마세요. 쉴 시간도 필요해요.',work:'문제를 해결하거나 중요한 일을 맡을 때 필요한 시간과 도움까지 갖춰져 있는지 살펴보세요.',money:'부담스러운 지출이나 약속은 서둘러 결정하지 말고 실제 조건을 확인하세요.',relation:'걱정된다고 상대의 모든 일을 대신 정하지 말고 서로 원하는 것을 물어보세요.',action:'큰 일을 몇 가지 작은 일로 나누고 도와줄 사람이 있는지 확인해 보세요.'},
  정관:{title:'약속을 지키고 믿음 쌓기',meaning:'서로 해야 할 일을 알고 작은 약속부터 지키는 흐름이에요.',strength:'맡은 일을 차근차근 끝내고 주변 사람들과 믿음을 쌓는 데 관심을 가져 보세요.',watch:'다른 사람의 기대를 모두 만족시켜야 한다고 생각하지 않아도 돼요.',work:'일의 순서가 분명하고 사람이나 물건을 책임 있게 돌보는 일이 어울려요.',money:'꼭 내야 하는 돈과 날짜를 적고 실제 생활에 맞게 계획을 세워 보세요.',relation:'서로 바라는 점이나 지켜야 할 약속을 직접 말로 나누어 보세요.',action:'부담되는 약속이 있다면 바꿀 수 있는 부분을 먼저 이야기해 보세요.'},
  편인:{title:'궁금한 것을 깊이 알아보기',meaning:'남들이 지나친 이유를 찾아보고 새롭게 생각해 보는 흐름이에요.',strength:'답을 외우기보다 왜 그런지 직접 알아보는 데 즐거움을 찾아보세요.',watch:'오래 생각만 하다 실제로 해 보는 일을 미루지 않는지 돌아보세요.',work:'새 기술을 배우거나 복잡한 문제의 이유를 자세히 알아보는 활동이 어울려요.',money:'새로운 돈 이야기를 들었다면 확인된 사실인지 먼저 알아보세요.',relation:'혼자 생각할 시간을 갖되 가까운 사람에게도 내 마음을 조금씩 들려주세요.',action:'궁금한 것 하나를 골라 직접 알아보고 배운 내용을 작은 활동으로 확인해 보세요.'},
  정인:{title:'배우고 나누기',meaning:'새로운 것을 배우고 내가 아는 것을 다른 사람과 나누는 흐름이에요.',strength:'천천히 배운 뒤 다른 사람도 알기 쉽게 설명해 보는 데 관심을 가져 보세요.',watch:'완벽하게 준비할 때까지 기다리느라 즐거운 일을 놓치지는 않는지 돌아보세요.',work:'가르치기, 글 정리하기, 사람 돌보기처럼 배운 것을 다른 사람과 나누는 일이 어울려요.',money:'앞으로 필요한 돈과 지금 가진 돈을 적어 생활에 필요한 준비를 확인하세요.',relation:'상대를 챙기기도 하고 힘들 때는 나도 도움을 받을 수 있도록 이야기해 보세요.',action:'새로 알게 된 것을 짧게 적거나 주변 사람에게 쉽게 설명해 보세요.'}
};
// Child and teen results avoid grown-up employment, income and romance advice.
const YOUNG={
  비견:{work:'좋아하는 놀이나 공부를 스스로 골라 조금씩 연습해 이뤄 보는 것이 잘 어울려요.',money:'아끼는 물건을 직접 챙기고 용돈이 있다면 필요한 것부터 골라 보세요.',relation:'친구나 가족에게 내 생각을 말하고 서로의 선택도 존중해 보세요.',action:'혼자 해 보고 싶은 작은 일 하나를 골라 보세요.'},
  겁재:{work:'친구와 함께 놀거나 서로 잘하는 것을 알려 주며 배우는 활동이 어울려요.',money:'친구와 물건이나 간식을 나눌 때 모두에게 공평한 방법을 이야기해 보세요.',relation:'친구와 힘을 모으고 서로 고마웠던 일을 말해 보세요.',action:'같이 만들거나 해결할 놀이 하나를 찾아보세요.'},
  식신:{work:'그림 그리기, 만들기, 실험처럼 손으로 배워 보는 활동이 어울려요.',money:'좋아하는 놀이에 필요한 물건을 잘 보관하고 오래 쓸 수 있게 챙겨 보세요.',relation:'가족이나 친구와 직접 만든 것을 보여 주고 함께 즐겨 보세요.',action:'좋아하는 작품을 하나 끝까지 만들어 보세요.'},
  상관:{work:'왜 그런지 질문하고 그림이나 글로 나만의 생각을 표현해 보는 일이 어울려요.',money:'새 물건이 갖고 싶다면 집에 있는 물건으로도 할 수 있는지 생각해 보세요.',relation:'다른 친구의 생각도 들어 보고 내 이야기를 차분히 말해 보세요.',action:'늘 하던 놀이의 새로운 방법을 생각해 보세요.'},
  편재:{work:'아직 해 보지 못한 수업이나 놀이를 여러 가지 경험해 보는 일이 어울려요.',money:'갖고 싶은 것이 많을 때 가장 필요한 것 하나부터 골라 보세요.',relation:'새로운 친구에게 먼저 인사하거나 익숙한 친구와 다른 활동을 해 보세요.',action:'가족이나 친구와 한 번도 해 보지 않은 안전한 놀이를 골라 보세요.'},
  정재:{work:'공부와 놀이를 할 시간을 정하고 작은 목표를 하나씩 이루는 일이 어울려요.',money:'용돈이 생기면 얼마를 쓰고 얼마를 남겼는지 적어 보세요.',relation:'친구와 정한 약속을 지키고 갑자기 바뀌면 알려 주세요.',action:'오늘 할 일 하나를 적고 끝냈을 때 표시해 보세요.'},
  편관:{work:'어려운 과제도 작은 부분부터 도전하고 모르는 것은 물어보는 방식이 좋아요.',money:'필요한 물건이 있다면 가까운 어른에게 먼저 이야기하고 함께 골라 보세요.',relation:'힘든 일이 있으면 혼자 참지 말고 믿을 만한 어른이나 친구에게 알려 주세요.',action:'처음 어려웠던 놀이를 쉬운 단계부터 다시 해 보세요.'},
  정관:{work:'해야 할 일을 차례대로 해 보고 작은 역할을 맡아 보는 방식이 어울려요.',money:'가족과 정한 물건 사용 약속이나 용돈 약속을 지켜 보세요.',relation:'함께 놀 때 서로의 순서와 약속을 똑같이 소중히 여겨 주세요.',action:'친구나 가족과 지킬 수 있는 약속 하나를 정해 보세요.'},
  편인:{work:'궁금한 내용 하나를 골라 책을 읽거나 여러 이야기를 찾아보는 활동이 어울려요.',money:'새 물건을 사기 전에 정말 필요한지 어른과 함께 알아보세요.',relation:'혼자 생각할 시간도 갖고 재미있게 알게 된 것을 친구에게 들려주세요.',action:'왜 그런지 궁금했던 질문 하나를 알아보세요.'},
  정인:{work:'천천히 배우고 내가 이해한 것을 내 말로 다시 이야기해 보는 방법이 어울려요.',money:'아끼는 물건을 잘 챙기고 필요한 것이 있다면 가까운 어른에게 말해 보세요.',relation:'친구가 궁금한 것을 함께 알아보고 나도 모르는 것은 물어보세요.',action:'오늘 새로 배운 것을 가족이나 친구에게 설명해 보세요.'}
};
export function youngLifeFields(god,branchGod,age){
  const a=YOUNG[god],b=YOUNG[branchGod];
  if(age<6)return {work:'보호자와 함께 안전한 놀이를 골라 여러 가지를 경험해 보세요. '+a.work,money:'아직 돈을 직접 관리할 나이는 아니에요. 아끼는 장난감을 함께 정리하며 물건을 소중히 여기는 법을 배워 보세요.',relation:'가까운 어른이 아이의 표현을 잘 들어 주고 편안한 시간을 함께 보내 주세요.',action:'좋아하는 놀이를 보호자와 함께 골라 보세요.'};
  return {work:a.work,money:a.money,relation:b.relation,action:b.action};
}
const DAY_NAMES=[
 ['곧게 자라는 나무','긴 방향을 세우고 차근차근 진행하는 이미지','목표를 고집하기보다 진행하며 방향을 조정하는 유연함'],
 ['부드럽게 뻗는 풀과 덩굴','환경을 관찰하고 관계 속에서 길을 만드는 이미지','상대에게 맞추는 것과 나의 의사를 표현하는 것의 균형'],
 ['주변을 비추는 태양','생각과 에너지를 밖으로 드러내고 주변과 나누는 이미지','빠르게 움직일 때 상대의 반응과 일정의 여유를 확인하는 습관'],
 ['따뜻하게 빛나는 촛불','작은 부분에도 집중하고 의미를 살피는 이미지','세심함이 지나친 자기 검열이 되지 않도록 여유를 두는 태도'],
 ['단단한 산','기준과 토대를 세우고 책임을 지속하는 이미지','안정적인 방식과 달라진 상황에 대한 대응을 비교하는 습관'],
 ['자라나는 것을 돌보는 정원','작은 변화를 관찰하며 필요한 것을 꾸준히 다듬는 이미지','주변을 돌보는 일과 나의 시간·우선순위를 함께 지키는 태도'],
 ['단단한 쇠','기준을 명확히 하며 복잡한 상황에서 선택을 정돈하는 이미지','분명한 원칙과 유연한 예외의 균형'],
 ['정교하게 다듬은 보석','차이를 세심히 구별하며 품질과 완성도를 중시하는 이미지','완벽한 답 대신 충분히 좋은 결과를 인정하는 태도'],
 ['넓게 흐르는 큰 물','여러 관점을 연결하고 변하는 환경에 맞춰 길을 찾는 이미지','다양한 가능성 중 하나를 구체적인 실행으로 옮기는 습관'],
 ['조용히 스며드는 빗물','관찰과 섬세한 사고를 통해 의미를 연결하는 이미지','혼자 생각한 내용을 말이나 글로 표현하는 태도']
];
const ELEMENT_WORDS=['성장·새로운 시작','표현·활동','기반·정리','원칙·판단','관찰·유연함'];
const ELEMENT_ACTIONS=['새로운 관심사를 작게 시도하기','생각을 말이나 결과물로 표현하기','일정을 정돈하고 안정적인 생활 기반 만들기','중요한 기준과 선택의 순서 정리하기','충분히 관찰하고 다른 관점을 받아들이기'];
const SEASONS=['한겨울의 물 기운','겨울 끝의 흙 기운','봄의 시작과 나무 기운','봄의 나무 기운','봄 끝의 흙 기운','여름의 시작과 불 기운','여름의 불 기운','여름 끝의 흙 기운','가을의 시작과 금 기운','가을의 금 기운','가을 끝의 흙 기운','겨울의 시작과 물 기운'];
const isUnclear=(r,i)=>i<2&&(r.alternatives||r.nearby?.length);
const isWealth=g=>g==='편재'||g==='정재';
const describe=(p,g)=>`${p.label}(${p.han}) · ${g}`;
export function natalProfile(r){
  const day=r.chart[2], [image,character,caution]=DAY_NAMES[day.stem];
  const month=isUnclear(r,1)?null:r.chart[1];
  const workGod=month?tenGod(day.stem,month.stem):null;
  const seasonGod=month?tenGod(day.stem,month.hidden[0]):null;
  const relationshipGod=tenGod(day.stem,day.hidden[0]);
  const hour=r.chart[3], hourGod=hour?tenGod(day.stem,hour.stem):null;
  const positions=[];
  r.chart.forEach((p,i)=>{
    if(!p||isUnclear(r,i))return;
    if(i!==2)positions.push({god:tenGod(day.stem,p.stem),label:['연주','월주','일주','시주'][i]+' 천간'});
    positions.push({god:tenGod(day.stem,p.hidden[0]),label:['연주','월주','일주','시주'][i]+' 지지 대표 기운'});
  });
  const godCounts=Object.keys(GODS).map(g=>({god:g,count:positions.filter(p=>p.god===g).length})).filter(p=>p.count).sort((a,b)=>b.count-a.count);
  const max=Math.max(...r.counts), prominent=ELEMENTS.filter((_,i)=>r.counts[i]===max);
  const missing=ELEMENTS.filter((_,i)=>r.counts[i]===0);
  const dominant=godCounts.filter(x=>x.count===godCounts[0]?.count);
  const wealth=positions.filter(p=>isWealth(p.god));
  const wealthGods=[...new Set(wealth.map(p=>p.god))];
  const young=r.ageYears<18?youngLifeFields(workGod??relationshipGod,relationshipGod,r.ageYears):null;
  const wealthBody=wealthGods.length?wealthGods.map(g=>GODS[g].money).join(' ')+' 사주에서 돈과 생활을 돌보는 방법을 읽어 본 것이지, 돈을 많이 벌거나 당첨된다는 뜻은 아니에요.':'사주 글자에서 돈과 관련된 표시를 찾기 어려운 경우예요. 돈이 없거나 불운하다는 뜻은 아니에요. 실제 생활에서 들어오는 돈과 나가는 돈을 돌아보세요.';
  return {
    title:`${image}의 성향`,
    summary:`일간은 ${STEMS[day.stem]}(${STEM_HAN[day.stem]})입니다. 전통적으로 ${image}에 비유하며, ${character}로 풀이해요. ${month?`태어난 달의 대표 기운은 ${SEASONS[month.branch]}이고, 바깥 활동의 주제는 ${GODS[workGod].title}, 환경 속 주제는 ${GODS[seasonGod].title}입니다.`:'절입 경계 때문에 태어난 달의 성격은 하나로 단정하지 않아요.'} 일지에 나타난 ${relationshipGod}의 상징을 가까운 관계에 비춰 보면, 주요 주제는 ‘${GODS[relationshipGod].title}’입니다.`,
    strengths:month?`${GODS[workGod].strength} 여기에 ${GODS[seasonGod].title}라는 월지의 주제도 더해져요. ${GODS[seasonGod].action}`:`${character}를 일상의 선택에 비춰 보세요. ${GODS[relationshipGod].strength}`,
    caution:`${caution}을 함께 기억해 보세요. ${month?GODS[workGod].watch:GODS[relationshipGod].watch}`,
    dominant:dominant.length?dominant.map(x=>`${x.god}(${GODS[x.god].title}, ${x.count}회)`).join(' · '):'확인 가능한 항목 없음',
    elements:`사주 글자에 가장 많이 나온 다섯 가지 자연의 기운 중 하나는 ${prominent.join('·')}이에요. ${prominent.map(x=>ELEMENT_WORDS[ELEMENTS.indexOf(x)]).join(', ')}의 상징을 함께 읽어 보세요. ${missing.length?`${missing.join('·')} 글자가 보이지 않더라도 무언가 부족하다거나 운이 나쁘다는 뜻은 아니에요. ${missing.map(x=>ELEMENT_ACTIONS[ELEMENTS.indexOf(x)]).join(', ')} 같은 활동을 생활 속 점검 주제로 활용할 수 있어요.`:'나무, 불, 흙, 쇠, 물이 사주 글자에 모두 있지만 이것만으로 완벽한 균형을 이뤘다고 할 수는 없어요.'}`,
    cards:[
      {title:young?'공부·놀이와 나의 재능':'직업·학업과 적성',basis:month?`월주 ${describe(month,workGod)} · 월지 ${seasonGod}`:'일간·일지 기준 (월주 불확실)',body:young?young.work+' '+GODS[workGod??relationshipGod].watch:month?`${GODS[workGod].work} ${GODS[seasonGod].watch} 실제로 좋아하고 잘하는 일인지도 함께 생각해 보세요.`:`${GODS[relationshipGod].work} 태어난 달의 글자를 확실하게 알기 어려워 이보다 자세한 직업 이야기는 하지 않아요.`},
      {title:young?'용돈·물건과 생활 습관':'재물·생활 기반',basis:wealth.length?wealth.map(p=>`${p.label} ${p.god}`).join(' · '):'확인된 원국의 대표 기운',body:young?young.money:wealthBody},
      {title:young?'가족·친구와 지내는 모습':'연애·가족·인간관계',basis:`일지 ${day.label} · ${relationshipGod}`,body:young?young.relation:`${GODS[relationshipGod].relation} ${GODS[relationshipGod].watch} 누구와 언제 만나거나 결혼한다는 뜻은 아니에요.`},
      {title:'장기적인 관심사와 생활 방식',basis:hour?`시주 ${describe(hour,hourGod)}`:'일간 기준 (출생시각 미상)',body:young?youngLifeFields(hourGod??relationshipGod,relationshipGod,r.ageYears).work+' '+youngLifeFields(hourGod??relationshipGod,relationshipGod,r.ageYears).action:hour?`${GODS[hourGod].work} ${GODS[hourGod].relation} ${GODS[hourGod].action}`:`${character}를 토대로 ${caution}도 생각해 보세요. 태어난 시간을 알면 앞으로 관심을 가질 수 있는 일도 조금 더 자세히 읽을 수 있어요.`}
    ]
  };
}
export function periodProfile(dayStem,p){
  const god=tenGod(dayStem,p.stem), branchGod=tenGod(dayStem,p.hidden[0]);
  const a=GODS[god], b=GODS[branchGod];
  return {god,branchGod,title:a.title,description:`${a.meaning} ${a.strength} ${god!==branchGod?`다른 글자에서는 ‘${b.title}’에도 관심을 가져 보라고 읽을 수 있어요.`:'두 글자 모두 비슷한 이야기라 이 흐름에 조금 더 눈길을 주어 보세요.'}`,
    work:a.work,money:(['편재','정재'].includes(god)?a:b).money,relation:b.relation,watch:a.watch,action:b.action,
    keywords:`${a.title}${god===branchGod?'':' · '+b.title}`};
}
