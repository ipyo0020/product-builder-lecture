import {games, scheduledDraw} from '../../app/lottery.js';
import {providers} from '../../server/providers/index.js';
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
  const cacheKey = new Request(new URL(`/api/lottery?game=${id}${before?'&before='+before:''}`,url.origin));
  let saved;
  try { saved = await (await cache?.match(cacheKey))?.json(); } catch {}
  const present = (data, fallback=false) => json({...meta,...data,status:fallback ? 'stale' :
    !before && data.draws[0]?.date < scheduledDraw(game,now,true).date ? 'delayed' : 'ok'});
  if (saved && now.getTime() - Date.parse(saved.updatedAt) < freshFor) return present(saved);
  let rows;
  try { rows = await provider.load({game,id,before,fetcher}); }
  catch { return saved ? present(saved,true) : json({...meta,status:'unavailable'},503); }
  const draws = rows.slice(0,20);
  const data = {draws, updatedAt:now.toISOString(), before:provider.nextPage ? provider.nextPage(draws) : rows.length > 20 ? draws.at(-1).date : null};
  try { await cache?.put(cacheKey,Response.json(data,{headers:{'Cache-Control':'public, max-age=86400'}})); } catch {}
  return present(data);
}
export const onRequestGet = context => lotteryResponse(context);
