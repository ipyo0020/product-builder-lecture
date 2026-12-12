import {appendFileSync,readFileSync} from 'node:fs';
import {setTimeout as delay} from 'node:timers/promises';
import {games} from '../app/lottery.js';
import {usHallComparisons,readHallStats} from '../server/stats-hall.js';

const {CLOUDFLARE_ACCOUNT_ID:account,CLOUDFLARE_API_TOKEN:token,GITHUB_STEP_SUMMARY:summary}=process.env;
if (!/^[\da-f]{32}$/i.test(account??'') || !token) throw Error('Cloudflare audit credentials unavailable');
const config=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url),'utf8'));
const database=config.env.production.d1_databases.find(item=>item.database_name==='mongmong-production');
if (!database?.database_id) throw Error('Production D1 binding unavailable');
const cf='https://api.cloudflare.com/client/v4';
const headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'};
const site='https://mongmongai.com';
const observed=new Date().toISOString();

async function select(...sql) {
  if (sql.some(query=>!/^(SELECT|WITH)\s/i.test(query.trim()) || query.includes(';'))) throw Error('Expected individual read-only statements');
  return Promise.all(sql.map(async sql=>{
    const response=await fetch(`${cf}/accounts/${account}/d1/database/${database.database_id}/query`,{
      method:'POST',headers,body:JSON.stringify({sql}),signal:AbortSignal.timeout(25_000)
    });
    const data=await response.json();
    if (!response.ok || !data.success || !data.result?.[0]?.success) {
      throw Error('D1 read query failed (HTTP '+response.status+', codes '+(data.errors??[]).map(e=>e.code).filter(Number.isInteger).join(',')+')');
    }
    return data.result[0].results;
  }));
}

// Aggregate only. Never emit dream text, readings, entry IDs or management keys.
const [round1254]=await select(`SELECT COUNT(*) AS matches,
  COUNT(a.entry_id) AS enrolled, COUNT(CASE WHEN a.state IN ('pending','published') THEN 1 END) AS eligible_for_review,
  COUNT(p.id) AS archived, COUNT(CASE WHEN json_valid(p.report) THEN json_extract(p.report,'$.summary') END) AS reading_summaries,
  COUNT(s.entry_id) AS legacy_stories, COUNT(s.public_summary) AS legacy_summaries,
  COUNT(CASE WHEN a.state IN ('pending','published') AND p.id IS NOT NULL THEN 1 END) AS enrolled_with_payload
  FROM hall_entries e JOIN hall_matches m ON e.id=m.entry_id
  LEFT JOIN hall_anonymous_publications a ON a.entry_id=e.id
  LEFT JOIN hall_private_payloads p ON p.id=e.id
  LEFT JOIN hall_stories s ON s.entry_id=e.id
  WHERE e.game='lotto645' AND e.round=1254 AND m.tier=5`);
console.log('HALL_1254_CHECK',JSON.stringify(round1254));

const issues=`WITH issues AS (
  SELECT id,game,round,cutoff,revealed_at,algorithm_version='mongmong_free_v1' AS free
  FROM hall_entries WHERE game='lotto645'
  UNION ALL SELECT id,game,round,cutoff,revealed_at,NULL FROM service_hall_us_issuances
)`;

const rounds=`${issues}, checked AS (
  SELECT i.game,i.round,i.cutoff,
    CASE WHEN i.game='lotto645' THEN d.round IS NOT NULL ELSE v.numbers IS NOT NULL END AS has_result,
    CASE WHEN i.game='lotto645' THEN k.entry_id IS NOT NULL ELSE u.entry_id IS NOT NULL END AS done
  FROM issues i
  LEFT JOIN hall_draws d ON i.game='lotto645' AND d.game=i.game AND d.round=i.round AND d.cutoff=i.cutoff
  LEFT JOIN hall_outcomes k ON i.game='lotto645' AND k.entry_id=i.id
  LEFT JOIN service_hall_verified_draws v ON i.game<>'lotto645' AND v.game=i.game AND v.round=i.round AND v.cutoff=i.cutoff
  LEFT JOIN hall_retention_us_draws r ON r.game=v.game AND r.round=v.round AND r.cutoff=v.cutoff
  LEFT JOIN hall_retention_us_outcomes u ON u.entry_id=i.id AND u.draw_confirmed_at=r.confirmed_at
)
SELECT game,round,cutoff,COUNT(*) AS issued,SUM(done) AS compared,
  SUM(done=0) AS pending,SUM(done=0 AND has_result=1) AS queued,
  SUM(done=0 AND has_result=0 AND cutoff <= '${observed}') AS awaiting_results,
  SUM(done=0 AND cutoff > '${observed}') AS future
FROM checked GROUP BY game,round,cutoff ORDER BY game,round`;

