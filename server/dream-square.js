import {squareCardMaxEncodedBytes,squareCardMaxWidth,squareCardMaxHeight} from '../app/dream-square-card-limits.js';

export const avatars={fox:'🦊',cat:'🐱',rabbit:'🐰',owl:'🦉',bear:'🐻',deer:'🦌'};
export const idPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const pageSize=10;
const privatePattern=/(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:\d[\s().-]*){6,}|\b(?:my (?:full )?name is|my address|my phone number|(?:ssn|passport) number)\b|주민등록번호|(?:내|제)\s*(?:전화번호|휴대폰\s*번호|실명|집\s*주소)|\b(?:contact me|dm me)\s+(?:on|at)\b)/iu;
const reviewPattern=/(?:<[a-z!/]|https?:\/\/|www\.|\b[\w-]+\.(?:com|net|org|xyz|click|kr)\b|\b(?:kill yourself|fuck|kys|free money|click here|buy followers|promo code|verify your account|send me money|i will kill you|porn|nudes)\b|죽어\s*버려|씨\s*발|광고\s*수익|무료\s*코인|구매\s*문의|성폭력)/iu;
const identityCluePattern=/(?:^|[\s(])@[\p{L}\p{N}_.-]{2,}|(?:카카오톡|카톡|텔레그램|디스코드|인스타(?:그램)?|telegram|discord|instagram|whatsapp)\s*(?:아이디|계정|id|handle|username|:|@)|\b\d{1,5}\s+(?:[\p{L}.-]+\s+){1,4}(?:street|avenue|road|lane|drive|court|boulevard)\b|[가-힣]{2,}(?:대로|로|길)\s*\d{1,5}\s*(?:번지|번길|동|호)|(?:집|학교|직장)\s*(?:주소|이름)\s*[:：]/iu;
const harmPattern=/(?:\b(?:you should die|go die|doxx?(?:ing)?|revenge porn|send nudes)\b|죽어\s*라|죽여\s*버릴|신상(?:을)?\s*(?:털|공개)|불법\s*촬영)/iu;
const repeatedPattern=/(\p{L}|\p{N})\1{9,}|(.{6,28})\2{3,}/iu;

export function needsSquareReview(nickname,body) {
  return [nickname,body].some(value=>reviewPattern.test(value) || identityCluePattern.test(value) ||
    harmPattern.test(value) || repeatedPattern.test(value));
}

export const visible = `status='public' AND (parent IS NULL OR EXISTS(
  SELECT 1 FROM dream_square_posts root WHERE root.id=p.parent AND root.status='public'))`;

export function clean(value,max) {
  if(typeof value!=='string' || value.length>max*2)return null;
  const text=value.normalize('NFKC').trim();
  if(!text || text.length>max || /[\p{Cf}\p{Cs}\u0000-\u0008\u000b-\u001f]/u.test(text) || privatePattern.test(text))return null;
  return text;
}

export async function squareKey(secret,value) {
  const encoder=new TextEncoder();
  const key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
  const bytes=new Uint8Array(await crypto.subtle.sign('HMAC',key,encoder.encode('square:'+value)));
  return Array.from(bytes,value=>value.toString(16).padStart(2,'0')).join('');
}

export function cleanCard(value) {
  if(typeof value!=='string' || value.length>squareCardMaxEncodedBytes || !/^[A-Za-z0-9+/]+={0,2}$/.test(value))return null;
  try {
    const png=atob(value);
    if(png.slice(0,16)!=='\x89PNG\r\n\x1a\n\x00\x00\x00\x0dIHDR')return null;
    const size=offset=>png.charCodeAt(offset)*0x1000000+png.charCodeAt(offset+1)*0x10000+
      png.charCodeAt(offset+2)*0x100+png.charCodeAt(offset+3);
    if(png.length<45 || !size(16) || size(16)>squareCardMaxWidth || !size(20) || size(20)>squareCardMaxHeight)return null;
    const safeChunks=new Set(['IHDR','PLTE','IDAT','IEND','tRNS']);
    let output=png.slice(0,8);
    let hasPixels=false;
    for(let offset=8;offset+12<=png.length;){
      const length=size(offset);
      const end=offset+length+12;
      if(end>png.length)return null;
      const chunk=png.slice(offset+4,offset+8);
      if(chunk==='IHDR' && offset!==8)return null;
      if(chunk==='IDAT')hasPixels=true;
      if(safeChunks.has(chunk))output+=png.slice(offset,end);
      else if(/^[A-Z]/.test(chunk))return null;
      if(chunk==='IEND')return end===png.length && length===0 && hasPixels ? btoa(output) : null;
      offset=end;
    }
    return null;
  }catch{return null;}
}

export const deletedPostSql=`UPDATE dream_square_posts SET status='deleted',body='',nickname='',image_png=NULL,
  author_key=NULL,delete_key=NULL WHERE status<>'deleted'`;

export function pngResponse(value) {
  return new Response(Uint8Array.from(atob(value),char=>char.charCodeAt(0)),{
    headers:{'Content-Type':'image/png','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'}
  });
}
