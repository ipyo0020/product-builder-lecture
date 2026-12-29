import {autoLink} from '../../server/push.js';
import {siteOrigin} from '../../app/site.js';
import {choicesEnabled,readStoredSummary} from '../../server/hall-choices.js';
import {cardInstructions,evaluateCard} from '../../server/hall-card.js';
import {cardReportSchema,instructions, parseReport, reportSchema} from '../../server/dream/report.js';
import {freeNumbersConfigured,freeReadingReceipt,koreaTarget,ownedReceipt,recordEntry,recordOtherGame,savedReveal,signHall} from '../../server/hall.js';
import {usHallTarget} from '../../server/stats-hall.js';
import {dreamNumbers} from '../../server/dream/lucky.js';
import {allowRate,claimJob,finishJob,getSession,maxOutputTokens,readJson,reserveBudget,securityConfigured,settleBudget,verifyTurnstile} from '../../server/security.js';
import {allowPickleReading,getPickleSession} from '../../server/pickle.js';
import {games, ruleFor} from '../../app/lottery.js';

export function dreamEnabled(env) {
  return env.DREAM_AI_ENABLED==='true' && Boolean(env.OPENAI_API_KEY?.trim());
}
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const model = 'gpt-6-luna';
const errorCodes = ['invalid_api_key','model_not_found','unsupported_model','permission_denied',
  'invalid_parameter','unsupported_parameter','missing_required_parameter','invalid_json_schema',
  'invalid_value','context_length_exceeded','rate_limit_exceeded','insufficient_quota',
  'billing_hard_limit_reached','server_error','internal_server_error','content_filter'];
const errorTypes = ['invalid_request_error','authentication_error','permission_error',
  'rate_limit_error','insufficient_quota','server_error','api_error'];
const errorParams = ['model','reasoning','reasoning.effort','max_output_tokens','text',
  'text.verbosity','text.format','text.format.schema','input','instructions','store'];
const responseStatuses = ['completed','incomplete','failed','cancelled','in_progress','queued'];
const reportFailures = ['incomplete','refused','invalid_response_output','invalid_missing_output_text',
  'invalid_report_shape','invalid_request_type','invalid_locale','invalid_locked_numbers',
  'invalid_initial_report_limits','invalid_lucky_number_rules','invalid_number_explanations'];
const known = (values,value) => values.includes(value) ? value : null;

function logOpenAiResult({traceId,status,stage,reason,reportFailure,startedAt,startedMs,response,upstream}) {
  const id=response?.headers.get('x-request-id');
  const code=known(errorCodes,upstream?.error?.code);
  console.log(JSON.stringify({
    component:'mongmong_openai',event:'completed',traceId,model,stage,reason,status,startedAt,
    durationMs:Math.round(performance.now()-startedMs),
    upstreamStatus:response?.status??null,
    openAiRequestId:id && /^req_[a-f0-9]{16,64}$/i.test(id) ? id : null,
    modelAccess:response?.ok ? 'accepted' :
      ['model_not_found','unsupported_model'].includes(code) ? 'model_unavailable' : 'unconfirmed',
    upstreamCode:code,
    upstreamType:known(errorTypes,upstream?.error?.type),
    upstreamParam:known(errorParams,upstream?.error?.param),
    responseStatus:known(responseStatuses,upstream?.status),
    incompleteReason:known(['max_output_tokens','content_filter'],upstream?.incomplete_details?.reason),
    reportFailure:reportFailure??null
  }));
}

