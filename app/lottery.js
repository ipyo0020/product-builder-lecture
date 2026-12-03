const usTiers = [[5,true],[5,false],[4,true],[4,false],[3,true],[3,false],[2,true],[1,true],[0,true]];
export const games = {
  lotto645: {name:'Lotto 6/45', country:'KR', zone:'Asia/Seoul', days:[6], time:'20:35', provider:'unavailable', rules:[{since:'2002-12-07', count:6, max:45, specialMax:45, special:'bonus', tiers:[[6,null],[5,true],[5,false],[4,null],[3,null]]}]},
  powerball: {name:'Powerball', country:'US', zone:'America/New_York', days:[1,3,6], time:'22:59', provider:'ny-powerball', rules:[{since:'2015-10-07', count:5, max:69, specialMax:26, special:'ball', tiers:usTiers}]},
  mega: {name:'Mega Millions', country:'US', zone:'America/New_York', days:[2,5], time:'23:00', provider:'ny-mega', rules:[{since:'2017-10-31', count:5, max:70, specialMax:25, special:'ball', tiers:usTiers},{since:'2025-04-08', count:5, max:70, specialMax:24, special:'ball', tiers:usTiers}]}
};
export const ruleFor = (game, date = '9999-12-31') => game.rules.findLast(rule => rule.since <= date);
export function validNumbers(numbers, count, max) {
  return Array.isArray(numbers) && numbers.length === count && new Set(numbers).size === count &&
    numbers.every(number => Number.isInteger(number) && number >= 1 && number <= max);
}
export function compare(game, entry, draw) {
  const rule = ruleFor(game, draw.date);
  const cutoff = Date.parse(draw.cutoff);
  const created = Date.parse(entry.createdAt);
  if (!rule || !Number.isFinite(cutoff) || !Number.isFinite(created) || created >= cutoff ||
      entry.game !== draw.game || entry.drawId !== draw.id ||
      !validNumbers(entry.numbers,rule.count,rule.max) || !validNumbers(draw.numbers,rule.count,rule.max) ||
      !validNumbers([draw.special],1,rule.specialMax) ||
      (rule.special === 'ball' && !validNumbers([entry.special],1,rule.specialMax)) ||
      (rule.special === 'bonus' && draw.numbers.includes(draw.special))) return null;
  const matched = entry.numbers.filter(number => draw.numbers.includes(number));
  const special = rule.special === 'bonus' ? entry.numbers.includes(draw.special) : entry.special === draw.special;
  const tier = rule.tiers.findIndex(([count, extra]) => matched.length === count && (extra === null || extra === special)) + 1;
  return {tier, matched, special};
}
export function generate(game, seed) {
  const rule = ruleFor(game);
  let hash = 2166136261;
  for (const symbol of seed.normalize('NFC')) hash = Math.imul(hash ^ symbol.codePointAt(0), 16777619);
  const pool = Array.from({length:rule.max}, (_, index) => index+1);
  function take(max) {
    hash = (Math.imul(hash,1664525)+1013904223) >>> 0;
    return hash % max;
  }
  const numbers = Array.from({length:rule.count}, () => pool.splice(take(pool.length),1)[0]).sort((a,b)=>a-b);
  return {numbers, special:rule.special === 'ball' ? take(rule.specialMax)+1 : null};
}
export function localClock(game, now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:game.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(now).map(({type,value})=>[type,value]));
  return {date:`${parts.year}-${parts.month}-${parts.day}`, time:`${parts.hour}:${parts.minute}`};
}
export function scheduledDraw(game, now = new Date(), previous = false) {
  const local = localClock(game, now);
  const cursor = new Date(local.date+'T00:00:00Z');
  const direction = previous ? -1 : 1;
  if (previous ? local.time < game.time : local.time >= game.time) cursor.setUTCDate(cursor.getUTCDate()+direction);
  while (!game.days.includes(cursor.getUTCDay())) cursor.setUTCDate(cursor.getUTCDate()+direction);
  return {date:cursor.toISOString().slice(0,10), time:game.time, zone:game.zone};
}
