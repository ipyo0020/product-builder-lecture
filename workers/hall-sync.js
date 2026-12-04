import {syncKorea} from '../server/hall.js';
import {purgeSecurity} from '../server/security.js';
import {syncServiceHallDraws} from '../server/stats-hall.js';

export default {
  scheduled(_event,env,context) {
    context.waitUntil(purgeSecurity(env.HALL_DB));
    if (env.HALL_SYNC_ENABLED!=='false') {
      context.waitUntil(syncKorea(env.HALL_DB));
      context.waitUntil(syncServiceHallDraws(env.HALL_DB).catch(error => {
        if (!String(error).includes('no such table: service_hall_')) throw error;
      }));
    }
  }
};
