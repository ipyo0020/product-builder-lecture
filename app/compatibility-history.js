import {validSajuInput} from './saju-history.js';
import {KINDS} from './compatibility-engine.js';
export const COMPAT_SESSION_KEY='mongmongi.compatibility.session.v1';
const KEY='mongmongi.compatibility.readings.v1';
const cap=10;
const valid=(item)=>Number.isFinite(item?.createdAt)&&item.createdAt>0&&item.createdAt<=8640000000000000&&KINDS.includes(item.kind)&&Array.isArray(item.people)&&item.people.length===2&&item.people.every(validSajuInput);
export function recentCompatibility(){
 try{const items=JSON.parse(localStorage.getItem(KEY)??'[]');return Array.isArray(items)?items.filter(valid).slice(0,cap):[];}catch{return [];}
}
function write(items){try{if(items.length)localStorage.setItem(KEY,JSON.stringify(items));else localStorage.removeItem(KEY);return true;}catch{return false;}}
export function saveCompatibility(record){
 if(!valid(record))return false;
 const people=record.people.map(({name,year,month,day,hour,minute,calendar,leap,zone})=>({name,year,month,day,hour,minute,calendar,leap,zone,direction:''}));
 return write([{createdAt:record.createdAt,kind:record.kind,people},...recentCompatibility().filter(x=>x.createdAt!==record.createdAt)].slice(0,cap));
}
export function openCompatibility(id){
 const record=recentCompatibility().find(x=>x.createdAt===id);if(!record)return false;
 try{sessionStorage.setItem(COMPAT_SESSION_KEY,JSON.stringify({...record,recordId:id,expires:Date.now()+3600000,revealed:true}));return true;}catch{return false;}
}
export function removeCompatibility(id){
 if(!write(id==null?[]:recentCompatibility().filter(x=>x.createdAt!==id)))return false;
 try{const current=JSON.parse(sessionStorage.getItem(COMPAT_SESSION_KEY)??'null');if(id==null||current?.recordId===id||current?.createdAt===id)sessionStorage.removeItem(COMPAT_SESSION_KEY);}catch{}
 return true;
}
