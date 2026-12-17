// Read-only checks for the initial, disabled push release. Do not log settings.
import {readFileSync} from 'node:fs';
import {receiver} from '../server/web-push.js';
const {CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:account,RUNNER_TEMP:tmp}=process.env;
const db=JSON.parse(readFileSync('wrangler.jsonc')).env.production.d1_databases.find(b=>b.binding==='HALL_DB');
const after=process.argv[2]==='after';
const check=(ok,name)=>{if (!ok) throw Error('Push release check failed: '+name)};
async function api(path,sql){
 const res=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/'+path,{
   headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   ...(sql?{method:'POST',body:JSON.stringify({sql})}:{}),signal:AbortSignal.timeout(20000)});
 check(res.ok,'Cloudflare HTTP '+res.status);
 const data=await res.json();
 check(data.success,'Cloudflare query');
 return data.result;
}
const before=file=>JSON.parse(readFileSync(tmp+'/'+file+'.json')).result;
const pages=p=>p.deployment_configs.production;
const worker=w=>Object.fromEntries(w.bindings.map(b=>[b.name,b]));
const oldP=pages(before('mongmong-pages-project')),oldW=worker(before('worker-settings'));
const p=after?pages(await api('pages/projects/product-builder-lecture')):oldP;
const w=after?worker(await api('workers/scripts/mongmong-hall-sync/settings')):oldW;
check(db.database_name==='mongmong-production' && p.d1_databases?.HALL_DB?.id===db.database_id && w.HALL_DB?.id===db.database_id,'HALL_DB');
check(w.HALL_SYNC_ENABLED?.text!=='false','Hall sync disabled');
const key=p.env_vars.VAPID_PUBLIC_KEY?.value;
check(key && key===w.VAPID_PUBLIC_KEY?.text,'VAPID public key equality');
await receiver(key);
check(!p.env_vars.VAPID_PRIVATE_KEY && w.VAPID_PRIVATE_KEY?.type==='secret_text','Worker-only signing secret');
check(/^mailto:[^\s@]+@[^\s@]+$/.test(w.VAPID_SUBJECT?.text),'VAPID subject');
for (const [previous,current] of [[oldP.env_vars,p.env_vars],[oldW,w]]) {
 for(const [name,v] of Object.entries(previous)){
   const now=current[name];
   check(now && now.type===v.type && now.text===v.text && now.value===v.value,'existing bindings preserved');
 }
}
const [result]=await api('d1/database/'+db.database_id+'/query',
 'SELECT enabled,accepted,failed,(SELECT count(*) FROM push_jobs) AS jobs FROM push_control WHERE id=1');
const state=result.results?.[0];
check(result.success && state && ['enabled','accepted','failed','jobs'].every(k=>state[k]===0),'OFF and empty queue');
console.log('PUSH_RELEASE_OK',after?'after':'before','HALL_DB, sync, bindings, VAPID match, enabled=0 accepted=0 failed=0 jobs=0');
