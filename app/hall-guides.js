// Only use the symbol and themes already approved for the public card.
const reflections={
  change:['익숙한 것에서 달라지는 점','what is changing in familiar surroundings'],
  rest:['잠시 쉬어 갈 여유','room to pause'],
  growth:['조금씩 자라나는 가능성','potential that develops over time'],
  freedom:['스스로 선택할 수 있는 여지','the freedom to choose'],
  hope:['앞으로 기대하는 일','what you look forward to'],
  opportunity:['새롭게 열리는 가능성','an opening to try something new'],
  stability:['마음을 든든하게 해 주는 것','what helps you feel grounded'],
  recovery:['다시 힘을 얻는 과정','how strength returns'],
  courage:['두려워도 한 걸음 내딛는 마음','the resolve to take a step despite fear'],
  luck:['뜻밖의 좋은 변화에 대한 기대','the hope of a welcome surprise'],
  abundance:['이미 곁에 있는 넉넉함','what already feels plentiful'],
  confidence:['자신의 판단을 믿는 마음','trust in your own judgment'],
  calm:['마음이 고요해지는 순간','moments of stillness'],
  emotions:['꿈에서 가장 선명하게 남은 느낌','the feeling that lingered after waking'],
  'a new beginning':['이제 막 시작되는 일','what is just beginning']
};
export function symbolGuide(subject,theme,second,ko){
  const themes=[theme,second].filter(Boolean);
  const focus=themes.map(pair=>reflections[pair[1]]?.[ko?0:1]);
  if(!focus.every(Boolean)) return null;
  const meaning=themes.map(pair=>pair[ko?0:1]);
  return ko ? '이 꿈의 ‘'+subject+'’에 담긴 주제는 ‘'+meaning.join('’, ‘')+'’예요. '+focus.join(', 그리고 ')+'에 주목해 보세요.'
    : 'The symbol of '+subject+' in this dream points to '+meaning.join(' and ')+'. Consider '+focus.join(' and ')+'.';
}
