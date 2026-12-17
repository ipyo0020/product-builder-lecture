import {runAdminPush} from '../server/admin-push.js';
import {runPush} from '../server/push.js';
import {reconcileChoices} from '../server/hall-choices.js';
import {games} from '../app/lottery.js';
import {syncKorea} from '../server/hall.js';
import {purgeSecurity} from '../server/security.js';
import {syncServiceHallDraws} from '../server/stats-hall.js';
import {lotteryState, refreshLottery} from '../server/lottery-sync.js';
import {cleanupHall, compareUsIssuances} from '../server/hall-retention.js';

export default {
  scheduled(event,env,context) {
    const now = new Date(event.scheduledTime);
    context.waitUntil(runAdminPush(env).catch(()=>console.error("Admin push check failed")));
    const maintenance = [10,40].includes(now.getUTCMinutes());
    if (maintenance) context.waitUntil(purgeSecurity(env.HALL_DB));
    const draws=updateDraws(env,now,maintenance).finally(()=>reconcileChoices(env,now.getTime()));
    context.waitUntil(draws);
    context.waitUntil(draws.catch(()=>{}).then(()=>runPush(env,Date.now())).catch(()=>{}));
    if (maintenance && env.HALL_RETENTION_CLEANUP==='true') {
      context.waitUntil(draws.then(()=>cleanupHall(env.HALL_DB,now)));
    }
  }
};

async function updateDraws(env,now,maintenance) {
  const db = env.HALL_DB;
  const refreshed = await Promise.allSettled(Object.keys(games).map(id=>refreshLottery(db,id,{now})));
  for (const [index,result] of refreshed.entries()) {
    if (result.status==='rejected') console.error('Lottery sync failed',Object.keys(games)[index],result.reason);
  }
  if (env.HALL_SYNC_ENABLED==='false') return;
  if (maintenance || refreshed.some(result=>result.value?.draws.length && !result.value.error)) {
    // A failed fetch leaves the comparison queues available for previously confirmed draws.
    await syncServiceHallDraws(db,now).catch(error=>console.error('Hall draw sync failed',error));
  }
  const saved = await lotteryState(db,'lotto645');
  await Promise.all([
    syncKorea(db,now,fetch,saved?.draws ? JSON.parse(saved.draws) : []),
    compareUsIssuances(db,now)
  ]);
}
