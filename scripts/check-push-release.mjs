// Verify an OFF release or preserve the current Pages push configuration. Only the explicit provisioning step may add a missing Pages public key.
import {readFileSync,writeFileSync} from 'node:fs';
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
let p=after?pages(await api('pages/projects/product-builder-lecture')):oldP;
const w=after?worker(await api('workers/scripts/mongmong-hall-sync/settings')):oldW;
check(db.database_name==='mongmong-production' && p.d1_databases?.HALL_DB?.id===db.database_id && w.HALL_DB?.id===db.database_id,'HALL_DB');
const message=process.env.GITHUB_EVENT_PATH?JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8')).head_commit?.message:'';
const preserve=message?.includes('[preserve-push]') && !message.includes('[push-off-check]');
if (preserve) check(!message.includes('[add-pages-push-public]'),'no provisioning on preservation releases');
const [result]=await api('d1/database/'+db.database_id+'/query',
 `SELECT enabled,accepted,failed,(SELECT count(*) FROM push_jobs) AS jobs,
   (SELECT count(*) FROM push_jobs WHERE status NOT IN ('accepted','failed')) AS outstanding,
   (SELECT count(*) FROM push_devices) AS subscriptions FROM push_control WHERE id=1`);
const state=result.results?.[0];
check(result.success && state && ['enabled','accepted','failed','jobs','outstanding','subscriptions']
  .every(k=>Number.isSafeInteger(state[k]) && state[k]>=0),'push aggregates');
console.log('PUSH_STATE',after?'after':'before',JSON.stringify(state));
if (!preserve) check(state.enabled===0,'public push OFF');
check(state.outstanding===0,'no outstanding push jobs');
if (preserve) {
  check([0,1].includes(state.enabled),'valid push mode');
  // A Pages release in preservation mode must preserve existing history and subscriptions.
  const snapshot=tmp+'/push-counts-before.json';
  if (!after) writeFileSync(snapshot,JSON.stringify(state),{mode:0o600});
  else {
    const previous=JSON.parse(readFileSync(snapshot,'utf8'));
    check(Object.keys(state).every(k=>previous[k]===state[k]),'unchanged push counts');
  }
} else check(['accepted','failed','jobs'].every(k=>state[k]===0),'empty push history');
const plain=b=>b?.type==='plain_text' ? (b.text??b.value) : undefined;

const workerKey=plain(w.VAPID_PUBLIC_KEY);
async function shape(binding){
 if(!binding)return 'absent';
 if(binding.type!=='plain_text')return 'not plain text';
 const value=plain(binding);
 if(typeof value!=='string')return 'not readable';
 if(value.trim()!==value)return 'extra whitespace';
 try{await receiver(value);return 'valid P-256'}catch{return 'invalid encoding or point'}
}
const signing=w.VAPID_PRIVATE_KEY?.type==='secret_text' && !p.env_vars.VAPID_PRIVATE_KEY;
const contact=/^mailto:[^\s@]+@[^\s@]+$/.test(plain(w.VAPID_SUBJECT));
if (!after && process.argv[3]==='--add-missing-public-key' && !Object.hasOwn(p.env_vars,'VAPID_PUBLIC_KEY')) {
  check(signing && contact && plain(w.HALL_SYNC_ENABLED)!=='false','Worker configuration');
  await receiver(workerKey);
  const path='pages/projects/product-builder-lecture';
  const latest=pages(await api(path));
  check(!Object.hasOwn(latest.env_vars,'VAPID_PUBLIC_KEY') && latest.d1_databases.HALL_DB.id===db.database_id,'Pages configuration changed');
  const res=await fetch('https://api.cloudflare.com/client/v4/accounts/'+account+'/'+path,{
    method:'PATCH',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    body:JSON.stringify({deployment_configs:{production:{env_vars:{
      VAPID_PUBLIC_KEY:{type:'plain_text',value:workerKey}
    }}}}),signal:AbortSignal.timeout(20000)});
  check(res.ok && (await res.json()).success,'add missing Pages public key (HTTP '+res.status+')');
  p=pages(await api(path));
  check(p.d1_databases.HALL_DB.id===db.database_id,'Pages D1 preserved');
  console.log('PUSH_ADDED_PUBLIC_KEY Pages production only');
}
const key=plain(p.env_vars.VAPID_PUBLIC_KEY);
console.log('PUSH_CONFIG',JSON.stringify({pages:await shape(p.env_vars.VAPID_PUBLIC_KEY),
 worker:await shape(w.VAPID_PUBLIC_KEY),equal:!!key && key===workerKey,
 workerOnlySecret:signing,validSubject:contact}));
check(plain(w.HALL_SYNC_ENABLED)!=='false','Hall sync disabled');
check(key && key===workerKey,'VAPID public key equality');
await receiver(key);
if (preserve) {
  const res=await fetch('https://mongmongai.com/api/push',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});
  check(res.ok,'public push endpoint');
  const info=await res.json();
  check(info.active===null && info.key===(state.enabled?key:null),'anonymous push API matches existing mode');
  console.log('PUSH_API matches D1 and no anonymous subscription');
}
check(signing,'Worker-only signing secret');
check(contact,'VAPID subject');
for (const [previous,current] of [[oldP.env_vars,p.env_vars],[oldW,w]]) {
 for(const [name,v] of Object.entries(previous)){
   const now=current[name];
   check(now && now.type===v.type && now.text===v.text && now.value===v.value,'existing bindings preserved');
 }
}
console.log('PUSH_RELEASE_OK',after?'after':'before','HALL_DB, sync, bindings, VAPID match, outstanding=0');

// Opt-in Pages-only redeploy. Inspect binding types only, never log configuration or response bodies.
if (process.env.GITHUB_EVENT_PATH && JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH,'utf8'))
    .head_commit?.message?.includes('[pages-admin-rebind]')) {
  const project=after?await api('pages/projects/product-builder-lecture'):before('mongmong-pages-project');
  const secret=vars=>vars?.SECURITY_ADMIN_SECRET?.type==='secret_text';
  const active=project.canonical_deployment;
  const bound=secret(pages(project).env_vars);
  console.log('ADMIN_BINDING',after?'after':'before','productionSecret='+bound,
    'deploymentSecret='+(active?.env_vars?secret(active.env_vars):'unknown'),
    'currentCommit='+(active?.deployment_trigger?.metadata?.commit_hash===process.env.GITHUB_SHA));
  check(bound,'missing production admin Secret');
  if (after) {
    check(active?.environment==='production' && active.deployment_trigger?.metadata?.commit_hash===process.env.GITHUB_SHA,
      'canonical production deployment');
    if (active.env_vars) check(secret(active.env_vars),'deployed admin Secret');
    const origin='https://mongmongai.com';
    for (const [path,action] of [['security',null],['push','admin-stats'],['admin-push','prepare']]) {
      const res=await fetch(origin+'/api/'+path,{redirect:'error',signal:AbortSignal.timeout(15000),
        ...(action?{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action})}:{})});
      console.log('ADMIN_ANONYMOUS',path,res.status);
      check(res.status===403,'anonymous access '+path);
    }
  }
}
