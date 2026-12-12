import {choicesEnabled} from '../../server/hall-choices.js';
import {siteOrigin} from '../../app/site.js';
import {dreamEnabled} from './dream.js';
import {freeNumbersConfigured} from '../../server/hall.js';
import {getPickleSession} from '../../server/pickle.js';
import {getSession,securityConfigured,sessionCookie} from '../../server/security.js';

let readinessLogged = false;

export async function onRequestGet({request,env}) {
  const country=request.cf?.country;
  const enabled=dreamEnabled(env);
  const secured=securityConfigured(env);
  const pickle=await getPickleSession(request,env);
  const dreamReports=enabled && secured && freeNumbersConfigured(env);
  if (!dreamReports && !readinessLogged && request.url?.startsWith(siteOrigin+'/')) {
    readinessLogged=true;
    console.warn('Mongmong dream readiness',{
      dreamEnabled:enabled,
      dreamAiFlag:env.DREAM_AI_ENABLED==='true',
      openAiKeyPresent:Boolean(env.OPENAI_API_KEY?.trim()),
      hallDbPresent:Boolean(env.HALL_DB),
      sessionSecretPresent:Boolean(env.MONGMONG_SESSION_SECRET),
      turnstileSiteKeyPresent:Boolean(env.TURNSTILE_SITE_KEY),
      turnstileSecretKeyPresent:Boolean(env.TURNSTILE_SECRET_KEY)
    });
  }
  const headers=new Headers({'Cache-Control':'no-store'});
  if (!pickle && env.MONGMONG_SESSION_SECRET && !await getSession(request,env)) {
    headers.append('Set-Cookie',await sessionCookie(env));
  }
  return Response.json({country:/^[A-Z]{2}$/.test(country ?? '') ? country : null,
    liveLottery:env.LOTTERY_LIVE==='true',dreamReports,
    storyChoices:dreamReports && !pickle && choicesEnabled(env),
    retentionCapture:!pickle && env.HALL_RETENTION_CAPTURE==='true',
    dreamLucky:dreamReports,turnstileSiteKey:secured && !pickle ? env.TURNSTILE_SITE_KEY : null},
    {headers});
}
