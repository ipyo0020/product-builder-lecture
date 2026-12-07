import {authorized} from '../security.js';
import {hallRetentionStatus} from '../../../server/hall-retention.js';

const json = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export async function onRequestGet({request,env}) {
  if (!await authorized(request,env)) return json({error:'unauthorized'},403);
  try {
    return json(await hallRetentionStatus(env.HALL_DB));
  } catch {
    return json({error:'unavailable'},503);
  }
}
