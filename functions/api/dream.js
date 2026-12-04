import {instructions, parseReport, reportSchema} from '../../server/dream/report.js';
import {dreamReceipt,eligibleReward,koreaTarget,ownedReceipt,recordEntry,recordOtherGame,savedReveal} from '../../server/hall.js';
import {allowRate,claimJob,finishJob,getSession,maxOutputTokens,readJson,reserveBudget,securityConfigured,settleBudget,verifyTurnstile} from '../../server/security.js';
import {games, ruleFor} from '../../app/lottery.js';

export function dreamEnabled(env) {
  return env.DREAM_AI_ENABLED==='true' && Boolean(env.OPENAI_API_KEY?.trim());
}
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
export async function dreamResponse({request,env},fetcher=fetch,turnstileFetcher=fetch) {
  if (!dreamEnabled(env) || !securityConfigured(env)) return json({error:'disabled'},503);
  if (request.headers.get('Origin')!==new URL(request.url).origin) return json({error:'origin'},403);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??'')) return json({error:'invalid'},415);
  const session=await getSession(request,env);
  if (!session) return json({error:'session'},403);
  try {
    if (!await allowRate(request,env,session,'dream')) return json({error:'rate_limited'},429);
  } catch { return json({error:'unavailable'},503); }
  let input;
  try { input=await readJson(request,65536); } catch { return json({error:'invalid'},400); }
  const dreamInput=typeof input==='string' ? input : input?.dream_text ?? input?.dream;
  const dream=typeof dreamInput==='string' ? dreamInput.trim() : '';
  const type=input?.request_type ?? 'initial';
  const locale=input?.locale ?? input?.language;
  const moods=input?.moods ?? [];
  const previous=input?.previous_interpretation;
  const requestedGame=input?.game ?? 'lotto645';
  if (!dream || dream.length>2000 || !['initial','lucky_numbers'].includes(type) ||
      (locale!=null && !['ko','en','ja','zh','es','fr','de','pt'].includes(locale)) ||
      !Array.isArray(moods) || moods.length>6 ||
      !moods.every(mood=>typeof mood==='string' && mood.length<=40) ||
      typeof requestedGame!=='string' || !Object.hasOwn(games,requestedGame) ||
      (previous!=null && (typeof previous!=='object' || Array.isArray(previous)))) {
    return json({error:'invalid'},400);
  }

  const lotteryEnabled=env.DREAM_LUCKY_ENABLED==='true';
  if (type==='lucky_numbers' && !lotteryEnabled) {
    return json({error:'disabled',lucky_numbers:{status:'disabled',game:'',main_numbers:[],
      special_numbers:[],generation_summary:'',explanations:[]}},403);
  }
  const started=new Date();
  const target=type==='lucky_numbers' && requestedGame==='lotto645' ? koreaTarget(started) : null;
  let receipt;
  if (type==='lucky_numbers') {
    try {
      receipt=await ownedReceipt(env,input.receipt,session,started);
      const saved=await savedReveal(env,receipt,started);
      if (saved) return json({report:{status:'ok',lucky_numbers:saved.lucky},record:saved.record,reused:true});
      if (!await eligibleReward(env,receipt,dream,started)) return json({error:'reward_required'},403);
    } catch { return json({error:'unavailable'},503); }
  }
  const game=games[requestedGame];
  const rule=ruleFor(game);
  const lotteryRules={game:requestedGame,name:game.name,main_count:rule.count,
    main_min:1,main_max:rule.max,special_count:rule.special==='ball'?1:0,
    special_min:1,special_max:rule.special==='ball'?rule.specialMax:0};

  const db=env.HALL_DB;
  let job;
  let completed=false;
  try {
    const fingerprint=type==='initial' ? [type,locale,dream,[...new Set(moods)].sort()] : [type,receipt.id];
    job=await claimJob(env,session,fingerprint);
    if (!job) return json({error:'duplicate'},409);
    if (!await verifyTurnstile(request,env,input?.turnstile_token,type,turnstileFetcher)) {
      return json({error:'turnstile'},403);
    }

    const body=JSON.stringify({
      model:'gpt-6-luna',
      reasoning:{effort:'medium'},
      store:false,
      max_output_tokens:maxOutputTokens,
      instructions,
      input:JSON.stringify({request_type:type,locale,dream_text:dream,moods,
        previous_interpretation:type==='lucky_numbers' ? previous : undefined,
        lottery_enabled:lotteryEnabled,lottery_rules:lotteryRules,verified_number_candidates:[]}),
      text:{verbosity:'high',format:{type:'json_schema',name:'dream_report',strict:true,schema:reportSchema}}
    });
    const reservation=await reserveBudget(db,body);
    if (!reservation) return json({error:'daily_limit'},429);

    let report;
    try {
      const response=await fetcher('https://api.openai.com/v1/responses',{
        method:'POST',
        headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},
        signal:AbortSignal.timeout(55000),
        body
      });
      if (response.status===429) return json({error:'busy'},429);
      if (!response.ok) return json({error:'upstream'},502);
      const upstream=await response.json();
      await settleBudget(db,reservation,upstream.usage).catch(()=>{});
      report=parseReport(upstream,{type,locale,game:requestedGame,rule});
    } catch (error) {
      if (error.message==='refused') return json({error:'refused'},422);
      if (['TimeoutError','AbortError'].includes(error.name)) return json({error:'timeout'},504);
      return json({error:'upstream'},502);
    }

    if (report.status!=='ok') {
      completed=type==='initial';
      return json({report});
    }
    if (type==='initial') {
      const hall=lotteryEnabled ? await dreamReceipt(env,dream,report,new Date(),session).catch(()=>null) : null;
      completed=true;
      return json({report,hall});
    }
    if (!target) {
      completed=await recordOtherGame(env,receipt,requestedGame,report.lucky_numbers);
      return completed ? json({report}) : json({error:'already_revealed'},409);
    }
    const record=await recordEntry(env,{receipt,target,dream,initial:input.consent_report,
      consent:input.public_consent===true,publicationScope:input.public_scope,report,generatedAt:new Date().toISOString(),now:new Date()});
    completed=Boolean(record);
    return record ? json({report,record}) : json({error:'record_rejected'},409);
  } catch {
    return json({error:'unavailable'},503);
  } finally {
    if (job) await finishJob(db,job,completed).catch(()=>{});
  }
}

export const onRequestPost=context=>dreamResponse(context);
