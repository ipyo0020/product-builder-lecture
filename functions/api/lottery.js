import {games, scheduledDraw} from '../../app/lottery.js';
import {providers} from '../../server/providers/index.js';
import {lotteryState, lotteryTarget} from '../../server/lottery-sync.js';
const freshFor = 300_000;
const json = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function lotteryResponse({request,env}, {fetcher=fetch, cache=globalThis.caches?.default, now=new Date()} = {}) {
  if (env.LOTTERY_LIVE !== 'true') return json({status:'disabled'},404);
  const url = new URL(request.url);
  const id = url.searchParams.get('game');
  const before = url.searchParams.get('before');
  if (!Object.hasOwn(games,id) || (before && !/^\d{4}-\d{2}-\d{2}$/.test(before))) return json({status:'invalid'},400);
  const game = games[id];
  const provider = providers[game.provider];
  const meta = {kind:'official',game:id,source:provider.source,next:scheduledDraw(game,now)};
  if (id==='lotto645' && env.LOTTERY_KR_LIVE !== 'true') return json({...meta,status:'unavailable'},503);
  if (!before) {
    const state = await lotteryState(env.HALL_DB,id).catch(error=>{
      console.error('Lottery storage unavailable',id,error);
      return null;
    });
    if (state?.draws) {
      const rows = JSON.parse(state.draws);
      const draws = rows.slice(0,20);
      const behind = state.latest_date < lotteryTarget(id,now).date;
      return json({...meta,draws,updatedAt:state.updated_at,
        before:provider.nextPage ? provider.nextPage(draws) : rows.length>20 ? draws.at(-1).date : null,
        status:behind ? (state.error==='provider_unavailable' ? 'stale' : 'delayed') : 'ok'});
    }
  }
  const cacheKey = new Request(new URL(`/api/lottery?game=${id}${before?'&before='+before:''}`,url.origin));
  let saved;
  try { saved = await (await cache?.match(cacheKey))?.json(); } catch {}
  const present = (data, fallback=false) => json({...meta,...data,status:fallback ? 'stale' :
    !before && data.draws[0]?.date < lotteryTarget(id,now).date ? 'delayed' : 'ok'});
  if (saved && now.getTime() - Date.parse(saved.updatedAt) < freshFor) return present(saved);
  let rows;
  try { rows = await provider.load({game,id,before,fetcher}); }
  catch (error) {
    console.warn('Lottery API request failed',id,String(error).slice(0,200));
    return saved ? present(saved,true) : json({...meta,status:'unavailable'},503);
  }
  const draws = rows.slice(0,20);
  const data = {draws, updatedAt:now.toISOString(), before:provider.nextPage ? provider.nextPage(draws) : rows.length > 20 ? draws.at(-1).date : null};
  try { await cache?.put(cacheKey,Response.json(data,{headers:{'Cache-Control':'public, max-age=86400'}})); } catch {}
  return present(data);
}
export const onRequestGet = context => lotteryResponse(context);
