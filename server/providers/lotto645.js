import {validNumbers} from '../../app/lottery.js';

const origin = 'https://www.dhlottery.co.kr';
const firstDraw = Date.UTC(2002,11,7);
const week = 7 * 86400000;

export const lotto645 = {
  source:'https://m.dhlottery.co.kr/lt645/result',
  async load({id,before,fetcher}) {
    const url = new URL(before ? '/lt645/selectPstLt645InfoNew.do' : '/lt645/selectPstLt645Info.do',origin);
    if (before) {
      const day = Date.parse(before+'T00:00:00Z');
      if (!Number.isFinite(day)) throw Error('Invalid history date');
      const round = Math.ceil((day-firstDraw)/week);
      if (round<1) return [];
      url.searchParams.set('srchDir','center');
      url.searchParams.set('srchLtEpsd',String(round));
    }
    const response = await fetcher(url,{signal:AbortSignal.timeout(6000),cache:'no-store',headers:{Accept:'application/json'}});
    if (!response.ok) throw Error('Donghaeng HTTP '+response.status);
    const rows = (await response.json()).data?.list;
    if (!Array.isArray(rows) || !rows.length) throw Error('No draw data');
    const draws = new Map();
    for (const row of rows) {
      const round = Number(row.ltEpsd);
      const ymd = String(row.ltRflYmd);
      const date = ymd.replace(/^(\d{4})(\d{2})(\d{2})$/,'$1-$2-$3');
      const numbers = Array.from({length:6},(_,i)=>Number(row['tm'+(i+1)+'WnNo']));
      const special = Number(row.bnsWnNo);
      if (!Number.isSafeInteger(round) || round<1 || !/^\d{8}$/.test(ymd) ||
          Date.parse(date+'T00:00:00Z')!==firstDraw+(round-1)*week ||
          !validNumbers(numbers,6,45) || !validNumbers([special],1,45) || numbers.includes(special)) throw Error('Invalid draw');
      if (!before || date<before) draws.set(round,{id:String(round),game:id,date,numbers:numbers.sort((a,b)=>a-b),special});
    }
    return [...draws.values()].sort((a,b)=>Number(b.id)-Number(a.id));
  },
  nextPage(draws) {
    return Number(draws.at(-1)?.id)>1 ? draws.at(-1).date : null;
  }
};