const auditDb={prepare:sql=>({all:async()=>({results:(await select(sql))[0]})})};
const [migrations, issuance, byRound, feeds, koreaTiers, usTiers, sync]=await select(
  'SELECT name FROM d1_migrations ORDER BY id',
  `${issues} SELECT game,COUNT(*) AS total,COUNT(CASE WHEN revealed_at > strftime('%Y-%m-%dT%H:%M:%fZ','${observed}','-24 hours') THEN 1 END) AS last_24h,
    MIN(revealed_at) AS first_issued_at,MAX(revealed_at) AS latest_issued_at,SUM(free) AS known_free FROM issues GROUP BY game`,
  rounds,
  'SELECT game,target_date,latest_date,checked_at,updated_at,error FROM lottery_sync ORDER BY game',
  "SELECT 'lotto645' AS game,m.tier,COUNT(*) AS count FROM hall_matches m JOIN hall_entries e ON e.id=m.entry_id WHERE e.game='lotto645' GROUP BY m.tier",
  `SELECT game,tier,COUNT(*) AS count FROM (${usHallComparisons()}) WHERE tier>0 GROUP BY game,tier`,
  'SELECT game,synced_at FROM hall_sync'
);

async function publicJson(path) {
  const response=await fetch(site+path,{signal:AbortSignal.timeout(15_000)});
  const data=await response.json();
  return {status:response.status,data};
}
// Inspect the actual custom-domain edge, not just the build output. Never log HTML or API data.
const expectedRelease=JSON.parse(readFileSync('dist/version.json','utf8')).release;
const paths=['/ko/','/en/','/sw.js','/version.json','/app/install.js?v='+expectedRelease,'/api/context'];
async function probe(path) {
  try {
    const response=await fetch(site+path,{cache:'no-store',signal:AbortSignal.timeout(15000)});
    const body=await response.text();
    const shell=path==='/ko/' || path==='/en/';
    const current=response.ok && (path==='/api/context' || body.includes(expectedRelease)) &&
      (!shell || (body.includes('id="hall-registration"') && !body.includes('name="hall-public-consent"')));
    return {path,status:response.status,cache:response.headers.get('cache-control'),edge:response.headers.get('cf-cache-status'),current};
  } catch { return {path,status:0,current:false}; }
}
// The first requests after Pages switches deployments can reach different edge revisions.
let edge;
for (const pause of [0,5000,10000,20000,30000,45000]) {
  if (pause) await delay(pause);
  edge=await Promise.all(paths.map(probe));
  console.log('PWA_EDGE_CHECK',JSON.stringify({expectedRelease,edge}));
  if (edge.every(result=>result.current)) break;
}
if (!edge.every(result=>result.current)) throw Error('Custom domain did not converge on release '+expectedRelease);
const service=await publicJson('/api/stats');
const expected=await readHallStats(auditDb);
const context=await publicJson('/api/context');
const publicChecks=await Promise.all(Object.keys(games).map(async game=>{
  const feed=await publicJson('/api/lottery?game='+game);
  const hall=await publicJson('/api/hall?game='+game);
  const list=[...koreaTiers,...usTiers].filter(row=>row.game===game);
  const issued=issuance.find(row=>row.game===game)?.total??0;
  const stats=hall.data.stats;
  return {
    game,feed_http:feed.status,feed_status:feed.data.status,api_draw:feed.data.draws?.[0]?.date??null,
    hall_http:hall.status,records_on_first_page:hall.data.records?.length??null,
    general_guides:hall.data.records?.filter(row=>row.generalGuide?.kind==='general').length,
    verified_cards:hall.data.records?.filter(row=>row.summary).length,
    protected_fields_absent:hall.data.records?.every(row=>!['dream','report','management','owner_key','session_id','entry_id','author','nickname'].some(key=>key in row)),
    stories:hall.data.hasPublishedStories??null,public_active:hall.data.active??null,
    hall_matches:stats?.matches??null,db_matches:list.reduce((total,row)=>total+row.count,0),
    database_agrees:hall.status===200 && hall.data.game===game && stats?.generated===issued &&
      stats.matches===list.reduce((total,row)=>total+row.count,0) &&
      games[game].rules.at(-1).tiers.every((_,i)=>(stats['t'+(i+1)]??0)===(list.find(row=>row.tier===i+1)?.count??0)),
    service_stats_agree:service.status===200 && ['issued','compared','matches'].every(key=>
      service.data.hall?.byGame?.[game]?.[key]===expected.byGame[game][key])
  };
}));

