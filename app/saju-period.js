import {tenGod} from './saju-engine.js';
import {GODS,periodProfile,youngLifeFields} from './saju-insights.js';

// Original, everyday explanations for the three time scales. The active
// ten-god relationship determines the theme. The birth pillars determine
// how that theme can be considered in the person's own life, not an event
// forecast. Identical natal patterns intentionally retain similar readings.
const TIME={
  비견:{year:'올해는 남들과 비교하기보다 내가 정말 하고 싶은 일을 하나 골라 끝까지 해 보는 이야기와 잘 맞아요. 주변이 빠르게 움직여도 내 속도로 쌓은 결과에 눈길을 줘 보세요.',month:'이번 달에는 작은 일이라도 내가 직접 결정해 해 보는 재미를 찾아보세요.',decade:'이 시기는 스스로 고른 길을 오래 이어 가며 나만의 실력을 쌓는 흐름으로 읽어요. 남의 기준보다 내 기준이 무엇인지 돌아볼 만해요.',focus:'스스로 고르고 해내는 것',cue:'혼자 먼저 해 보고 어려운 부분만 물어보기',family:'서로 혼자 있을 시간과 함께할 시간을 정하기'},
  겁재:{year:'올해의 이야기는 사람들과 함께 무언가 해 보며 서로의 좋은 점을 배우는 데 가까워요. 경쟁에서 이기는 것보다 공평하게 힘을 모으는 경험이 어떤 기쁨을 주는지 살펴보세요.',month:'이번 달에는 혼자 끙끙대던 일을 친구나 동료와 함께 해 보는 것이 재미있을 수 있어요.',decade:'오랫동안 이어 갈 사람들과 힘을 합치고 각자의 역할을 찾는 시기로 읽어요. 함께할 일과 직접 할 일을 구분해 보세요.',focus:'함께 해내고 내 몫도 인정받는 것',cue:'상대와 맡을 일을 나누어 적어 보기',family:'작은 일도 고맙다는 말을 서로 전하기'},
  식신:{year:'올해는 배운 것을 직접 만들어 보거나 좋아하는 일에 꾸준히 시간을 쓰는 이야기예요. 결과가 크지 않아도 내 손으로 마친 일이 쌓이는 재미를 느껴 보세요.',month:'이번 달에는 생각에만 머무른 것을 작게라도 눈에 보이게 만들어 보는 일과 잘 어울려요.',decade:'좋아하는 활동을 계속하며 실력이 조금씩 쌓이는 시기로 읽어요. 완성한 것을 사람들과 나누는 재미도 떠올려 보세요.',focus:'정성을 들여 직접 만드는 것',cue:'작게라도 하나 완성하고 다음에 고칠 점 적기',family:'같이 맛있는 것을 먹거나 작은 선물 만들기'},
  상관:{year:'올해는 전에 불편했던 일에서 다른 방법을 찾아보는 이야기예요. 꼭 대단한 변화가 아니더라도 무엇이 더 편하고 재미있는지 알아가는 시간이 잘 어울려요.',month:'이번 달에는 늘 하던 방식 중 조금 불편한 일을 찾아 더 쉽게 바꿔 보세요.',decade:'익숙한 방법을 다시 생각하고 나만의 표현을 찾는 시기로 읽어요. 새로운 생각을 실제 생활에서 시험해 보는 경험에 눈길을 주세요.',focus:'왜 그런지 묻고 더 나은 방법을 찾는 것',cue:'불편했던 일 하나를 새 방법으로 해 보기',family:'서로 같은 생각일 필요는 없다는 점 기억하기'},
  편재:{year:'올해는 새로운 이야기나 사람에게 열린 마음을 가져 보는 흐름으로 읽어요. 눈길이 가는 선택이 많다면 무엇이 정말 즐겁고 오래 이어 갈 수 있는 일인지 천천히 골라 보세요.',month:'이번 달에는 못 가 본 장소나 안 해 본 활동을 작게 경험해 보는 이야기가 어울려요.',decade:'여러 종류의 경험을 만나고 그중 소중한 것을 고르는 시기로 읽어요. 모든 것을 해내려 하기보다 나에게 필요한 것에 시간을 써 보세요.',focus:'여러 경험에서 재미있는 것을 찾아내는 것',cue:'관심 있던 장소나 활동 하나를 찾아보기',family:'가까운 사람과 새로운 추억을 만들어 보기'},
  정재:{year:'올해의 이야기는 큰 변화보다 작은 약속을 지키고 하루를 차근차근 꾸려 가는 데 가까워요. 지금까지 꾸준히 해 온 일 중 무엇을 이어 가고 싶은지 돌아보세요.',month:'이번 달에는 밀린 작은 일을 하나씩 끝내고 마음 편히 쉴 틈을 만드는 것과 잘 맞아요.',decade:'작은 성과를 차곡차곡 모아 편한 생활을 만들어 가는 시기로 읽어요. 계획을 세우되 상황이 달라지면 고쳐 나가는 것도 중요해요.',focus:'꾸준하게 정리하고 쌓는 것',cue:'하루에 꼭 끝낼 일 하나를 정하고 표시하기',family:'서로 지키기로 한 작은 약속을 챙기기'},
  편관:{year:'올해는 어려워 보였던 일을 작은 단계로 나누어 도전해 보는 이야기예요. 힘든 일을 혼자 참는 것이 잘하는 것은 아니니 필요하면 주변에 도움을 청해 보세요.',month:'이번 달에는 미뤄 둔 일을 무리하지 않는 크기로 나누어 시작하는 흐름이 어울려요.',decade:'목표가 뚜렷한 어려운 일에서 배워 가는 시기로 읽어요. 쉴 시간과 도움을 함께 마련하고 내 속도로 걸어가는 것이 중요해요.',focus:'어려운 일도 한 걸음씩 해결하는 것',cue:'처음에는 가장 쉬운 단계만 해 보기',family:'힘든 날 필요한 도움을 솔직히 말하기'},
  정관:{year:'올해의 이야기는 믿을 만한 관계와 작은 약속을 만들어 가는 데 가까워요. 남의 기대뿐 아니라 내가 지키고 싶은 기준이 무엇인지도 생각해 보세요.',month:'이번 달에는 함께하는 사람이 서로 무엇을 바라는지 이야기하고 작은 약속을 지켜 보는 일과 잘 맞아요.',decade:'맡은 일을 차분하게 해내며 믿음을 쌓는 시기로 읽어요. 모든 책임을 나 혼자 질 필요는 없다는 점도 기억해 주세요.',focus:'작은 약속을 지키며 믿음을 쌓는 것',cue:'하나의 약속을 정하고 지킬 수 있는지 확인하기',family:'불편한 약속은 참기보다 함께 다시 정하기'},
  편인:{year:'올해는 평소 궁금했던 일을 깊게 알아보고 새로운 생각을 만나는 이야기예요. 생각만 하다 끝내기보다 배운 것을 작은 경험으로 확인해 보는 재미를 찾아보세요.',month:'이번 달에는 자주 궁금했던 질문 하나를 직접 알아보는 시간이 잘 어울려요.',decade:'새로운 지식과 생각을 만나 나만의 방식으로 이해해 가는 시기로 읽어요. 충분히 생각하는 시간과 직접 해 보는 시간을 함께 챙겨 보세요.',focus:'궁금한 것을 깊이 알아가는 것',cue:'한 가지 질문에 답을 찾아 내 말로 정리하기',family:'혼자 생각할 시간을 존중하고 관심사를 조금씩 나누기'},
  정인:{year:'올해의 이야기는 새로운 것을 차근차근 배우고 이미 아는 것을 다른 사람과 나누는 데 가까워요. 잘 모르는 일을 부끄러워하지 말고 함께 배우는 즐거움을 만나 보세요.',month:'이번 달에는 이해하기 어렵던 것을 천천히 배우고 다른 사람에게 쉽게 설명해 보는 흐름이에요.',decade:'배움과 서로 돕는 관계를 오래 키워 가는 시기로 읽어요. 모두 알고 나서 시작하기보다 조금씩 배우면서 움직여 보세요.',focus:'배우고 서로 따뜻하게 알려 주는 것',cue:'새로 알게 된 것 하나를 가까운 사람에게 설명하기',family:'서로의 말을 끝까지 듣고 필요할 때 도와주기'}
};

