import {validZone} from './saju-timezones.js';
// Private, device-local reading history. Only the birth input and calculation
// date are retained; the result is reconstructed with the same reference date.
export const SAJU_SESSION_KEY='mongmong-saju-session-v1';
const KEY='mongmongi.saju.readings.v1';
const LIMIT=10;
export function validSajuInput(v){
  return !!v && typeof v.name==='string' && v.name.length<=24 &&
    Number.isInteger(v.year)&&v.year>=1900&&v.year<=9999 &&
    Number.isInteger(v.month)&&v.month>=1&&v.month<=12 &&
    Number.isInteger(v.day)&&v.day>=1&&v.day<=31 &&
    ((v.hour===null&&v.minute===null)||(Number.isInteger(v.hour)&&v.hour>=0&&v.hour<=23&&Number.isInteger(v.minute)&&v.minute>=0&&v.minute<=59)) &&
    ['solar','lunar'].includes(v.calendar)&&typeof v.leap==='boolean'&&['','male','female'].includes(v.direction)&&(v.zone===undefined||validZone(v.zone));
}
export function recentSaju(){
  try{
    const items=JSON.parse(localStorage.getItem(KEY)??'[]');
    return Array.isArray(items)?items.filter(v=>Number.isFinite(v?.createdAt)&&v.createdAt>0&&v.createdAt<=8640000000000000&&validSajuInput(v.input)).slice(0,LIMIT):[];
  }catch{return [];}
}
function write(items){
  try{
    if(items.length)localStorage.setItem(KEY,JSON.stringify(items));
    else localStorage.removeItem(KEY);
    return true;
  }catch{return false;}
}
export function saveSajuRecord(input,createdAt){
  if(!validSajuInput(input)||!Number.isFinite(createdAt)||createdAt<=0)return false;
  const {name,year,month,day,hour,minute,calendar,leap,direction,zone}=input;
  return write([{createdAt,input:{name,year,month,day,hour,minute,calendar,leap,direction,...(zone?{zone}:{})}},...recentSaju().filter(v=>v.createdAt!==createdAt)].slice(0,LIMIT));
}
export function openSajuRecord(id){
  const record=recentSaju().find(item=>item.createdAt===id);
  if(!record)return false;
  try{
    sessionStorage.setItem(SAJU_SESSION_KEY,JSON.stringify({input:record.input,createdAt:record.createdAt,recordId:id,expires:Date.now()+3600000,revealed:true}));
    return true;
  }catch{return false;}
}
export function removeSajuRecord(id){
  const saved=write(id==null?[]:recentSaju().filter(v=>v.createdAt!==id));
  if(!saved)return false;
  try{
    const active=JSON.parse(sessionStorage.getItem(SAJU_SESSION_KEY)??'null');
    if(id==null||active?.recordId===id||active?.createdAt===id)sessionStorage.removeItem(SAJU_SESSION_KEY);
  }catch{}
  return true;
}
