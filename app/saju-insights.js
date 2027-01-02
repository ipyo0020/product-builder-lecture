import {ELEMENTS, STEMS, STEM_HAN,tenGod} from './saju-engine.js';

// Original plain-language interpretations. The calculated ten-god relationships
// select the text; none of these cultural symbols is a verified prediction.
export const GODS={
  비견:{title:'자기 주도와 전문성',meaning:'자신과 같은 기운으로, 주체성·동료·독립을 상징합니다.',strength:'스스로 기준을 세우고 반복해서 실력을 쌓는 힘을 떠올리게 해요.',watch:'독립적으로 해결하려다 의견을 나눌 기회를 놓칠 수 있다는 주제입니다.',work:'한 분야의 기술을 내 것으로 익히고 결과에 책임지는 역할, 개인 프로젝트나 전문 실무를 살펴볼 만해요.',money:'내가 직접 관리하는 생활비와 고정비를 구별하고, 공동 지출의 기준을 따로 정리해 보세요.',relation:'친밀함과 독립성을 함께 존중하는 관계에 초점을 두고, 서로 다른 생활 방식을 인정하는 것이 중요해요.',action:'지금 하는 일 중 내 선택으로 개선할 수 있는 한 가지를 정해 보세요.'},
  겁재:{title:'협력과 나의 몫',meaning:'자신과 비슷하지만 음양이 다른 기운으로, 경쟁·동료·분담을 상징합니다.',strength:'혼자 하기 어려운 일을 사람들과 함께 추진하는 장면과 연결됩니다.',watch:'협력의 열기가 커질수록 역할이나 시간의 경계가 흐려질 수 있다는 주제예요.',work:'팀 단위 업무, 협상, 현장 운영처럼 이해관계가 다른 사람을 조율하는 상황을 살펴보세요.',money:'공동 비용이나 약속은 누가 무엇을 부담하는지 기록하고, 지출은 실제 여건으로 판단해 보세요.',relation:'친구나 가까운 사람과도 부탁을 수락하기 전에 기대와 가능한 범위를 솔직히 이야기해 보세요.',action:'함께 진행 중인 일의 역할과 완료 기준을 말로 확인해 보세요.'},
  식신:{title:'재능을 결과로 만드는 힘',meaning:'내 기운이 자연스럽게 밖으로 뻗는 관계로, 생산·기술·표현을 상징합니다.',strength:'좋아하는 활동을 꾸준히 반복하고 구체적인 결과물로 쌓아 가는 이미지를 지닙니다.',watch:'편안한 방식만 반복하면 새로운 시도를 미루기 쉽다는 관점도 있습니다.',work:'제작, 실무 기술, 콘텐츠, 교육처럼 손에 잡히는 결과물을 만드는 일에서 관심사를 발견해 보세요.',money:'일에 들이는 시간과 실제 확보되는 보상을 기록해 자신의 활동이 지속 가능한지 살펴보세요.',relation:'거창한 약속보다 일상의 작은 배려와 시간을 함께 쓰는 방식에서 편안함을 찾아보세요.',action:'관심 있는 활동을 작은 완성품으로 만들어 반응을 확인해 보세요.'},
  상관:{title:'새로운 관점과 개선',meaning:'내 생각을 밖으로 드러내는 관계로, 표현·질문·기존 방식의 개선을 상징합니다.',strength:'익숙한 규칙에서 불편한 점을 발견하고 다른 방법을 제안하는 이미지를 지닙니다.',watch:'아이디어의 속도와 상대가 받아들이는 속도가 다를 수 있으므로 전달 방식도 함께 살펴보세요.',work:'기획, 분석, 디자인, 문제 해결처럼 기존 절차를 개선하거나 관점을 바꾸는 일을 탐색해 보세요.',money:'충동적인 소비나 새 제안에 반응하기 전에 필요한 비용과 얻는 편의를 비교해 보세요.',relation:'솔직함을 살리되 내가 원하는 변화와 상대의 입장을 구분해서 표현해 보세요.',action:'바꾸고 싶은 점을 비판으로 끝내지 말고 실현 가능한 제안 하나로 정리해 보세요.'},
  편재:{title:'기회와 선택의 감각',meaning:'내가 다루는 자원과의 관계로, 여러 선택지·교류·유동적인 활동을 상징합니다.',strength:'낯선 환경에서 사람과 자원을 연결하고 여러 가능성을 비교하는 이미지와 맞닿아 있어요.',watch:'선택지가 많아질 때 시간과 노력의 분산, 감당할 수 있는 범위를 함께 점검하는 주제입니다.',work:'거래, 기획, 영업, 프로젝트 운영처럼 다양한 요구를 파악하고 현실적인 조건을 비교하는 일을 떠올려 보세요.',money:'새로운 수입 가능성과 기존 생활비를 혼동하지 말고 조건·비용·책임을 실제 자료로 비교해 보세요.',relation:'새로운 만남과 경험을 즐기면서도 가까운 사람에게 어떤 시간을 내어 줄 수 있는지 구체적으로 이야기해 보세요.',action:'관심이 가는 제안의 장점뿐 아니라 필요한 시간과 책임을 한 장에 정리해 보세요.'},
  정재:{title:'꾸준한 축적과 생활 기반',meaning:'내가 다루는 자원과의 관계로, 계획·관리·일상의 안정성을 상징합니다.',strength:'한 번 정한 생활 기준을 지키면서 눈에 보이는 성과를 조금씩 쌓는 이미지입니다.',watch:'안정만 우선하다 선택의 여지를 너무 좁히고 있지는 않은지 돌아보는 관점이에요.',work:'정리된 절차와 책임이 있는 업무, 일정·품질·비용 관리처럼 꾸준한 운영 능력을 발휘하는 장면을 탐색해 보세요.',money:'정기 수입과 필수 지출을 구분하고 달마다 실제 기록을 확인하는 습관이 어울리는 상징이에요.',relation:'오래 지킬 수 있는 약속, 생활 가치관의 일치와 작은 신뢰의 축적을 중요하게 보는 관점입니다.',action:'반복되는 일과 지출 중 불필요한 것을 하나 확인하고 기준을 정리해 보세요.'},
  편관:{title:'도전과 책임의 조율',meaning:'나를 제어하는 기운과의 관계로, 과제·긴장·결단을 상징합니다.',strength:'제약이 있는 상황에서 목표를 분명히 하고 책임을 다하는 이미지를 지닙니다.',watch:'부담을 능력의 증명으로 여기지 말고 스스로 감당 가능한 범위를 점검하는 주제예요.',work:'문제 해결이나 중요한 판단이 필요한 역할에서 책임, 권한, 지원 체계가 맞는지 살펴보세요.',money:'압박을 느끼는 계약이나 지출은 즉시 결정하지 말고 감당 가능한 의무와 조건을 확인해 보세요.',relation:'걱정이나 기대를 통제의 형태로 전하지 않고, 원하는 것과 가능한 것을 서로 확인해 보세요.',action:'큰 책임 하나를 작은 단계로 나누고 도움을 구할 사람과 시간을 정해 보세요.'},
  정관:{title:'신뢰와 역할의 정립',meaning:'나를 제어하는 기운과의 관계로, 원칙·책임·사회적 약속을 상징합니다.',strength:'일정한 기준을 지키고 맡은 역할을 통해 신뢰를 형성하는 장면을 떠올리게 합니다.',watch:'타인의 기대를 모두 충족하려고 하기보다 내 책임의 범위를 분명히 하는 것이 주제입니다.',work:'체계적인 조직, 기준이 명확한 전문 업무, 품질이나 사람을 관리하는 책임 있는 역할을 살펴보세요.',money:'반드시 지켜야 할 납부 일정, 계약과 고정 비용을 정리하고 실제 조건에 맞춰 생활 계획을 세워 보세요.',relation:'상대와 존중하는 방식, 서로가 지킬 약속과 생활에서의 책임을 대화로 확인해 보세요.',action:'마음에 부담으로 남아 있는 약속 중 조정할 수 있는 것을 찾아보세요.'},
  편인:{title:'깊은 탐색과 독창성',meaning:'나를 돕는 기운과의 관계로, 관찰·연구·새로운 관점을 상징합니다.',strength:'겉으로 드러난 답을 그대로 받아들이기보다 원리를 파고들고 낯선 관점을 연결하는 이미지예요.',watch:'생각을 깊이 이어 가는 과정에서 실제 시도와 피드백이 뒤로 밀리지 않는지 살펴보세요.',work:'연구, 새로운 기술 학습, 전문 분야 분석처럼 집중하여 지식을 연결하는 환경을 탐색해 보세요.',money:'정보를 많이 접할수록 유용한 정보와 확인되지 않은 기대를 구분하고 필요한 비용만 실제 기록으로 살펴보세요.',relation:'혼자 정리할 시간과 함께 대화할 시간을 균형 있게 만들고 생각을 상대에게 설명하는 연습을 해 보세요.',action:'깊이 알아보고 싶은 주제 하나를 정해 배운 내용을 작은 실험으로 검토해 보세요.'},
  정인:{title:'배움과 기반을 만드는 힘',meaning:'나를 돕는 기운과의 관계로, 지식·보호·돌봄을 상징합니다.',strength:'신뢰할 수 있는 지식을 쌓고 경험을 정리하여 주변을 돕는 이미지를 지닙니다.',watch:'준비가 충분해질 때까지 기다리느라 원하는 경험을 미루고 있지는 않은지 살펴보세요.',work:'교육, 문서, 지식 전달, 돌봄처럼 배운 것을 체계적으로 활용하고 공유하는 활동을 탐색해 보세요.',money:'장기 계획과 생활에 필요한 자원을 실제 기록으로 확인하고 준비하는 과정에 초점을 두어 보세요.',relation:'상대를 보살피는 일뿐 아니라 내가 지원을 필요로 할 때도 솔직하게 도움을 요청해 보세요.',action:'새로 배운 것을 정리해 누군가에게 설명하거나 직접 적용해 보세요.'}
};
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
  const wealthBody=wealthGods.length?wealthGods.map(g=>GODS[g].money).join(' ')+' 재성은 금전뿐 아니라 내가 맡아 관리하는 시간과 자원의 상징이기도 해요. 실제 수익이나 당첨 가능성을 뜻하지는 않습니다.':'확인 가능한 천간·지지의 대표 기운에는 재성(정재·편재)이 나타나지 않습니다. 이는 재물의 많고 적음을 뜻하지 않아요. 현재의 생활 필요와 실제 수입·지출을 정리하는 방향으로 참고해 보세요.';
  return {
    title:`${image}의 성향`,
    summary:`일간은 ${STEMS[day.stem]}(${STEM_HAN[day.stem]})입니다. 전통적으로 ${image}에 비유하며, ${character}로 풀이해요. ${month?`태어난 달의 대표 기운은 ${SEASONS[month.branch]}이고, 바깥 활동의 주제는 ${GODS[workGod].title}, 환경 속 주제는 ${GODS[seasonGod].title}입니다.`:'절입 경계 때문에 태어난 달의 성격은 하나로 단정하지 않아요.'} 일지에 나타난 ${relationshipGod}의 상징을 가까운 관계에 비춰 보면, 주요 주제는 ‘${GODS[relationshipGod].title}’입니다.`,
    strengths:month?`${GODS[workGod].strength} 여기에 ${GODS[seasonGod].title}라는 월지의 주제도 더해져요. ${GODS[seasonGod].action}`:`${character}를 일상의 선택에 비춰 보세요. ${GODS[relationshipGod].strength}`,
    caution:`${caution}을 함께 기억해 보세요. ${month?GODS[workGod].watch:GODS[relationshipGod].watch}`,
    dominant:dominant.length?dominant.map(x=>`${x.god}(${GODS[x.god].title}, ${x.count}회)`).join(' · '):'확인 가능한 항목 없음',
    elements:`표면에서 가장 많이 나타나는 오행은 ${prominent.join('·')}입니다. ${prominent.map(x=>ELEMENT_WORDS[ELEMENTS.indexOf(x)]).join(', ')}의 상징을 함께 읽어 보세요. ${missing.length?`표면에 ${missing.join('·')} 글자가 보이지 않아도 결핍이나 불운을 의미하지 않습니다. ${missing.map(x=>ELEMENT_ACTIONS[ELEMENTS.indexOf(x)]).join(', ')} 같은 활동을 생활 속 점검 주제로 활용할 수 있어요.`:'다섯 오행이 표면에 모두 나타나지만 실제 균형이나 세력이 확정되는 것은 아니에요.'}`,
    cards:[
      {title:'직업·학업과 적성',basis:month?`월주 ${describe(month,workGod)} · 월지 ${seasonGod}`:'일간·일지 기준 (월주 불확실)',body:month?`${GODS[workGod].work} ${GODS[seasonGod].watch} 실제 적성과 환경을 함께 비교해 보세요.`:`${GODS[relationshipGod].work} 정확한 월주가 없는 상태이므로 구체적인 진로를 단정하지 않습니다.`},
      {title:'재물·생활 기반',basis:wealth.length?wealth.map(p=>`${p.label} ${p.god}`).join(' · '):'확인된 원국의 대표 기운',body:wealthBody},
      {title:'연애·가족·인간관계',basis:`일지 ${day.label} · ${relationshipGod}`,body:`${GODS[relationshipGod].relation} ${GODS[relationshipGod].watch} 이는 특정 상대와의 인연이나 결혼 시기를 의미하지 않아요.`},
      {title:'장기적인 관심사와 생활 방식',basis:hour?`시주 ${describe(hour,hourGod)}`:'일간 기준 (출생시각 미상)',body:hour?`${GODS[hourGod].work} ${GODS[hourGod].relation} ${GODS[hourGod].action}`:`${character}를 토대로 ${caution}도 생각해 보세요. 출생시간을 입력하면 장기적인 관심사에 해당하는 시주를 함께 풀이할 수 있어요.`}
    ]
  };
}
export function periodProfile(dayStem,p){
  const god=tenGod(dayStem,p.stem), branchGod=tenGod(dayStem,p.hidden[0]);
  const a=GODS[god], b=GODS[branchGod];
  return {god,branchGod,title:a.title,description:`${a.meaning} ${a.strength} ${god!==branchGod?`지지에 나타난 ${branchGod}도 함께 읽으면 추가 주제는 ‘${b.title}’입니다.`:'천간과 지지의 대표 기운이 같은 십성이어서 같은 주제가 반복됩니다.'}`,
    work:a.work,money:(['편재','정재'].includes(god)?a:b).money,relation:b.relation,watch:a.watch,action:b.action,
    keywords:`${a.title}${god===branchGod?'':' · '+b.title}`};
}