// The 12 branches mark seasonal months. This adds one concrete monthly scene
// without implying a definite event or borrowing a random adjective.
const MONTH_SCENE=[
  '한겨울의 물처럼 조용히 생각할 시간을 챙기고 작게 시작할 일을 골라 보세요.',
  '겨울의 마지막 땅처럼 아직 마치지 못한 일과 다음에 준비할 일을 나누어 보세요.',
  '봄이 시작되는 때처럼 전에 궁금했던 것을 처음 해 보는 기회를 만들어 보세요.',
  '봄나무가 자라는 때처럼 작은 일이더라도 며칠씩 꾸준히 이어 가 보세요.',
  '봄을 보내는 땅처럼 지금까지 배운 것을 정리해 다음에 쓸 수 있게 모아 보세요.',
  '여름이 시작되는 때처럼 좋아하는 것을 말이나 글, 그림으로 보여 주는 시간을 가져 보세요.',
  '한여름의 햇빛처럼 신나는 일에 마음을 쓰되 편하게 쉬는 시간도 남겨 두세요.',
  '여름을 보내는 때처럼 많이 벌여 놓은 일 중 계속할 것과 멈출 것을 천천히 골라 보세요.',
  '가을이 시작되는 때처럼 지금 잘되는 일과 바꾸고 싶은 일을 살펴보세요.',
  '가을의 열매를 골라 담듯 나에게 가장 의미 있었던 일부터 챙겨 보세요.',
  '가을의 끝처럼 오래 미룬 작은 일을 한 가지 마치고 마음을 가볍게 해 보세요.',
  '겨울이 시작되는 때처럼 다음에 즐겁게 배우거나 해 보고 싶은 일을 떠올려 보세요.'
];

