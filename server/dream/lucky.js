import {games,generate,ruleFor,validNumbers} from '../../app/lottery.js';
import {symbolPairs} from '../../app/locales/symbol-data.js';

export function dreamNumbers(game,readingId,dream,report,generator=generate) {
  const lottery=games[game];
  const rule=ruleFor(lottery);
  const tags=report.symbols.map(symbol=>symbol.name.trim()).filter(Boolean);
  const seed=JSON.stringify([game,readingId,dream,tags]);
  const valid=result=>validNumbers(result?.numbers,rule.count,rule.max) &&
    (rule.special==='ball' ? validNumbers([result.special],1,rule.specialMax) : result.special===null);

  let result;
  if (tags.length) {
    try { result=generator(lottery,seed); } catch {}
  }
  if (!valid(result)) {
    const symbols=symbolPairs.filter(({korean,english})=>korean.pattern.test(dream) || english.pattern.test(dream))
      .slice(0,8).map(({korean})=>korean.name);
    result=generate(lottery,JSON.stringify(['catalog',game,readingId,dream,symbols]));
  }

  const {numbers:main,special:ball}=result;
  const special=ball===null ? [] : [ball];
  const korean=report.locale==='ko';
  const generationSummary=korean
    ? '꿈의 내용과 해몽에 나온 상징을 바탕으로 복권 규격에 맞는 조합을 만들었어요.'
    : 'This combination uses your dream and its interpreted symbols, within the rules of the selected game.';
  return {status:'complete',game,main_numbers:main,special_numbers:special,generation_summary:generationSummary,
    explanations:[['main',main],['special',special]].flatMap(([group,numbers])=>numbers.map(number=>({
      number,group,symbol:korean?'꿈의 상징':'Dream symbols',reason:generationSummary,
      method:'derived',source_id:'mongmong_derived_v4',source_title:'',original_number:null
    })))};
}
