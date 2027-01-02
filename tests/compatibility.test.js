import test from 'node:test';
import assert from 'node:assert/strict';
import {dayPillar,pillar} from '../app/saju-engine.js';
import {wallTime} from '../app/saju-timezones.js';
import {KINDS,kindLabel,compatibilityReading} from '../app/compatibility-engine.js';
import {recentCompatibility,saveCompatibility,openCompatibility,removeCompatibility,COMPAT_SESSION_KEY} from '../app/compatibility-history.js';

function chart(y,m,d,h){
 const day=dayPillar(y,m,d);
 const pillars=[pillar(y%10,y%12),pillar(m%10,m%12),day,h===null?null:pillar(h%10,h%12)];
 const counts=[0,0,0,0,0];for(const p of pillars)if(p){counts[p.stemElement]++;counts[p.branchElement]++;}
 return {chart:pillars,counts,known:h!==null,nearby:[],alternatives:null};
}
test('six relationship types are symmetric, distinct and bilingual',()=>{
 assert.equal(KINDS.length,6);assert.ok(KINDS.includes('marriage'));
 const a=chart(1990,5,14,5),b=chart(1992,7,23,null),c=chart(1986,7,13,3);
 const unique=new Set();
 for(const kind of KINDS){
  const ko=compatibilityReading(a,b,kind,'ko'),en=compatibilityReading(a,b,kind,'en');
  assert.equal(en.score,ko.score);assert.equal(en.axes.length,5);
  assert.equal(en.score,compatibilityReading(b,a,kind,'en').score);
  assert.equal(en.label,kindLabel(kind,'en'));
  assert.ok(en.axes.every(x=>Number.isInteger(x.score)&&x.score>=0&&x.score<=100&&x.tip.length>20));
  assert.ok(en.story.length>100&&en.conversation.length>80);
  assert.doesNotMatch(en.story,/[가-힣]/);
  unique.add(en.axes.map(x=>x.label).join('|'));
 }
 assert.equal(unique.size,6);
 assert.notDeepEqual(compatibilityReading(a,b,'marriage').axes,compatibilityReading(a,c,'marriage').axes);
});
test('US DST resolves summer and winter offsets, gaps, and repeated hour',()=>{
 const iso=(y,m,d,h,n,z)=>new Date(wallTime(y,m,d,h,n,z).time).toISOString();
 assert.equal(iso(2024,7,1,12,0,'America/New_York'),'2024-07-01T16:00:00.000Z');
 assert.equal(iso(2024,1,1,12,0,'America/New_York'),'2024-01-01T17:00:00.000Z');
 assert.equal(iso(2024,7,1,12,0,'America/Los_Angeles'),'2024-07-01T19:00:00.000Z');
 assert.throws(()=>wallTime(2024,3,10,2,30,'America/New_York'));
 const fold=wallTime(2024,11,3,1,30,'America/New_York');
 assert.equal(fold.ambiguous,true);assert.equal(new Date(fold.time).toISOString(),'2024-11-03T05:30:00.000Z');
});
test('compatibility history caps at ten, sanitizes inputs and restores/deletes locally',()=>{
 const store=()=>{const map=new Map();return {getItem:key=>map.get(key)??null,setItem:(key,v)=>map.set(key,v),removeItem:key=>map.delete(key)};};
 globalThis.localStorage=store();globalThis.sessionStorage=store();
 const input={name:'Alex',year:1990,month:5,day:14,hour:9,minute:0,zone:'America/Los_Angeles',calendar:'solar',leap:false,direction:'',privateExtra:'do not retain'};
 const other={...input,name:'Sam',hour:null,minute:null,zone:'America/New_York'};
 for(let i=1;i<=12;i++)assert.ok(saveCompatibility({createdAt:i,kind:'marriage',people:[input,other]}));
 assert.equal(recentCompatibility().length,10);
 assert.ok(!('privateExtra' in recentCompatibility()[0].people[0]));
 assert.equal(recentCompatibility()[0].people[0].zone,'America/Los_Angeles');
 assert.ok(openCompatibility(12));
 assert.equal(JSON.parse(sessionStorage.getItem(COMPAT_SESSION_KEY)).kind,'marriage');
 assert.ok(removeCompatibility(12));assert.equal(sessionStorage.getItem(COMPAT_SESSION_KEY),null);
 assert.ok(removeCompatibility());assert.equal(recentCompatibility().length,0);
});
