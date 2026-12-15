import {games} from './lottery.js';
import {lotteryLabel} from './hall.js';

const samples={lotto645:[6,24,41],powerball:[12,33,9],mega:[17,48,7]};

// Inline flags also render on platforms without regional indicator emoji.
const trigrams=['111','010','101','000'].map((bars,i)=>{
  const x=i%2 ? 300 : -300;
  const y=i<2 ? -200 : 200;
  const lines=[...bars].map((solid,j)=>`<path transform="translate(${(j-1)*25} 0)" d="${solid==='1'?'M0 -75V75':'M0 -75V-6.25M0 6.25V75'}"/>`).join('');
  return `<g transform="translate(${x} ${y}) rotate(${x*y>0?33.69:-33.69})">${lines}</g>`;
}).join('');
const korea=`<svg aria-hidden="true" viewBox="-450 -300 900 600">
  <path fill="white" d="M-450 -300H450V300H-450Z"/>
  <g stroke="black" stroke-width="16.67">${trigrams}</g>
  <g transform="rotate(33.69)"><circle r="150" fill="#0047a0"/>
  <path fill="#cd2e3a" d="M-150 0a150 150 0 0 1 300 0a75 75 0 0 0-150 0a75 75 0 0 1-150 0"/></g>
</svg>`;
const stars=Array.from({length:9},(_,row)=>Array.from({length:6-row%2},(_,column)=>
  `<path transform="translate(${(2*column+1+row%2)*8.23} ${(row+1)*7})" d="M0 -4 2.35 3.24-3.8-1.24H3.8L-2.35 3.24Z"/>`
).join('')).join('');
const usa=`<svg aria-hidden="true" viewBox="0 0 247 130">
  <path fill="white" d="M0 0H247V130H0Z"/>
  <path stroke="#b22234" stroke-width="10" d="M0 5H247M0 25H247M0 45H247M0 65H247M0 85H247M0 105H247M0 125H247"/>
  <path fill="#3c3b6e" d="M0 0H99V70H0Z"/><g fill="white">${stars}</g>
</svg>`;

export function lotteryChoice(language,copy,esc,selected,ids=Object.keys(games)) {
  return `<fieldset class="lottery-choice" aria-describedby="lottery-choice-help">
    <legend>${copy('lotteryChoice')}</legend><p id="lottery-choice-help">${copy('lotteryChoiceHelp')}</p>
    <div class="lottery-choice-grid">${ids.map(id=>`<label class="lottery-choice-card">
      <input type="radio" name="dream-game" value="${id}" ${id===selected?'checked':''} required>
      <span class="lottery-choice-content">${games[id].country==='KR'?korea:usa}
      <strong>${esc(lotteryLabel(id,language))}</strong><span class="lottery-choice-check" aria-hidden="true">✓</span>
      <span class="lottery-choice-balls" aria-hidden="true">${samples[id].map(n=>`<i>${n}</i>`).join('')}</span></span>
    </label>`).join('')}</div></fieldset>`;
}
