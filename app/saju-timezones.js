// Civil birth time is used for the day/hour pillars; solar terms use a UTC
// instant. IANA time zones account for historical offset changes and DST.
export const DEFAULT_ZONE='Asia/Seoul';
const ZONES=[
 ['Asia/Seoul','한국 서울','Korea (Seoul)'],
 ['America/New_York','미국 동부 (뉴욕)','US Eastern (New York)'],
 ['America/Chicago','미국 중부 (시카고)','US Central (Chicago)'],
 ['America/Denver','미국 산악 (덴버)','US Mountain (Denver)'],
 ['America/Phoenix','미국 애리조나 (피닉스)','US Arizona (Phoenix)'],
 ['America/Los_Angeles','미국 서부 (로스앤젤레스)','US Pacific (Los Angeles)'],
 ['America/Anchorage','미국 알래스카','US Alaska (Anchorage)'],
 ['Pacific/Honolulu','미국 하와이','US Hawaii (Honolulu)'],
 ['America/Detroit','미국 디트로이트','US Eastern (Detroit)'],
 ['America/Indiana/Indianapolis','미국 인디애나폴리스','US Indiana (Indianapolis)'],
 ['America/Toronto','캐나다 토론토','Canada (Toronto)'],
 ['America/Vancouver','캐나다 밴쿠버','Canada (Vancouver)'],
 ['Europe/London','영국 런던','UK (London)'],
 ['Europe/Paris','유럽 파리','Europe (Paris)'],
 ['Asia/Tokyo','일본 도쿄','Japan (Tokyo)'],
 ['Asia/Shanghai','중국 상하이','China (Shanghai)'],
 ['Asia/Kolkata','인도 콜카타','India (Kolkata)'],
 ['Asia/Singapore','싱가포르','Singapore'],
 ['Australia/Sydney','호주 시드니','Australia (Sydney)'],
 ['Pacific/Auckland','뉴질랜드 오클랜드','New Zealand (Auckland)'],
 ['UTC','세계 표준시','UTC']
];
const formatters=new Map();
export function validZone(zone){
 if(typeof zone!=='string'||zone.length>80)return false;
 try{new Intl.DateTimeFormat('en',{timeZone:zone});return true;}catch{return false;}
}
export function localParts(date,zone=DEFAULT_ZONE){
 let f=formatters.get(zone);
 if(!f){f=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric',hourCycle:'h23'});formatters.set(zone,f);}
 return Object.fromEntries(f.formatToParts(new Date(date)).filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));
}
const civil=p=>Date.UTC(p.year,p.month-1,p.day,p.hour??0,p.minute??0,p.second??0);
export function wallTime(y,m,d,h,min,zone=DEFAULT_ZONE){
 const target=Date.UTC(y,m-1,d,h,min);
 if(zone===DEFAULT_ZONE)return {time:target-9*3600000,ambiguous:false}; // preserve established KST convention
 if(!validZone(zone))throw Error('출생 지역의 시간대를 확인해 주세요.');
 const offsets=new Set([-36,-12,0,12,36].map(n=>{const t=target+n*3600000;return civil(localParts(t,zone))-t;}));
 const matches=[...offsets].map(o=>target-o).filter(t=>civil(localParts(t,zone))===target).sort((a,b)=>a-b);
 if(!matches.length)throw Error('서머타임 또는 시간대 변경으로 존재하지 않는 출생시각입니다. 시간을 확인해 주세요.');
 return {time:matches[0],latest:matches.at(-1),ambiguous:matches.length>1};
}
export function timezoneOptions(lang='ko',selected=DEFAULT_ZONE){
 const known=new Set(ZONES.map(z=>z[0]));
 const others=typeof Intl.supportedValuesOf==='function'?Intl.supportedValuesOf('timeZone').filter(z=>!known.has(z)):[];
 const all=[...ZONES,...others.map(z=>[z,z.replaceAll('_',' '),z.replaceAll('_',' ')])];
 return all.filter(([id])=>validZone(id)).map(([id,ko,en])=>`<option value="${id}"${id===selected?' selected':''}>${lang==='en'?en:ko}</option>`).join('');
}
export function setLocalZone(select){
 if(!select)return;
 try{const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
 if([...select.options].some(o=>o.value===zone))select.value=zone;}catch{}
}
