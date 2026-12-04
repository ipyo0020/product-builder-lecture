import {syncKorea} from '../server/hall.js';
import {purgeSecurity} from '../server/security.js';

export default {
  scheduled(_event,env,context) {
    context.waitUntil(purgeSecurity(env.HALL_DB));
    if (env.HALL_SYNC_ENABLED!=='false') context.waitUntil(syncKorea(env.HALL_DB));
  }
};
