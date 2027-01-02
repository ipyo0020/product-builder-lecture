import {DEFAULT_ZONE,localParts,wallTime,validZone} from './saju-timezones.js';
// Calendar mathematics is separate from traditional, non-predictive interpretations.
// The actual browser libraries are copied by build.mjs from pinned npm dependencies.
export const STEMS = ['갑','을','병','정','무','기','경','신','임','계'];
export const STEM_HAN = [...'甲乙丙丁戊己庚辛壬癸'];
export const BRANCHES = ['자','축','인','묘','진','사','오','미','신','유','술','해'];
export const BRANCH_HAN = [...'子丑寅卯辰巳午未申酉戌亥'];
export const ELEMENTS = ['목','화','토','금','수'];
const STEM_ELEMENT = [0,0,1,1,2,2,3,3,4,4];
const BRANCH_ELEMENT = [4,2,0,0,2,1,1,2,3,3,2,4];
// Conventional hidden stems, primary qi first.
export const HIDDEN = [[9],[5,9,7],[0,2,4],[1],[4,1,9],[2,4,6],[3,5],[5,3,1],[6,8,4],[7],[4,7,3],[8,0]];
const TERMS = ['소한','입춘','경칩','청명','입하','망종','소서','입추','백로','한로','입동','대설'];
const DAY = 86400000;
const mod=(x,n)=>((x%n)+n)%n;
const kst=(year,month,day,hour=0,minute=0)=>Date.UTC(year,month-1,day,hour-9,minute);
const fmt=(d)=>[d.year,String(d.month).padStart(2,'0'),String(d.day).padStart(2,'0')].join('-');
export function kstParts(date=new Date()) {
  const d=new Date(+date+9*3600000);
  return {year:d.getUTCFullYear(),month:d.getUTCMonth()+1,day:d.getUTCDate(),hour:d.getUTCHours(),minute:d.getUTCMinutes()};
}
export function tenGod(dayStem,stem) {
  const a=STEM_ELEMENT[dayStem], b=STEM_ELEMENT[stem], same=dayStem%2===stem%2;
  return [['비견','겁재'],['식신','상관'],['편재','정재'],['편관','정관'],['편인','정인']][mod(b-a,5)][same?0:1];
}
export function pillar(stem,branch) {
  return {stem,branch,label:STEMS[stem]+BRANCHES[branch],han:STEM_HAN[stem]+BRANCH_HAN[branch],
    stemElement:STEM_ELEMENT[stem],branchElement:BRANCH_ELEMENT[branch],hidden:HIDDEN[branch]};
}
const cyclePillar=n=>pillar(mod(n,10),mod(n,12));
export function dayPillar(y,m,d) {
  // Gregorian Julian day number, 2000-01-01 = 戊午. Midnight convention.
  return cyclePillar(Math.floor(Date.UTC(y,m-1,d)/DAY)+2440588+49);
}
function isDate(y,m,d) {
  if(!Number.isInteger(y)||!Number.isInteger(m)||!Number.isInteger(d)||y<1900||y>2049||m<1||m>12||d<1||d>31)return false;
  const v=kstParts(new Date(kst(y,m,d)));
  return v.year===y&&v.month===m&&v.day===d;
}
export function createSajuEngine({SearchSunLongitude,KoreanLunarCalendar}) {
  const cache=new Map();
  function terms(year) {
    if(cache.has(year))return cache.get(year);
    const entries=TERMS.map((name,i)=>{
      const t=SearchSunLongitude(mod(285+i*30,360),new Date(kst(year,i+1,1)),12);
      if(!t||!Number.isFinite(+t.date))throw Error('절기 계산에 실패했습니다.');
      return {year,month:i+1,name,time:+t.date};
    });
    cache.set(year,entries);
    return entries;
  }
  function solarPillars(time) {
    const {year}=kstParts(time), own=terms(year);
    const current=[terms(year-1)[11],...own].filter(x=>x.time<=time).at(-1);
    const zodiacYear=time<own[1].time?year-1:year;
    const yearP=cyclePillar(zodiacYear-4);
    const monthIndex=mod(current.month-2,12);
    return {year:yearP,month:pillar(mod(yearP.stem%5*2+2+monthIndex,10),mod(2+monthIndex,12)),zodiacYear,term:current};
  }
  function convert(input) {
    const {year,month,day}=input;
    if(!Number.isInteger(year)||year<1900||year>2049||!Number.isInteger(month)||month<1||month>12||!Number.isInteger(day)||day<1||day>31)throw Error('지원하는 생년월일 범위는 1900~2049년입니다.');
    const calendar=new KoreanLunarCalendar();
    if(input.calendar==='lunar'){
      if(!calendar.setLunarDate(year,month,day,Boolean(input.leap)))throw Error('존재하지 않는 음력 날짜 또는 윤달입니다.');
      const l=calendar.getLunarCalendar();
      if(l.year!==year||l.month!==month||l.day!==day||Boolean(l.intercalation)!==Boolean(input.leap))throw Error('존재하지 않는 음력 날짜 또는 윤달입니다.');
    }else if(!isDate(year,month,day)||!calendar.setSolarDate(year,month,day))throw Error('존재하지 않는 양력 날짜입니다.');
    const solar=calendar.getSolarCalendar(), lunar=calendar.getLunarCalendar();
    return {solar,lunar};
  }
  function reading(input,now=new Date()) {
    const {solar,lunar}=convert(input);
    const {year,month,day}=solar;
    const zone=input.zone??DEFAULT_ZONE;
    if(!validZone(zone))throw Error('출생 지역의 시간대를 확인해 주세요.');
    const today=zone===DEFAULT_ZONE?kstParts(now):localParts(now,zone), todayStart=kst(today.year,today.month,today.day);
    if(kst(year,month,day)>todayStart)throw Error('생년월일은 오늘보다 미래일 수 없습니다.');
    const known=input.hour!==null&&input.hour!==undefined;
    if(known&&(!Number.isInteger(input.hour)||input.hour<0||input.hour>23||!Number.isInteger(input.minute)||input.minute<0||input.minute>59))throw Error('태어난 시간을 확인해 주세요.');
    const next=new Date(Date.UTC(year,month-1,day+1));
    const start=wallTime(year,month,day,0,0,zone).time;
    const end=wallTime(next.getUTCFullYear(),next.getUTCMonth()+1,next.getUTCDate(),0,0,zone).time-1;
    const wall=known?wallTime(year,month,day,input.hour,input.minute,zone):{time:wallTime(year,month,day,12,0,zone).time,ambiguous:false};
    const time=wall.time;
    const before=solarPillars(start), after=solarPillars(end);
    const {year:yearP,month:monthP,term}=solarPillars(time);
    const dayP=dayPillar(year,month,day);
    const hourBranch=known?Math.floor((input.hour+1)/2)%12:null;
    const hourP=known?pillar(mod(dayP.stem%5*2+hourBranch,10),hourBranch):null;
    const nearby=[...terms(year-1),...terms(year),...terms(year+1)].filter(x=>Math.abs(x.time-time)<=120000);
    const folded=wall.ambiguous?solarPillars(wall.latest):null;
    const uncertain=(!known&&(before.year.han!==after.year.han||before.month.han!==after.month.han))||Boolean(folded&&(folded.year.han!==yearP.han||folded.month.han!==monthP.han));
    const counts=[0,0,0,0,0];
    const chart=[yearP,monthP,dayP,hourP];
    const alternatives=uncertain?(wall.ambiguous?{before:solarPillars(time),after:folded}:{before,after}):null;
    for(const [i,p] of chart.entries())if(p&&!((uncertain||nearby.length)&&i<2)){counts[p.stemElement]++;counts[p.branchElement]++;}
    const currentYear=today.year;
    const ageYears=today.year-year-(today.month<month||(today.month===month&&today.day<day)?1:0);
    // Fractional age follows the actual birthday-to-birthday interval. The
    // civil March 1 convention for leap-day anniversaries matches ageYears.
    const anniversary=a=>kst(year+a,month,day);
    const ageExact=ageYears+(todayStart-anniversary(ageYears))/(anniversary(ageYears+1)-anniversary(ageYears));
    const currentSolar=solarPillars(+now);
    const months=terms(currentYear).map(t=>({...t,pillar:solarPillars(t.time+60000).month}));
    const annual=cyclePillar(currentYear-4);
    let luck=null;
    if(known&&!uncertain&&!nearby.length&&['male','female'].includes(input.direction)){
      const forward=(yearP.stem%2===0)===(input.direction==='male');
      const all=[...terms(year-1),...terms(year),...terms(year+1)];
      const adjacent=forward?all.find(t=>t.time>time):all.filter(t=>t.time<=time).at(-1);
      const age=Math.abs(adjacent.time-time)/DAY/3;
      luck={forward,age,periods:Array.from({length:9},(_,i)=>({age:age+i*10,pillar:pillar(mod(monthP.stem+(forward?1:-1)*(i+1),10),mod(monthP.branch+(forward?1:-1)*(i+1),12))}))};
    }
    return {zone,ambiguousTime:wall.ambiguous,solar,lunar,today:fmt(today),ageExact,currentSolar,date:fmt(solar),lunarDate:fmt(lunar),known,chart,counts,alternatives,nearby,term,annual,currentYear,months,luck,dayStem:dayP.stem,ageYears};
  }
  return {reading,terms,convert,solarPillars};
}