const readableGod=(r,p,branch=false)=>p?tenGod(r.dayStem,branch?p.hidden[0]:p.stem):null;

export function personalPeriodProfile(r,p,{kind='annual',age=r.ageYears}={}){
  const v=periodProfile(r.dayStem,p), main=TIME[v.god], sub=TIME[v.branchGod];
  const uncertain=Boolean(r.alternatives||r.nearby?.length);
  const workGod=uncertain?null:readableGod(r,r.chart[1]);
  const tasteGod=uncertain?null:readableGod(r,r.chart[1],true);
  const bondGod=readableGod(r,r.chart[2],true);
  const hourGod=readableGod(r,r.chart[3]);
  const young=age<18;
  // Birth-month work and inner-life symbols are linked to the active theme.
  // Do not claim a specific birth month where a solar-term boundary is unclear.
  const workFocus=workGod??bondGod;
  const workNote=workFocus===v.god
    ?'태어날 때의 사주에도 이와 같은 이야기가 있어요. 새로 잘하려 애쓰기보다 이미 즐기던 방식을 살려 보세요.'
    :`태어날 때의 사주에서는 ‘${TIME[workFocus].focus}’도 중요하게 읽혀요. 지금의 이야기와 함께 어떤 활동이 나에게 편한지 비교해 보세요.`;
  const bondNote=bondGod===v.branchGod
    ?'나의 가까운 관계에 대한 사주와도 같은 이야기라, 익숙한 따뜻함을 잘 살려 보세요.'
    :`가까운 사람과 지낼 때는 ‘${TIME[bondGod].family}’도 나의 사주에서 읽을 수 있는 이야기예요.`;
  const personal=kind==='annual'
    ?[workNote,bondNote,...(hourGod&&hourGod!==workFocus&&hourGod!==bondGod?[`혼자만의 관심사로는 ‘${TIME[hourGod].cue}’도 잘 맞을 수 있어요.`]:[])]
    :kind==='decade'
      ?[workNote,`이 시기에도 평소 좋아할 수 있는 ‘${TIME[tasteGod??bondGod].focus}’를 잊지 말고 함께 살펴보세요.`]
      :[`평소 나의 사주에서 ‘${TIME[tasteGod??bondGod].focus}’에 마음이 갈 수 있다고 읽어요. 이번 달에는 ‘${main.cue}’를 작게 해 보세요.`];
  const desc=[main[kind],...(v.god===v.branchGod?[]:[`또 다른 글자에서는 ‘${sub.focus}’도 함께 읽혀요.`]),...(kind==='monthly'?[MONTH_SCENE[p.branch]]:[])].join(' ');
  const ageCopy=young?youngLifeFields(v.god,v.branchGod,age):null;
  return {...v,description:desc,personal,work:ageCopy?.work??v.work,money:ageCopy?.money??v.money,relation:ageCopy?.relation??v.relation,action:ageCopy?.action??v.action,workLabel:young?'공부·놀이':age>=65?'활동·취미':'일·활동',moneyLabel:young?'용돈·물건':'돈·생활',relationLabel:young?'가족·친구':'가까운 사람과의 관계',focus:workFocus,bondGod,tasteGod,hourGod};
}
