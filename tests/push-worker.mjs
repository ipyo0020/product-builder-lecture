// Standalone local Workers runtime smoke test. No network requests or persistent storage.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {readFileSync} from 'node:fs';

const src=readFileSync('server/web-push.js','utf8');
const script=src+`
const fetch=async(url,init)=>new Response(null,{status:init.headers.Authorization && init.body.length>102?201:400});
export default {async test(){
 const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const priv=await crypto.subtle.exportKey('jwk',pair.privateKey);
 const p256dh=encode(await crypto.subtle.exportKey('raw',pair.publicKey));
 const send=await vapid({VAPID_PUBLIC_KEY:p256dh,VAPID_PRIVATE_KEY:priv.d,VAPID_SUBJECT:'mailto:test@example.test'});
 const status=await send({endpoint:'https://fcm.googleapis.com/fcm/send/abcdefghijkl',p256dh,auth:encode(new Uint8Array(16))},{title:'hello',tag:'test'},60);
 if(status!==201) throw Error('send failed');}}`;
const dir=mkdtempSync(tmpdir()+'/mongmong-worker-');
try {
  writeFileSync(dir+'/push.js',script);
  writeFileSync(dir+'/test.capnp',`using Workerd = import "/workerd/workerd.capnp";
const config :Workerd.Config = (services = [(name = "push",worker = (
  modules = [(name = "push.js", esModule = embed "push.js")], compatibilityDate = "2026-11-29"))]);`);
  execFileSync(process.cwd()+'/node_modules/.bin/workerd',['test','test.capnp'],{cwd:dir,stdio:'inherit'});
} finally {rmSync(dir,{recursive:true,force:true});}
