// A transparent, symmetric editorial rubric inspired by traditional Four
// Pillars symbolism. Scores are entertainment indices, not predictions.
import {ELEMENTS} from './saju-engine.js';
const mod=(x,n)=>((x%n)+n)%n;
const clamp=n=>Math.max(0,Math.min(100,Math.round(n)));
const mean=(...n)=>n.reduce((a,b)=>a+b,0)/n.length;
export const ELEMENT_NAMES=['Wood','Fire','Earth','Metal','Water'];
// Each entry describes a symbolic preference, gift, friction, practical ask.
export const TRAITS=[
 {ko:['새로운 길을 찾는 나무','새로운 계획을 시작하고 하나씩 키워 가는 일','함께 성장할 방향을 제안하는 힘','일이 뜻대로 자라지 않을 때 성급해지는 마음','지금 하고 싶은 일과 나중에 해도 될 일을 나눠 말하기'],en:['The growing tree','Starting a project and watching it develop','Suggesting a direction for shared growth','Impatience when a plan gets stuck','Separate what you want to do now from what can wait']},
 {ko:['따뜻하게 빛나는 불','마음을 표현하고 즐거운 순간을 함께 만드는 일','분위기를 살리고 마음을 말하는 힘','감정이 앞서 상대의 속도를 놓치는 순간','먼저 기분을 말하고 상대의 이야기를 끝까지 듣기'],en:['The warming flame','Expressing feelings and making lively shared moments','Bringing warmth and speaking about feelings','Moving too quickly when emotions run high','Name your feeling, then let the other person finish']},
 {ko:['든든하게 받쳐 주는 땅','차분한 일상과 믿을 만한 약속을 만드는 일','꾸준히 챙기고 안정감을 만드는 힘','변화가 갑자기 생길 때 불편해지는 마음','바뀌는 일정과 그대로 둘 약속을 함께 정하기'],en:['The steady ground','Building dependable routines and keeping promises','Offering steady care and a sense of stability','Discomfort when a routine suddenly changes','Agree on which plans can change and which commitments stay']},
 {ko:['반듯하게 정리하는 쇠','깔끔한 기준을 세우고 약속을 분명히 하는 일','복잡한 일을 정리하고 핵심을 찾는 힘','정확한 말이 상대에게 차갑게 들릴 수 있는 순간','잘잘못을 따지기 전에 원하는 바를 부드럽게 말하기'],en:['The carefully shaped metal','Creating clear standards and keeping expectations explicit','Organizing complexity and noticing what matters','Sounding sharper than intended when correcting details','Say what you need gently before debating who is right']},
 {ko:['깊이 생각하는 물','생각할 시간과 자유롭게 알아가는 경험','차분히 살피고 여러 가능성을 연결하는 힘','마음을 정리하는 동안 설명이 늦어지는 순간','혼자 생각할 시간과 다시 이야기할 시간을 미리 알려 주기'],en:['The reflective water','Having room to think and explore freely','Listening carefully and connecting different possibilities','Taking longer to explain feelings while reflecting','Say when you need quiet time and when you will reconnect']}
];
const modes={
 romance:{label:['연인 궁합','Romantic compatibility'],intro:['서로에게 마음을 표현하는 방식과 함께 즐거움을 만드는 방법으로 읽어요.','Explore affection, attraction and how you enjoy time together.'],axes:[
 ['affinity','애정과 끌림','Affection & connection','데이트에서 서로 마음이 편한 순간을 이야기해 보세요.','Talk about moments on a date when you each feel comfortable.'],
 ['communication','마음 표현','Communication','고맙거나 서운한 일을 짧게 말하고 상대가 원하는 반응을 물어보세요.','Name one appreciation or disappointment and ask what response helps.'],
 ['pace','데이트와 취향','Shared time','둘이 함께 할 활동과 각자 즐길 활동을 번갈아 골라 보세요.','Alternate shared activities with time for individual interests.'],
 ['support','서로를 챙기는 마음','Mutual care','힘든 날에는 위로, 해결책, 혼자 있을 시간 중 무엇이 필요한지 물어보세요.','On a hard day, ask whether comfort, solutions or quiet time would help.'],
 ['repair','다툼과 화해','Conflict & repair','감정이 격해지면 잠깐 쉬고 언제 다시 이야기할지 정하세요.','When emotions rise, pause and agree when to talk again.']]},
 marriage:{label:['결혼 궁합','Marriage compatibility'],intro:['가정을 함께 꾸려 나갈 때 중요한 생활 방식, 돈 관리, 가족과의 관계를 중심으로 읽어요.','Explore shared routines, household responsibilities, money conversations and family boundaries.'],axes:[
 ['pace','생활 습관','Daily routines','수면·식사·집안일의 기준을 각각 말하고 함께 지킬 작은 규칙을 정해 보세요.','Discuss sleep, meals and chores; agree on one practical household routine.'],
 ['practical','돈 관리와 계획','Money & planning','각자 꼭 필요한 지출과 즐기고 싶은 지출을 구분하고 공통 예산을 상의해 보세요.','Discuss necessary and optional spending and agree on a shared budget.'],
 ['support','가족과 책임','Family & responsibilities','양가 가족 행사와 가사·돌봄 역할을 공평하게 나누는 기준을 정해 보세요.','Agree together on family visits, chores and caregiving responsibilities.'],
 ['communication','애정과 대화','Affection & dialogue','매주 짧게 생활에서 고마웠던 것과 바꾸고 싶은 것을 나누어 보세요.','Set aside a short weekly check-in for gratitude and small changes.'],
 ['repair','갈등 해결','Conflict resolution','결혼의 큰 결정은 점수가 아닌 실제 가치관과 합의를 바탕으로 두 사람이 함께 결정하세요.','Base major marriage decisions on real values and mutual consent, not a score.']]},
 friend:{label:['친구 궁합','Friendship compatibility'],intro:['함께 놀고 대화하며 서로의 자유를 존중하는 관계를 살펴봐요.','Explore conversation, shared interests and the freedom to be yourselves.'],axes:[
 ['affinity','친밀감','Connection','같이 즐거웠던 순간을 떠올리고 다음 활동을 함께 골라 보세요.','Recall a good shared memory and choose the next activity together.'],
 ['communication','대화의 재미','Conversation','서로 관심 있는 주제를 번갈아 이야기해 보세요.','Take turns introducing topics you are excited about.'],
 ['pace','취향과 약속','Interests & plans','여가의 속도나 약속을 잡는 방식이 달라도 서로의 선택을 존중해요.','Respect different ways of making plans and spending free time.'],
 ['boundaries','개인 공간','Personal space','답장이 늦을 때 마음대로 이유를 추측하지 말고 편한 연락 방법을 정해 보세요.','Agree on a comfortable way to stay in touch without reading into slow replies.'],
 ['repair','서운함 풀기','Repairing tension','작은 서운함을 쌓아 두기보다 구체적인 상황과 바라는 점을 말해 보세요.','Explain a specific situation and what you would prefer before resentment builds.']]},
 work:{label:['직장 궁합','Workplace compatibility'],intro:['같이 일할 때 대화, 역할, 업무 속도가 어떤 식으로 맞물릴 수 있는지 읽어요.','Explore work styles, handoffs, communication and feedback.'],axes:[
 ['communication','업무 소통','Work communication','결정 사항과 마감일을 서로 같은 형식으로 확인해 보세요.','Confirm decisions and deadlines in a format both can use.'],
 ['pace','업무 속도','Work pace','빠른 초안과 꼼꼼한 확인이 필요한 일을 나누어 보세요.','Separate work that needs a quick first draft from work that needs careful review.'],
 ['practical','역할과 책임','Roles & ownership','업무마다 담당자와 완료 기준을 동의하고 기록하세요.','Agree on an owner and completion criteria for each task.'],
 ['support','협력과 도움','Collaboration','어려운 일을 맡았을 때 어디서 도움을 청할지 미리 정해 보세요.','Agree in advance where to ask for help on difficult tasks.'],
 ['repair','피드백과 조율','Feedback & alignment','사람 자체보다 구체적인 업무 행동을 두고 다음 방법을 합의하세요.','Give feedback on specific work behavior and agree on the next step.']]},
 business:{label:['사업 궁합','Business partnership'],intro:['아이디어를 실행하고 책임과 위험을 나누는 방식에 초점을 맞춰요.','Explore planning, execution, responsibilities and risk conversations.'],axes:[
 ['support','역할 분담','Complementary roles','아이디어·운영·재무 같은 실제 업무를 나누고 상대가 원하는 역할을 확인해 보세요.','Discuss actual work such as ideas, operations and finances; agree on roles.'],
 ['practical','돈과 책임','Money & accountability','출자, 비용 승인, 수익 분배, 그만두는 절차를 문서로 합의하세요.','Document contributions, spending approvals, profit allocation and exit procedures.'],
 ['pace','실행 속도','Execution pace','빠르게 시험할 단계와 충분히 검토할 단계를 구분하세요.','Separate quick experiments from decisions that need careful review.'],
 ['communication','의사결정','Decision-making','서로 의견이 다를 때 어떤 정보로 판단할지 기준을 합의하세요.','Agree what evidence will guide decisions when opinions differ.'],
 ['repair','위험과 갈등','Risk & disagreement','실제 계약과 재무 상황을 점검하고 궁합 점수로 투자나 동업을 결정하지 마세요.','Review actual agreements and finances; do not use a compatibility score to decide investments or partnerships.']]},
 family:{label:['가족 궁합','Family compatibility'],intro:['가족 사이 마음을 표현하고 서로 다른 생활과 경계를 존중하는 방법을 읽어요.','Explore affection, everyday care and respectful boundaries across family relationships.'],axes:[
 ['affinity','정서적 친밀감','Emotional connection','서로 편안했던 가족의 기억을 묻고 고마운 일을 하나 말해 보세요.','Ask about a comforting family memory and express one appreciation.'],
 ['communication','가족 간 대화','Family communication','충고를 하기 전에 이야기를 들어 줄지 도움을 줄지 물어보세요.','Before giving advice, ask if listening or practical help is wanted.'],
 ['support','돌봄과 책임','Care & responsibility','할 수 있는 돌봄과 도움이 필요한 부분을 솔직히 나누어 이야기하세요.','Discuss what care each person can offer and where help is needed.'],
 ['boundaries','존중과 거리','Respect & boundaries','가족이어도 각자 선택과 사생활이 있다는 점을 확인해 주세요.','Recognize that family members still have their own choices and privacy.'],
 ['repair','갈등과 화해','Conflict & repair','지난 잘못을 반복해 따지기보다 오늘 가능한 행동을 함께 정해 보세요.','Rather than relitigating old mistakes, agree on one constructive action today.']]}
};
export const KINDS=Object.keys(modes);
export const kindLabel=(kind,lang='ko')=>modes[kind]?.label[lang==='en'?1:0]??'';
const PAIRS=[[0,1],[2,11],[3,10],[4,9],[5,8],[6,7]];
const TRIPLES=[[8,0,4],[2,6,10],[11,3,7],[5,9,1]];
function branche(a,b){
 if(a===b)return {kind:'same',score:86,ko:'비슷한 생활 리듬의 상징을 가진 일지예요.',en:'Your day branches carry a similar rhythm.'};
 if(PAIRS.some(p=>p.includes(a)&&p.includes(b)))return {kind:'join',score:94,ko:'서로 연결되는 육합의 상징이 있어요.',en:'The traditional Six Harmonies link these day branches.'};
 if(mod(a-b,12)===6)return {kind:'opposite',score:56,ko:'서로 반대에 놓인 충의 상징이 있어요. 다름을 잘 조율하는 것이 중요해요.',en:'These day branches sit opposite each other, a traditional contrast that invites conscious coordination.'};
 if(TRIPLES.some(p=>p.includes(a)&&p.includes(b)))return {kind:'group',score:88,ko:'같은 삼합 그룹에 속해 함께 방향을 맞추는 상징이 있어요.',en:'The day branches belong to a traditional three-branch harmony group.'};
 return {kind:'neutral',score:74,ko:'특별한 합이나 충으로 분류되지 않아 생활 속 실제 선택이 더 중요해요.',en:'No special harmony or opposition is assigned by this rubric; actual choices matter more.'};
}
function elementLink(a,b){
 const d=mod(b-a,5);
 if(d===0)return {kind:'same',score:87,ko:'두 사람의 중심 오행이 같아 서로 비슷한 마음을 이해하는 상징이에요.',en:'You share the same central element, a symbol of familiar priorities.'};
 if(d===1||d===4){const from=d===1?0:1;return {kind:'generate',score:94,from,ko:'한쪽 오행이 다른 오행을 돕는 상생 관계예요. 도움을 주고받는 방식에 주목해요.',en:'One element nourishes the other in the traditional generating cycle. Pay attention to how help flows in both directions.'};}
 const from=d===2?0:1;return {kind:'control',score:66,from,ko:'한 오행이 다른 오행에 기준을 주는 상극 관계예요. 나쁜 궁합이라는 뜻이 아니라 서로의 기준과 속도를 조율하는 상징이에요.',en:'The elements form a traditional regulating relationship. This is not a bad match; it offers a symbol for negotiating boundaries and pace.'};
}
const normalized=counts=>{const n=counts.reduce((x,y)=>x+y,0)||1;return counts.map(x=>x/n);};
export function compatibilityReading(a,b,kind='romance',lang='ko'){
 const mode=modes[kind];if(!mode)throw Error('Unknown relationship type');
 const en=lang==='en',t=(ko,eng)=>en?eng:ko;
 const da=a.chart[2],db=b.chart[2],el=elementLink(da.stemElement,db.stemElement),br=branche(da.branch,db.branch);
 const A=normalized(a.counts),B=normalized(b.counts);
 const overlap=100*(1-A.reduce((s,v,i)=>s+Math.abs(v-B[i]),0)/2);
 const mix=mean(...A.map((v,i)=>v+B[i]===0?0:100)); // shared coverage of the five symbols
 const oppositePolarity=da.stem%2!==db.stem%2;
 const ma=!a.alternatives&&!a.nearby?.length?a.chart[1]:null,mb=!b.alternatives&&!b.nearby?.length?b.chart[1]:null;
 const month=ma&&mb?branche(ma.branch,mb.branch).score:null;
 const ha=a.chart[3],hb=b.chart[3],hour=ha&&hb?branche(ha.branch,hb.branch).score:null;
 const signals={
  affinity:mean(el.score,br.score,oppositePolarity?86:78),
  communication:mean(el.score,oppositePolarity?88:76,66+overlap*.3),
  pace:mean(br.score,65+overlap*.31,...(month===null?[]:[month])),
  practical:mean(78+(mix-60)*.35,month??br.score,72+overlap*.22),
  support:mean(el.kind==='generate'?96:el.kind==='same'?82:76,63+mix*.32,br.score),
  boundaries:mean(el.kind==='control'?65:88,oppositePolarity?79:86,br.score),
  repair:mean(el.kind==='control'?64:86,br.score,...(hour===null?[]:[hour]),70+mix*.22)
 };
 const axes=mode.axes.map(([key,ko,english,tipKo,tipEn])=>({key,label:t(ko,english),score:clamp(signals[key]),tip:t(tipKo,tipEn)}));
 const score=clamp(mean(...axes.map(x=>x.score)));
 const high=axes.reduce((x,y)=>x.score>=y.score?x:y),low=axes.reduce((x,y)=>x.score<=y.score?x:y);
 const traits=[da,db].map(p=>{const arr=TRAITS[p.stemElement][lang==='en'?'en':'ko'];return {symbol:t(ELEMENTS[p.stemElement],ELEMENT_NAMES[p.stemElement]),title:arr[0],preference:arr[1],gift:arr[2],friction:arr[3],ask:arr[4],polarity:t(p.stem%2?'음 · 차분히 살피는 상징':'양 · 바깥으로 펼치는 상징',p.stem%2?'Yin · receptive symbol':'Yang · active symbol'),han:p.han};});
 const headline=el.kind==='generate'?t('서로의 좋은 점을 키워 주는 두 사람','Two people who can nurture each other'):el.kind==='same'?t('비슷한 마음에서 시작하는 두 사람','Two people starting from familiar ground'):t('다름 속에서 균형을 찾아가는 두 사람','Two people finding balance in differences');
 const story=t(
  `${el.ko} ${br.ko} 두 사람의 오행 분포를 함께 보면 중심적인 습관을 비교할 수 있어요. ${high.label}은 상대적으로 편하게 이어질 수 있는 부분으로, ${low.label}은 서로의 실제 기대를 확인하며 조율할 부분으로 읽었어요.`,
  `${el.en} ${br.en} Comparing the visible birth elements offers another symbolic lens. ${high.label} is the strongest theme in this reading, while ${low.label.toLowerCase()} is worth discussing openly rather than assuming agreement.`);
 const context=mode.intro[en?1:0];
 const conversation=t(
  `첫 번째 사람은 '${traits[0].preference}', 두 번째 사람은 '${traits[1].preference}'에 마음이 향하는 상징으로 읽어요. 함께 시간을 보낼 때 서로가 편안함을 느끼는 방식이 같은지 물어 보세요.`,
  `The first person's central symbol favors ${traits[0].preference.toLowerCase()}. The second favors ${traits[1].preference.toLowerCase()}. Ask each other which of these descriptions actually feels familiar, rather than assuming the symbolism is accurate.`);
 const conflict=t(
  `첫 번째 사람은 ${traits[0].friction}, 두 번째 사람은 ${traits[1].friction}에 유의해 볼 만해요. ${low.tip} 서로 틀렸다고 결론내기보다 원하는 상황을 한 문장으로 설명하고, 두 사람이 지킬 수 있는 작은 약속을 만들어 보세요.`,
  `The first person's potential friction is ${traits[0].friction.toLowerCase()}; the second's is ${traits[1].friction.toLowerCase()}. ${low.tip} Try describing what you need in one sentence, then make a small agreement you can both keep.`);
 const evidence=t(
  `일간 오행 관계, 일지의 전통적인 합·충, 확인 가능한 월지와 시지, 표면 오행 분포를 점수에 반영했어요. 출생시각이 없거나 절기 경계가 불명확하면 해당 비교를 제외해요. 총점은 유형별 5개 지표의 평균이며 몽몽이의 자체 기준이에요.`,
  'Scores combine the day-stem element relationship, traditional day-branch harmony or opposition, available month/hour branches and the distribution of visible elements. Uncertain or missing pillars are excluded. The overall score is the average of five relationship-specific fictional editorial indices, not a validated relationship assessment.');
 const quality=(!a.known||!b.known||a.alternatives||b.alternatives||a.nearby?.length||b.nearby?.length)?t('출생시각 미상 또는 절기 경계가 있어 일부 글자를 제외한 풀이예요.','Some birth-time or solar-term information is uncertain; those comparisons are excluded.'):t('두 사람의 확인 가능한 네 기둥을 바탕으로 읽었어요.','Calculated from the available four pillars for both people.');
 return {kind,label:kindLabel(kind,lang),score,axes,high,low,traits,headline,story,context,conversation,conflict,evidence,quality,elementRelation:en?el.en:el.ko,branchRelation:en?br.en:br.ko};
}
