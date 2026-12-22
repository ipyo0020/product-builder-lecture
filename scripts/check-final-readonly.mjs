import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {receiver} from '../server/web-push.js';

const {CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:account}=process.env;
assert.ok(token && /^[0-9a-f]{32}$/i.test(account??''),'Production account credentials unavailable');
const config=JSON.parse(await readFile('wrangler.jsonc','utf8'));
const workerConfig=JSON.parse(await readFile('workers/wrangler.hall-sync.example.jsonc','utf8'));
const database=config.env.production.d1_databases.find(b=>b.binding==='HALL_DB');
assert.equal(database?.database_name,'mongmong-production');
const apiBase='https://api.cloudflare.com/client/v4/accounts/'+account+'/';
async function api(path,sql) {
  // All requests are GET except explicitly read-only SELECT statements to D1.
  if(sql!==undefined)assert.match(sql,/^SELECT\s/i);
  const response=await fetch(apiBase+path,{
    headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
    ...(sql?{method:'POST',body:JSON.stringify({sql})}:{}),
    signal:AbortSignal.timeout(20000)
  });
  assert.ok(response.ok,'Cloudflare check failed: '+response.status+' '+path.split('/').at(-1));
  const data=await response.json();
  assert.equal(data.success,true,'Cloudflare check failed');
  return data.result;
}
const dbPath='d1/database/'+database.database_id;
const [project,worker,schedules]=await Promise.all([
  api('pages/projects/'+config.name),
  api('workers/scripts/'+workerConfig.name+'/settings'),
  api('workers/scripts/'+workerConfig.name+'/schedules')
]);
const production=project.deployment_configs.production;
const bindings=Object.fromEntries(worker.bindings.map(binding=>[binding.name,binding]));
assert.equal(project.production_branch,'main');
assert.ok(!project.source || project.source.config.production_deployments_enabled===false,'Unexpected native production deployment');
assert.equal(production.d1_databases.HALL_DB.id,database.database_id);
assert.equal(bindings.HALL_DB.id,database.database_id);
assert.deepEqual(schedules.schedules.map(s=>s.cron).sort(),workerConfig.triggers.crons.slice().sort());
const cleanup=bindings.HALL_RETENTION_CLEANUP;
assert.ok(!cleanup || (cleanup.type==='plain_text' && cleanup.text==='false'),'Unexpected cleanup configuration');
console.log('PASS: existing Pages and Worker D1 bindings, Worker schedule, native production deployment configuration.');

async function query(sql) {
  const result=await api(dbPath+'/query',sql);
  assert.ok(result?.[0]?.success && Array.isArray(result[0].results),'Invalid D1 response');
  return result[0].results;
}
const applied=new Set((await query('SELECT name FROM d1_migrations')).map(row=>row.name));
const migrations=(await readdir('migrations')).filter(name=>name.endsWith('.sql'));
assert.ok(migrations.every(name=>applied.has(name)),'Pending D1 migrations detected');
const tables=['hall_entries','hall_matches','hall_story_choices','service_hall_us_issuances',
  'service_reading_totals','service_visit_daily','dream_square_posts','push_devices','push_jobs','push_links'];
for(const table of tables){
  const [row]=await query('SELECT COUNT(*) AS total FROM '+table);
  assert.ok(Number.isSafeInteger(row?.total) && row.total>=0,'Could not read '+table);
}
console.log('PASS: all '+migrations.length+' migrations already applied; ten existing data tables readable (no row data or counts logged).');
const bookmark=await api(dbPath+'/time_travel/bookmark');
assert.ok(typeof bookmark?.bookmark==='string' && bookmark.bookmark.length>0,'D1 Time Travel bookmark unavailable');
console.log('PASS: production D1 Time Travel recovery bookmark available.');

const plain=b=>b?.type==='plain_text'?(b.text??b.value):undefined;
const workerKey=plain(bindings.VAPID_PUBLIC_KEY);
const pagesKey=plain(production.env_vars.VAPID_PUBLIC_KEY);
assert.ok(workerKey && workerKey===pagesKey,'Public VAPID keys differ');
await receiver(workerKey);
assert.equal(bindings.VAPID_PRIVATE_KEY?.type,'secret_text');
assert.ok(!production.env_vars.VAPID_PRIVATE_KEY,'Unexpected private signing key on Pages');
assert.match(plain(bindings.VAPID_SUBJECT)??'',/^mailto:[^\s@]+@[^\s@]+$/);
const [state]=await query('SELECT enabled FROM push_control WHERE id=1');
assert.ok([0,1].includes(state?.enabled),'Invalid push control mode');
const pushResponse=await fetch('https://mongmongai.com/api/push',{cache:'no-store',signal:AbortSignal.timeout(15000)});
assert.ok(pushResponse.ok,'Current public push endpoint unavailable');
const push=await pushResponse.json();
assert.ok(push.active===null && push.key===(state.enabled?workerKey:null),'Public push mode mismatch');
console.log('PASS: VAPID bindings and public push endpoint match the existing D1 push mode; no notification sent.');

for(const path of ['/','/ko/','/en/','/ko/dictionary/','/en/dictionary/','/ko/privacy/','/robots.txt','/sitemap.xml','/ads.txt','/version.json']){
  const response=await fetch('https://mongmongai.com'+path,{cache:'no-store',signal:AbortSignal.timeout(15000)});
  assert.ok(response.ok,'Current production HTTP check: '+path+' '+response.status);
  const body=await response.text();
  if(path==='/robots.txt')assert.match(body,/Sitemap: https:\/\/mongmongai\.com\/sitemap\.xml/i);
  if(path==='/sitemap.xml')assert.match(body,/<loc>https:\/\/mongmongai\.com\//);
  if(path.endsWith('/') && path!=='/')assert.ok(!/<meta name="robots" content="noindex"/i.test(body),'Unexpected noindex on production '+path);
}
console.log('PASS: current production HTTP health and public crawler files (GET requests only).');
