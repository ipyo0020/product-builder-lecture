import {games} from '../../../app/lottery.js';
import {lotteryState, lotteryTarget, refreshLottery} from '../../../server/lottery-sync.js';
import {authorized} from '../security.js';

const json = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store'}});

export async function onRequestGet({request,env}) {
  if (!await authorized(request,env)) return json({error:'unauthorized'},403);
  const now = new Date();
  const status = await Promise.all(Object.keys(games).map(async game=>{
    const result = await lotteryState(env.HALL_DB,game);
    return {game,target:lotteryTarget(game,now).date,latest:result?.latest_date,
      checkedAt:result?.checked_at,updatedAt:result?.updated_at,error:result?.error};
  }));
  return json({status});
}

export async function onRequestPost({request,env}) {
  if (!await authorized(request,env)) return json({error:'unauthorized'},403);
  if (request.headers.get('Origin')!==new URL(request.url).origin) return json({error:'origin'},403);
  await Promise.all(Object.keys(games).map(id=>refreshLottery(env.HALL_DB,id,{force:true})));
  return onRequestGet({request,env});
}
