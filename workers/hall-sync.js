import {games} from '../app/lottery.js';
import {syncKorea} from '../server/hall.js';
import {purgeSecurity} from '../server/security.js';
import {syncServiceHallDraws} from '../server/stats-hall.js';
import {lotteryState, refreshLottery} from '../server/lottery-sync.js';
import {cleanupHall, comparePrivateIssuances} from '../server/hall-retention.js';

export default {
  scheduled(event,env,context) {
    const now = new Date(event.scheduledTime);
    const maintenance = [10,40].includes(now.getUTCMinutes());
    if (maintenance) context.waitUntil(purgeSecurity(env.HALL_DB));
    context.waitUntil(updateDraws(env,now,maintenance));
    if (maintenance && (env.HALL_RETENTION_CAPTURE==='true' || env.HALL_RETENTION_CLEANUP==='true')) {
      context.waitUntil(comparePrivateIssuances(env.HALL_DB,now)
        .then(()=>env.HALL_RETENTION_CLEANUP==='true' ? cleanupHall(env.HALL_DB,now) : undefined));
    }
  }
};

async function updateDraws(env,now,maintenance) {
  const db = env.HALL_DB;
  const refreshed = await Promise.allSettled(Object.keys(games).map(id=>refreshLottery(db,id,{now})));
  for (const [index,result] of refreshed.entries()) {
    if (result.status==='rejected') console.error('Lottery sync failed',Object.keys(games)[index],result.reason);
  }
  if (env.HALL_SYNC_ENABLED==='false' || (!maintenance && !refreshed.some(result=>result.value?.draws.length && !result.value.error))) return;
  const saved = await lotteryState(db,'lotto645');
  await Promise.all([
    syncKorea(db,now,fetch,saved?.draws ? JSON.parse(saved.draws) : undefined),
    syncServiceHallDraws(db,now).catch(error=>{
      if (!String(error).includes('no such table: service_hall_')) throw error;
    })
  ]);
}