const pages=await Promise.all(['/ko/','/en/'].map(async path=>{
  const response=await fetch(site+path,{signal:AbortSignal.timeout(15_000)});
  return {path,http:response.status,ux_present:(await response.text()).includes('navigation-primary')};
}));

async function cronHistory() {
  const after=new Date(Date.parse(observed)-3_600_000).toISOString();
  const query=`query ($account: string!, $after: Time!) { viewer { accounts(filter:{accountTag:$account}) {
    workersInvocationsScheduled(filter:{scriptName:"mongmong-hall-sync",datetime_geq:$after},
      limit:18,orderBy:[datetime_DESC]) { datetime scheduledDatetime cron status } } } }`;
  const response=await fetch(cf+'/graphql',{method:'POST',headers,signal:AbortSignal.timeout(20_000),
    body:JSON.stringify({query,variables:{account,after}})});
  const result=await response.json();
  const events=result.data?.viewer?.accounts?.[0]?.workersInvocationsScheduled;
  return {http:response.status,available:response.ok && Array.isArray(events) && !result.errors?.length,
    events:events??[], errors:(result.errors??[]).map(e=>e.extensions?.code??'query_rejected')};
}

const cron=await cronHistory().catch(()=>({available:false,events:[]}));
let syncAfter=sync;
for (let attempt=0;attempt<7;attempt++) {
  if (syncAfter.some(row=>row.synced_at>=observed)) break;
  await delay(45_000);
  [syncAfter]=await select('SELECT game,synced_at FROM hall_sync');
}
const cronAfter=await cronHistory().catch(()=>cron);
const audit={round1254,observed,issuance,rounds:byRound,migrations:migrations.map(row=>row.name),feeds,
  publicChecks,pages,free_enabled:context.status===200 && context.data.dreamLucky===true && context.data.dreamReports===true,
  cron:cronAfter.available?cronAfter:cron,syncBefore:sync,syncAfter};
const json=JSON.stringify(audit);
console.log('HALL_PRODUCTION_AUDIT '+json);
if (summary) appendFileSync(summary,'\n### Read-only Hall production audit\n\n```json\n'+JSON.stringify(audit,null,2)+'\n```\n');

// Compare only Hall flags, never emit account settings, identifiers or user content.
if (process.env.RUNNER_TEMP) {
  const settings=async path=>{
    const response=await fetch(cf+'/accounts/'+account+'/'+path,{headers,signal:AbortSignal.timeout(15000)});
    const data=await response.json();
    if (!response.ok || !data.success) throw Error('Cannot read Hall configuration');
    return data.result;
  };
  const before=file=>JSON.parse(readFileSync(process.env.RUNNER_TEMP+'/'+file,'utf8')).result;
  const pagesVars=p=>p.deployment_configs.production.env_vars??{};
  const workerVars=w=>Object.fromEntries(w.bindings.map(b=>[b.name,b]));
  const state=vars=>Object.fromEntries(['HALL_STORY_APPROVAL','HALL_ANONYMOUS_PUBLICATION','HALL_SYNC_ENABLED'].map(key=>{
    const v=vars[key],value=v?.value??v?.text;
    return [key,!v?'absent':value==null?'redacted':['true','false','text-v1'].includes(value)?value:'other'];
  }));
  const pagesAfter=await settings('pages/projects/product-builder-lecture');
  const workerAfter=await settings('workers/scripts/mongmong-hall-sync/settings');
  const [counts]=await select(`SELECT COUNT(*) AS stored,COUNT(published) AS published,
    COUNT(CASE WHEN json_valid(summary_ko) AND json_valid(summary_en) THEN
      CASE WHEN length(json_extract(summary_ko,'$.content'))>0 AND length(json_extract(summary_ko,'$.interpretation'))>0
      AND length(json_extract(summary_en,'$.content'))>0 AND length(json_extract(summary_en,'$.interpretation'))>0 THEN 1 END END) AS bilingual
    FROM hall_story_choices WHERE notice='text-v1'`);
  console.log('HALL_NOTICE_AUDIT',JSON.stringify({
    pages:[state(pagesVars(before('mongmong-pages-project.json'))),state(pagesVars(pagesAfter))],
    worker:[state(workerVars(before('worker-settings.json'))),state(workerVars(workerAfter))],
    storyChoices:context.data.storyChoices,counts:counts[0]}));
}
