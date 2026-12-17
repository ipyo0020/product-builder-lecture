// Workers Web Crypto implementation of RFC 8291 (single record) and RFC 8292.
const bytes=s=>new TextEncoder().encode(s);
const join=(...parts)=>new Uint8Array(parts.flatMap(p=>Array.from(new Uint8Array(p))));
export const encode=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
export function decode(s,size) {
  if (typeof s!=='string' || s.length!==Math.ceil(size*4/3)) throw Error('size');
  const b=Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  if (b.length!==size || encode(b)!==s) throw Error('encoding');
  return b;
}
const curve={name:'ECDH',namedCurve:'P-256'};
export function receiver(key) {
  return crypto.subtle.importKey('raw',decode(key,65),curve,false,[]);
}
export function endpoint(value) {
  if (typeof value!=='string' || value.length>2048 ||
      !/^https:\/\/(?:fcm\.googleapis\.com\/(?:fcm|wp)\/send|updates\.push\.services\.mozilla\.com\/wpush\/v[12]|web\.push\.apple\.com|(?:[a-z0-9-]+\.)?notify\.windows\.com\/w)\/[A-Za-z0-9_:=%-]{12,}$/.test(value)) throw Error('endpoint');
  return value;
}
async function hkdf(key,salt,info,length) {
  const secret=await crypto.subtle.importKey('raw',key,'HKDF',false,['deriveBits']);
  return crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},secret,length*8);
}
export async function encrypt(device,payload) {
  const pair=await crypto.subtle.generateKey(curve,true,['deriveBits']);
  const pub=await crypto.subtle.exportKey('raw',pair.publicKey);
  const shared=await crypto.subtle.deriveBits({...curve,public:await receiver(device.p256dh)},pair.privateKey,256);
  const ikm=await hkdf(shared,decode(device.auth,16),join(bytes('WebPush: info\0'),decode(device.p256dh,65),pub),32);
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const cek=await hkdf(ikm,salt,bytes('Content-Encoding: aes128gcm\0'),16);
  const iv=await hkdf(ikm,salt,bytes('Content-Encoding: nonce\0'),12);
  const key=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt']);
  const body=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,join(bytes(JSON.stringify(payload)),[2]));
  return join(salt,[0,0,16,0,65],pub,body);
}
export async function vapid(env) {
  const pub=decode(env.VAPID_PUBLIC_KEY,65);
  decode(env.VAPID_PRIVATE_KEY,32);
  if (pub[0]!==4 || !/^mailto:[^\s@]+@[^\s@]+$/.test(env.VAPID_SUBJECT)) throw Error('config');
  const alg={name:'ECDSA',namedCurve:'P-256'};
  const key=await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:encode(pub.slice(1,33)),
    y:encode(pub.slice(33)),d:env.VAPID_PRIVATE_KEY},alg,false,['sign']);
  const cache=new Map();
  return async (device,payload,ttl)=>{
    const url=endpoint(device.endpoint);
    const aud=new URL(url).origin;
    if (!cache.has(aud)) {
      const token=[{typ:'JWT',alg:'ES256'},{aud,exp:Math.floor(Date.now()/1000)+3600,sub:env.VAPID_SUBJECT}]
        .map(x=>encode(bytes(JSON.stringify(x)))).join('.');
      const sig=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,bytes(token));
      cache.set(aud,'vapid t='+token+'.'+encode(sig)+', k='+env.VAPID_PUBLIC_KEY);
    }
    const response=await fetch(url,{method:'POST',redirect:'manual',signal:AbortSignal.timeout(7000),
      headers:{Authorization:cache.get(aud),'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',
        TTL:String(ttl),Topic:payload.tag},body:await encrypt(device,payload)});
    await response.body?.cancel().catch(()=>{});
    return response.status;
  };
}
