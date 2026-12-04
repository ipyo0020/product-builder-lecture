import {dreamEnabled} from './dream.js';
import {getSession,securityConfigured,sessionCookie} from '../../server/security.js';

export async function onRequestGet({request,env}) {
  const country=request.cf?.country;
  const headers=new Headers({'Cache-Control':'no-store'});
  if (env.MONGMONG_SESSION_SECRET && !await getSession(request,env)) {
    headers.append('Set-Cookie',await sessionCookie(env));
  }
  return Response.json({country:/^[A-Z]{2}$/.test(country ?? '') ? country : null,
    liveLottery:env.LOTTERY_LIVE==='true',dreamReports:dreamEnabled(env) && securityConfigured(env),
    dreamLucky:env.DREAM_LUCKY_ENABLED==='true',turnstileSiteKey:securityConfigured(env)?env.TURNSTILE_SITE_KEY:null},
    {headers});
}
