import {instructions, parseReport, reportSchema} from '../../server/dream/report.js';
import {games, generate} from '../../app/lottery.js';

export function dreamEnabled(env) {
  return env.DREAM_AI_ENABLED==='true' && Boolean(env.OPENAI_API_KEY?.trim());
}
const json = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const maxBodyBytes=12000;
async function readInput(request) {
  if (!request.body || Number(request.headers.get('content-length'))>maxBodyBytes) throw Error('too large');
  const reader=request.body.getReader();
  const decoder=new TextDecoder('utf-8',{fatal:true});
  let raw='', bytes=0;
  try {
    for (;;) {
      const {done,value}=await reader.read();
      if (done) break;
      bytes+=value.byteLength;
      if (bytes>maxBodyBytes) throw Error('too large');
      raw+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(raw+decoder.decode());
  } catch (error) {
    void reader.cancel().catch(()=>{});
    throw error;
  }
}

export async function dreamResponse({request,env},fetcher=fetch) {
  if (!dreamEnabled(env)) return json({error:'disabled'},503);
  if (request.headers.get('Origin')!==new URL(request.url).origin) return json({error:'origin'},403);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')??'')) return json({error:'invalid'},415);
  let input;
  try { input=await readInput(request); } catch { return json({error:'invalid'},400); }
  const dream=typeof input?.dream==='string' ? input.dream.trim() : '';
  if (!dream || dream.length>2000 || !['ko','en'].includes(input.language) ||
      !Array.isArray(input.moods) || input.moods.length>6 ||
      !input.moods.every(mood=>typeof mood==='string' && mood.length<=40) ||
      (input.game!=null && (typeof input.game!=='string' || !Object.hasOwn(games,input.game)))) return json({error:'invalid'},400);

  let report;
  try {
    const response=await fetcher('https://api.openai.com/v1/responses',{
      method:'POST',
      headers:{Authorization:'Bearer '+env.OPENAI_API_KEY,'Content-Type':'application/json'},
      signal:AbortSignal.timeout(25000),
      body:JSON.stringify({
        model:env.OPENAI_DREAM_MODEL || 'gpt-4o-mini',
        store:false,
        max_output_tokens:2400,
        instructions,
        input:JSON.stringify({dream,language:input.language,moods:input.moods}),
        text:{format:{type:'json_schema',name:'dream_report',strict:true,schema:reportSchema}}
      })
    });
    if (response.status===429) return json({error:'busy'},429);
    if (!response.ok) return json({error:'upstream'},502);
    report=parseReport(await response.json());
  } catch (error) {
    if (error.message==='refused') return json({error:'refused'},422);
    if (error.name==='TimeoutError') return json({error:'timeout'},504);
    return json({error:'upstream'},502);
  }
  const game=env.DREAM_LUCKY_ENABLED==='true' && input.game ? input.game : null;
  const entry=game ? generate(games[game],JSON.stringify([dream,input.moods])) : null;
  return json({report,game,entry});
}

export const onRequestPost=context=>dreamResponse(context);
