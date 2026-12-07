import {ruleFor, validNumbers} from '../../app/lottery.js';

export function newYorkProvider(dataset, combined) {
  const source = `https://data.ny.gov/d/${dataset}`;
  return {source, async load({game,id,before,fetcher}) {
    const url = new URL(`https://data.ny.gov/resource/${dataset}.json`);
    url.searchParams.set('$order','draw_date DESC');
    url.searchParams.set('$limit','21');
    const first = game.rules[0].since;
    url.searchParams.set('$where',before ? `draw_date >= '${first}T00:00:00' AND draw_date < '${before}T00:00:00'` : `draw_date >= '${first}T00:00:00'`);
    const response = await fetcher(url,{signal:AbortSignal.timeout(6000),cache:'no-store',headers:{Accept:'application/json'}});
    if (!response.ok) throw Error('NY Open Data HTTP '+response.status);
    const rows = await response.json();
    if (!Array.isArray(rows) || (!before && rows.length === 0)) throw Error('upstream');
    return rows.map(row => {
      const date = row.draw_date?.slice(0,10);
      const rule = date && ruleFor(game,date);
      const numbers = String(row.winning_numbers ?? '').trim().split(/\s+/).map(Number);
      const special = combined ? numbers.pop() : Number(row.mega_ball);
      if (!rule || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !validNumbers(numbers,rule.count,rule.max) || !validNumbers([special],1,rule.specialMax)) throw Error('invalid draw');
      return {id:date, game:id, date, numbers:numbers.sort((a,b)=>a-b), special};
    });
  }};
}
