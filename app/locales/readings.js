import {symbols, englishSymbols, symbolPairs, englishByKorean, koreanByEnglish, moodNames} from './symbol-data.js';
function interpretEnglish(input){
 const selected=input.word&&input.text.includes(input.word)?input.word:"";
 const entry=englishSymbols.find(s=>s.name===selected)??englishByKorean.get(selected);
 const matched=symbolPairs.filter(({english,korean})=>english!==entry&&(english.pattern.test(input.text)||korean.pattern.test(input.text)))
  .slice(0,selected?7:8).map(({english})=>english);
 if(selected){
  if(entry||!matched.some(s=>s.pattern.test(selected))){
   matched.unshift(entry??{name:selected,description:"Recall what this detail looked like and how you felt when it appeared."});
  }
 }
 const motif=matched[0]?.name;
 const scene=motif?`“${motif}”`:"the scene you remember most clearly";
 const feelings=input.moods.map(m=>moodNames[m].toLowerCase()).join(", ")||"the feeling that stayed with you after waking";
 return {
  summary:input.text.length>220?input.text.slice(0,220)+"…":input.text,
  overview:`Start with ${scene}. Think about a recent experience that brought up similar feelings: ${feelings}.`,
  elements:matched.map(({name,description})=>({name,description})),
  tags:matched.map(({name})=>name),
  traditional:`In folk dream interpretation, a striking image such as ${scene} can suggest a period of change. The details of the dream shape how people read the image.`,
  psychological:`Dreams can mix recent memories with familiar feelings. Think about whether the feeling you had during ${scene} has come up in daily life.`,
  areas:[
   ["Money","Notice how you have felt about spending or saving lately."],
   ["Business","Think about a decision you are making between a familiar option and a new one."],
   ["Work","Recall a recent moment at work that stayed on your mind."],
   ["Romance","Think about a moment in the dream when you wanted to get closer or have more space."],
   ["Relationships","Compare how you felt when you were alone in the dream and when others were there."]
  ],
  message:motif?`Write down one word for how you feel when you remember ${scene}.`:"Write down the scene that stayed with you and take a moment to notice how it felt."
 };
}

function interpretKorean(input){
 const selected=input.word&&input.text.includes(input.word)?input.word:"";
 const entry=symbols.find(s=>s.name===selected)??koreanByEnglish.get(selected);
 const matched=symbols.filter(s=>s!==entry&&(s.pattern.test(input.text)||englishByKorean.get(s.name)?.pattern.test(input.text))).slice(0,selected?7:8);
 if(selected) {
  matched.unshift(entry??{name:selected,description:`꿈에서 ‘${selected}’의 모습이 어땠는지 떠올려 보세요. 그 순간의 감정과 비슷한 느낌을 최근에 경험했는지 살펴볼 수 있어요.`});
 }
 const people=[...new Set(input.text.match(/친구|가족|엄마|어머니|아빠|아버지|연인|동료|낯선 사람|누군가/g)||[])],motif=matched[0]?.name||"가장 선명한 장면",feeling=input.moods.join(", ")||"깨어난 뒤 가장 선명했던 감정";
 return {summary:input.text.length>220?input.text.slice(0,220)+"…":input.text,overview:`이 꿈에서는 ‘${motif}’에 주목해 볼 수 있어요. ${people.length?people.join(", ")+"와(과)의 거리나 대화도 함께 떠올려 보세요. ":""}그 장면에서 느낀 ${feeling}이(가) 최근 어떤 경험과 닮았는지 살펴보세요.`,elements:[...matched.map(s=>({name:s.name,description:s.description})),...people.map(name=>({name,description:`꿈속 ${name}에게 어떤 감정을 느꼈는지 현실의 관계와 연결해 돌아보세요.`}))],tags:matched.map(s=>s.name),traditional:`민간 해몽에서는 ‘${motif}’처럼 인상 깊은 이미지에 상황의 변화나 새로운 국면을 빗대기도 했어요. 같은 상징도 맥락에 따라 다르게 읽힙니다.`,psychological:`최근 경험과 기억이 꿈속 장면으로 섞여 나타날 수 있어요. ‘${motif}’에서 느낀 감정이 평소에도 나타나는지 가볍게 기록해 보세요.`,areas:[["재물","요즘 돈을 쓰거나 모으는 일에서 어떤 감정이 드는지 살펴보세요."],["사업",`‘${motif}’처럼 익숙한 환경과 새로운 환경 사이에서 어떤 선택을 하고 싶었는지 돌아보세요.`],["직장","최근 업무 중 마음에 걸렸던 순간을 떠올려 보세요."],["연애","꿈에서 다가가거나 멀어지고 싶었던 순간의 거리감을 떠올려 보세요."],["인간관계",people.length?`꿈에 나타난 ${people.join(", ")}에게 어떤 말이 하고 싶었는지 생각해 보세요.`:"꿈속에서 혼자였을 때와 함께였을 때의 느낌을 비교해 보세요."]],message:matched.length?`오늘은 ‘${motif}’을(를) 떠올릴 때 드는 감정을 한 단어로 적어 보세요.`:"가장 오래 남은 장면을 한 문장으로 적고, 그때의 마음을 천천히 살펴보세요."};
}
export function followupEnglish(r,q){
  const related=r.elements.find(x=>q.toLowerCase().includes(x.name.toLowerCase())||englishSymbols.find(s=>s.name===x.name)?.pattern.test(q));
  if(related)return related.description+" Did you feel that way for the rest of the dream?";
  if(/predict|future|diagnos|lottery/i.test(q))return "A dream cannot predict future outcomes or diagnose a health condition.";
  if(/again|repeat|recurr|often|same dream/i.test(q))return "If the scene keeps recurring, write down what was happening that day and how you felt in the dream.";
  return r.tags.length?`Think back to “${r.tags[0]}”. Was there a moment when your feelings changed?`:"Think back to the clearest scene. Was there a moment when your feelings changed?";
}
export function followupKorean(r,q){
const related=r.elements.find(x=>q.includes(x.name));if(related)return related.description+" 그 순간의 감정이 꿈이 끝날 때까지 이어졌나요?";if(/반복|또|자주/.test(q))return"같은 장면이 반복된다면 꿈을 꾼 날의 상황과 감정을 나란히 기록해 보세요.";if(/미래|예언|당첨|진단/.test(q))return"꿈을 통해 미래의 결과를 예측하거나 건강 상태를 진단할 수 없어요.";return `‘${r.tags[0]||"가장 선명한 장면"}’을 떠올리며 감정이 달라진 순간이 있었는지 살펴보세요.`}

export {interpretKorean, interpretEnglish};
