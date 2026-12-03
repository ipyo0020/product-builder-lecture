import {dreamEnabled} from './dream.js';

export function onRequestGet({request, env}) {
  const country = request.cf?.country;
  return Response.json({country:/^[A-Z]{2}$/.test(country ?? '') ? country : null,
    liveLottery:env.LOTTERY_LIVE === 'true', dreamReports:dreamEnabled(env), dreamLucky:env.DREAM_LUCKY_ENABLED === 'true'}, {headers:{'Cache-Control':'no-store'}});
}
