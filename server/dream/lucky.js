import {games,generate} from '../../app/lottery.js';

export function dreamNumbers(game,readingId,dream,report) {
  const seed=JSON.stringify([game,readingId,dream,report.symbols.map(symbol=>symbol.name)]);
  const {numbers:main,special:ball}=generate(games[game],seed);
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
