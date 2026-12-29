import assert from 'node:assert/strict';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {receiver} from '../server/web-push.js';
import {koreaTarget} from '../server/hall.js';
import {renderSummary} from '../server/hall-card.js';

const {CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:account}=process.env;
assert.ok(token && /^[0-9a-f]{32}$/i.test(account??''),'Production account credentials unavailable');
const config=JSON.parse(await readFile('wrangler.jsonc','utf8'));
const workerConfig=JSON.parse(await readFile('workers/wrangler.hall-sync.example.jsonc','utf8'));
const database=config.env.production.d1_databases.find(b=>b.binding==='HALL_DB');
assert.equal(database?.database_name,'mongmong-production');
const apiBase='https://api.cloudflare.com/client/v4/accounts/'+account+'/';
async function api(path,sql) {
  // All requests are GET except explicitly read-only SELECT statements to D1.
  if(sql!==undefined){
    assert.match(sql,/^SELECT\s/i);
    assert.ok(!sql.includes(';'),'Only one SELECT statement allowed');
  }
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
const [project,worker,schedules,db]=await Promise.all([
  api('pages/projects/'+config.name),
  api('workers/scripts/'+workerConfig.name+'/settings'),
  api('workers/scripts/'+workerConfig.name+'/schedules'),
  api(dbPath+'?fields=uuid,name,version')
]);
const production=project.deployment_configs.production;
const bindings=Object.fromEntries(worker.bindings.map(binding=>[binding.name,binding]));
assert.equal(project.production_branch,'main');
assert.ok(!project.source || project.source.config.production_deployments_enabled===false,'Unexpected native production deployment');
assert.equal(production.d1_databases.HALL_DB.id,database.database_id);
assert.equal(bindings.HALL_DB.id,database.database_id);
assert.equal(db.uuid,database.database_id);
assert.equal(db.name,database.database_name);
assert.equal(db.version,'production');
assert.deepEqual(schedules.schedules.map(s=>s.cron).sort(),workerConfig.triggers.crons.slice().sort());
const cleanup=bindings.HALL_RETENTION_CLEANUP;
assert.ok(!cleanup || (cleanup.type==='plain_text' && cleanup.text==='false'),'Unexpected cleanup configuration');
console.log('PASS: Pages and Worker use '+db.name+' ('+db.uuid+'); Cron '+schedules.schedules.map(s=>s.cron).join(', ')+'.');
console.log('PASS: retention cleanup disabled and native Pages production deployment disabled.');

async function query(sql) {
  const result=await api(dbPath+'/query',sql);
  assert.ok(result?.[0]?.success && Array.isArray(result[0].results),'Invalid D1 response');
  return result[0].results;
}
const history=await query('SELECT name, applied_at FROM d1_migrations ORDER BY id');
const applied=new Set(history.map(row=>row.name));
const migrations=(await readdir('migrations')).filter(name=>name.endsWith('.sql')).sort();
assert.ok(migrations.every(name=>applied.has(name)),'Pending D1 migrations detected');
console.log('PASS: all '+migrations.length+' candidate migrations already applied.');
for(const migration of history)console.log('Applied: '+migration.name+' at '+migration.applied_at);

const expectedTables=new Set(['d1_migrations']);
for(const migration of migrations){
  const sql=await readFile('migrations/'+migration,'utf8');
  for(const match of sql.matchAll(/^CREATE TABLE (?:IF NOT EXISTS )?([a-z_][a-z_0-9]*)\s*\(/gim))expectedTables.add(match[1]);
}
const tables=(await query("SELECT name FROM sqlite_master WHERE type='table' AND name NOT GLOB 'sqlite_*' AND name NOT GLOB '_cf_*' ORDER BY name")).map(row=>row.name);
const actualTables=new Set(tables);
for(const table of expectedTables){
  assert.ok(actualTables.has(table),'Missing D1 table: '+table);
  const rows=await query('SELECT 1 AS readable FROM "'+table+'" LIMIT 1');
  assert.ok(rows.length===0 || rows[0]?.readable===1,'Could not read '+table);
}
console.log('PASS: all '+expectedTables.size+' expected tables are present and readable. Existing tables: '+tables.join(', '));

const captureTime=new Date(Date.now()-60000).toISOString();
const bookmarkPath=dbPath+'/time_travel/bookmark?timestamp='+encodeURIComponent(captureTime);
const bookmark=await api(bookmarkPath);
assert.ok(typeof bookmark?.bookmark==='string' && bookmark.bookmark.length>0,'D1 Time Travel bookmark unavailable');
const confirmed=await api(bookmarkPath);
assert.ok(confirmed?.bookmark===bookmark.bookmark,'D1 Time Travel bookmark could not be confirmed');
if(process.env.D1_BOOKMARK_FILE){
  await writeFile(process.env.D1_BOOKMARK_FILE,JSON.stringify({database:db.name,id:db.uuid,timestamp:captureTime,bookmark:bookmark.bookmark}),{mode:0o600,flag:'wx'});
}
console.log('PASS: production D1 Time Travel bookmark retrieved and confirmed twice for '+captureTime+'.');

const plain=b=>b?.type==='plain_text'?(b.text??b.value):undefined;
// Aggregate-only diagnosis: distinguish missing candidates from unprocessed
// matches. Never read or log private dreams, owner keys or summary text.
const hallFlags=vars=>Object.fromEntries(['HALL_STORY_APPROVAL','HALL_ANONYMOUS_PUBLICATION'].map(key=>[
  key,['text-v1','true','false'].includes(plain(vars[key]))?plain(vars[key]):vars[key]?'other':'absent'
]));
const summaryCoverage=await query(`SELECT e.round,COUNT(*) AS matches,
  COUNT(c.entry_id) AS stored,COUNT(c.published) AS published,
  COUNT(CASE WHEN c.published IS NULL AND c.expires>unixepoch()*1000 THEN 1 END) AS pending_valid_time,
  COUNT(CASE WHEN c.expires<=unixepoch()*1000 THEN 1 END) AS expired,
  COUNT(p.id) AS private_archive_present
  FROM hall_entries e JOIN hall_matches m ON m.entry_id=e.id
  LEFT JOIN hall_story_choices c ON c.entry_id=e.id AND c.game=e.game
  LEFT JOIN hall_private_payloads p ON p.id=e.id
  WHERE e.game='lotto645' AND m.tier>0 GROUP BY e.round ORDER BY e.round DESC LIMIT 8`);
console.log('HALL_SUMMARY_COVERAGE '+JSON.stringify({pages:hallFlags(production.env_vars),worker:hallFlags(bindings),rounds:summaryCoverage}));
// Inspect only the stored anonymous projection for the actual upcoming round.
// The audit never reads original text, user identifiers or reveal credentials.
const now=new Date();
const {round,cutoff}=koreaTarget(now);
assert.ok(Number.isSafeInteger(round) && round>0 && /^\d{4}-\d{2}-\d{2}T11:00:00\.000Z$/.test(cutoff));
const current=await query(`SELECT c.evidence,c.summary_ko,c.summary_en,c.expires,c.published,
  c.entry_id IS NOT NULL AS stored FROM hall_entries e
  LEFT JOIN hall_story_choices c ON c.entry_id=e.id AND c.game=e.game AND c.notice='text-v1'
  WHERE e.game='lotto645' AND e.round=${round} AND e.cutoff='${cutoff}' LIMIT 10001`);
assert.ok(current.length<=10000,'Current round audit exceeded its safety bound');
const stored=current.filter(row=>row.stored===1);
const complete=stored.filter(row=>{
  try {
    const code=JSON.parse(row.evidence);
    const ko=renderSummary(code,'ko'),en=renderSummary(code,'en');
    return ko && en && row.summary_ko===JSON.stringify(ko) && row.summary_en===JSON.stringify(en);
  } catch { return false; }
});
const ready=complete.filter(row=>row.expires>now.getTime());
console.log('HALL_CURRENT_ROUND '+JSON.stringify({round,cutoff,issued:current.length,stored:stored.length,
  exact_bilingual:complete.length,ready:ready.length,pending:ready.filter(row=>row.published==null).length,
  missing:current.length-stored.length}));
// No synthetic production records; zero candidates can mean no eligible readings.
assert.equal(complete.length,stored.length,'Invalid stored bilingual summary projection');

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