export async function dreamResponse({request,env,waitUntil},fetcher=fetch,turnstileFetcher=fetch,traceId=crypto.randomUUID()) {
  if (!dreamEnabled(env) || !securityConfigured(env)) return json({error:'disabled'},503);
  if (request.headers.get('Origin')!==new URL(request.url).origin) return json({error:'origin'},403);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??'')) return json({error:'invalid'},415);
  const pickle=await getPickleSession(request,env);
  const session=pickle ?? await getSession(request,env);
  if (!session) return json({error:'session'},403);
  try {
    if (!pickle && !await allowRate(request,env,session,'dream')) return json({error:'rate_limited'},429);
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

  if (type==='lucky_numbers') {
    if (pickle) return json({error:'disabled'},403);
    // Preserve access to previously saved numbers without allowing a new issuance.
    try {
      const now=new Date();
      const receipt=await ownedReceipt(env,input.receipt,session,now);
      const saved=await savedReveal(env,receipt,now);
      return saved ? json({report:{status:'ok',lucky_numbers:saved.lucky},record:saved.record,reused:true}) :
        json({error:'disabled'},403);
    } catch { return json({error:'unavailable'},503); }
  }
  if (!freeNumbersConfigured(env)) return json({error:'disabled'},503);
  const fingerprint=[type,locale,dream,[...new Set(moods)].sort(),requestedGame];
  const game=games[requestedGame];
  const rule=ruleFor(game);
  const lotteryRules={game:requestedGame,name:game.name,main_count:rule.count,
    main_min:1,main_max:rule.max,special_count:rule.special==='ball'?1:0,
    special_min:1,special_max:rule.special==='ball'?rule.specialMax:0};

  const db=env.HALL_DB;
  let job;
  let completed=false;
  let countReading=false;
  try {
    job=await claimJob(env,session,fingerprint);
    if (!job) return json({error:'duplicate'},409);
    if (!pickle && !await verifyTurnstile(request,env,input?.turnstile_token,type,turnstileFetcher)) {
      return json({error:'turnstile'},403);
    }

    // Never use client-supplied consent flags from obsolete forms to publish new readings.
    const notice=input?.story_notice==='text-v1'?'current':input?.story_notice==null?'missing':'unsupported';
    const blocked=pickle?'private_session':!choicesEnabled(env)?'disabled':
      notice==='current'?null:'notice_'+notice;
    const proposal=blocked?null:{};
    // Log only server-generated trace IDs and closed reason codes. Never include the
    // receipt, numbers, model fields, request body, database errors or raw notice.
    const diagnose=(event,reason)=>console.info(JSON.stringify({
      component:'hall_summary',traceId,notice,event,reason
    }));
    const body=JSON.stringify({
      model,
      reasoning:{effort:'medium'},
      store:false,
      max_output_tokens:maxOutputTokens,
      instructions:proposal ? instructions+cardInstructions : instructions,
      input:JSON.stringify({request_type:type,locale,dream_text:dream,moods,
        lottery_enabled:false,lottery_rules:lotteryRules,verified_number_candidates:[]}),
      text:{verbosity:'high',format:{type:'json_schema',name:'dream_report',strict:true,schema:proposal ? cardReportSchema : reportSchema}}
    });
    if (pickle && !await allowPickleReading(db)) return json({error:'daily_limit'},429);
    const reservation=await reserveBudget(db,body);
    if (!reservation) return json({error:'daily_limit'},429);

    let report;
    let response;
    let upstream;
    let stage='fetch';
    const timing={startedAt:new Date().toISOString(),startedMs:performance.now()};
    console.log(JSON.stringify({
      component:'mongmong_openai',event:'started',traceId,model,startedAt:timing.startedAt
    }));
    const fail=(status,reason,error,reportFailure)=>{
      logOpenAiResult({...timing,traceId,status,stage,reason,response,upstream,reportFailure});
      return json({error},status);
    };
    try {
      response=await fetcher('https://api.openai.com/v1/responses',{
        method:'POST',
        headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json',
          'X-Client-Request-Id':traceId},
        signal:AbortSignal.timeout(55000),
        body
      });
      if (!response.ok) {
        stage='upstream_http';
        // Error bodies can echo submitted content. Only log allowlisted metadata.
        upstream=await response.json().catch(()=>null);
        if (response.status===429) return fail(429,'rate_limited','busy');
        return fail(502,'http_error','upstream');
      }
      stage='response_json';
      upstream=await response.json();
      await settleBudget(db,reservation,upstream?.usage).catch(()=>{});
      stage='report_validation';
      report=parseReport(upstream,{type,locale,game:requestedGame,rule,proposal});
    } catch (error) {
      const reportFailure=stage==='report_validation' ?
        known(reportFailures,error?.message) ?? (error instanceof SyntaxError ? 'invalid_report_json' : null) : null;
      if (reportFailure==='refused') return fail(422,'refused','refused',reportFailure);
      if (['TimeoutError','AbortError'].includes(error?.name)) return fail(504,'timeout','timeout');
      const reason=stage==='fetch' ? 'network_error' :
        stage==='response_json' ? 'invalid_response_json' :
        reportFailure==='incomplete' ? 'incomplete_report' :
        reportFailure==='invalid_report_json' ? 'invalid_report_json' : 'invalid_report';
      return fail(502,reason,'upstream',reportFailure);
    }
    logOpenAiResult({...timing,traceId,status:200,stage,reason:'report_validated',response,upstream});

    if (report.status!=='ok') {
      diagnose('excluded','not_a_reading');
      completed=true;
      return json({report});
    }

    const {card:choice,reason}=blocked?{card:null,reason:blocked}:evaluateCard(dream,report,proposal);
    if (!choice) diagnose('excluded',reason);
    const onSummaryWrite=changed=>diagnose(changed?'stored':'not_stored',changed?'inserted':'no_row');
    let issued;
    try {
      issued=await issueNumbers(env,{session,fingerprint,dream,report,choice,onSummaryWrite,game:requestedGame,
        archive:!pickle && env.HALL_RETENTION_CAPTURE==='true'});
    } catch {
      if (choice) diagnose('failed','issuance_transaction');
      console.warn(JSON.stringify({component:'mongmong_lucky',traceId,event:'persistence_failed'}));
      return json({error:'unavailable'},503);
    }
    if (!issued) {
      if (choice) diagnose('failed','issuance_unavailable');
      console.warn(JSON.stringify({component:'mongmong_lucky',traceId,event:'issuance_unavailable'}));
      return json({error:'unavailable'},503);
    }
    if (choice && issued.reused) diagnose('reused','existing_issuance');
    // This is the owner's own response. Only return a preview after reading
    // the exact stored, privacy-validated bilingual card back from D1.
    let hallSummary;
    if (!blocked) {
      try {
        const summary=await readStoredSummary(db,issued.hall.id,requestedGame,report.locale);
        hallSummary=summary ? {status:'saved',summary} : {status:choice?'unavailable':'withheld'};
        if (choice) diagnose(summary?'verified':'not_stored',summary?'readback_verified':'readback_missing');
      } catch {
        hallSummary={status:'unavailable'};
        diagnose('failed','readback_failed');
      }
    }
    if (!pickle && waitUntil && issued.hall?.receipt) {
      try { waitUntil(autoLink(env,request,session,issued.hall.receipt).catch(()=>{})); }
      catch { /* Push scheduling must never invalidate an issued reading. */ }
    }
    completed=true;
    countReading=new URL(request.url).origin===siteOrigin;
    return json({report:{...report,lucky_numbers:issued.lucky},hall:issued.hall,record:issued.record,...(hallSummary?{hallSummary}:{})});
  } catch {
    return json({error:'unavailable'},503);
  } finally {
    if (job) await finishJob(db,job,completed,countReading).catch(()=>{});
  }
}

