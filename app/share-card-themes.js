export const cardThemes = {
  wealth:{accent:'#e5c478',light:'#ffefd2',muted:'#c9ad8b',background:'#16120c',glow:'#5a4526',decoration:'coins',
    ko:['황금빛 골드','재물 · 행운 무드'],en:['Golden Glow','Wealth & fortune']},
  success:{accent:'#c8b6ff',light:'#eee5ff',muted:'#bcb0d5',background:'#16102c',glow:'#4d356d',decoration:'stars',
    ko:['로열 퍼플','성공 · 신비 무드'],en:['Royal Purple','Success & mystery']},
  love:{accent:'#f4a8c4',light:'#ffe3ed',muted:'#d6aabc',background:'#261220',glow:'#72374f',decoration:'petals',
    ko:['로즈 핑크','사랑 · 인연 무드'],en:['Rose Pink','Love & connection']},
  growth:{accent:'#6ee7b7',light:'#d2ffec',muted:'#a9cfc0',background:'#0c1e1a',glow:'#215943',decoration:'leaves',
    ko:['에메랄드 그린','변화 · 성장 무드'],en:['Emerald Green','Change & growth']},
  calm:{accent:'#93c5fd',light:'#e3f2ff',muted:'#a9bbd9',background:'#0e182a',glow:'#244c77',decoration:'moon',
    ko:['문라이트 블루','평온 · 심리 무드'],en:['Moonlight Blue','Calm & reflection']},
  caution:{accent:'#cbd5e1',light:'#f1f5f9',muted:'#b2bdcb',background:'#121622',glow:'#3c465b',decoration:'sparkles',
    ko:['미드나이트 실버','성찰 · 고요 무드'],en:['Midnight Silver','Stillness & caution']}
};

const recommendations = [
  ['caution',/주의|경고|흉몽|불안|근심|\b(?:caution\w*|warn\w*|anxiety|nightmare\w*|bad omen)\b/i],
  ['wealth',/재물|금전|금융|행운|\b(?:wealth|money|fortune|luck\w*|prosper\w*|abundance|financial)\b/i],
  ['love',/사랑|연애|인연|관계|우정|\b(?:love|romance|relationships?|connections?|affection|friendship)\b/i],
  ['success',/성취|성공|명예|도전|\b(?:success|achiev\w*|ambition|accomplishment|recognition)\b/i],
  ['growth',/변화|성장|새출발|전환|\b(?:growth|change|transition|renewal|transformation|new beginning\w*)\b/i],
  ['calm',/평온|차분|치유|휴식|안정|심리|\b(?:calm\w*|rest|heal\w*|seren\w*|peace\w*|stability)\b/i],
  ['wealth',/길몽|\b(?:good omen|auspicious)\b/i]
];

export function recommendCardTheme(dreamType) {
  return recommendations.find(([,pattern])=>pattern.test(dreamType??''))?.[0] ?? 'success';
}