async function issueNumbers(env,{session,fingerprint,dream,report,choice,onSummaryWrite,game,archive}) {
  const {receipt,hall}=await freeReadingReceipt(env,session,fingerprint,new Date());
  const lucky=dreamNumbers(game,receipt.id,dream,report);

  for (let attempt=0;attempt<2;attempt++) {
    const now=new Date();
    try {
      let record;
      if (game==='lotto645') {
        record=await recordEntry(env,{receipt,target:koreaTarget(now),dream,initial:report,
          report:{lucky_numbers:lucky},generatedAt:now.toISOString(),now,archive,choice,onSummaryWrite,free:true});
      } else {
        const saved=await recordOtherGame(env,receipt,game,lucky,now,
          archive ? {dream,initial:report} : undefined,{choice,onSummaryWrite,free:true});
        if (saved) record={
          management:await signHall(env,{kind:'management',id:receipt.id}),
          round:usHallTarget(game,now).round
        };
      }
      if (record) {
        return {lucky,hall,record};
      }
      // D1 may have committed the issuance before a previous request failed.
      const saved=await savedReveal(env,receipt,now);
      if (saved) return {...saved,hall,reused:true};
    } catch (error) {
      if (attempt===1) throw error;
    }
  }
  return null;
}

export async function onRequestPost(context) {
  const traceId=crypto.randomUUID();
  const response=await dreamResponse(context,fetch,fetch,traceId);
  response.headers.set('X-Mongmong-Dream-Trace',traceId);
  return response;
}
