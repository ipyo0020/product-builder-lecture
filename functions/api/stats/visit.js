import {siteOrigin} from '../../../app/site.js';
import {readJson} from '../../../server/security.js';
import {recordServiceVisit} from '../../../server/stats-visits.js';

const browserIdPattern=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const botPattern=/bot|crawler|spider|headless|lighthouse|preview|facebookexternalhit|facebot|slack|discord|curl|wget|python-requests/i;
const browserPattern=/\b(?:Chrome|CriOS|Safari|Firefox|FxiOS|Edg|OPR|SamsungBrowser)\//;
const empty=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});

function isLikelyBrowser(request) {
  const agent=request.headers.get('User-Agent')??'';
  const bot=request.cf?.botManagement;
  const purpose=[request.headers.get('Sec-Purpose'),request.headers.get('Purpose')].join(' ');
  const site=request.headers.get('Sec-Fetch-Site');
  const mode=request.headers.get('Sec-Fetch-Mode');
  const destination=request.headers.get('Sec-Fetch-Dest');
  return !bot?.verifiedBot && !(Number.isInteger(bot?.score) && bot.score<30) &&
    browserPattern.test(agent) && !botPattern.test(agent) && !/prefetch|prerender/i.test(purpose) &&
    (!site || site==='same-origin') && (!mode || mode==='cors' || mode==='same-origin') &&
    (!destination || destination==='empty');
}

export async function onRequestPost({request,env}) {
  if (new URL(request.url).origin!==siteOrigin || request.headers.get('Origin')!==siteOrigin) return empty(403);
  if (!isLikelyBrowser(request)) return empty(204);
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')??'')) return empty(415);

  let visit;
  try {
    visit=await readJson(request,192);
  } catch {
    return empty(400);
  }
  if (visit?.consent!==true || typeof visit.browserId!=='string' || !browserIdPattern.test(visit.browserId)) {
    return empty(400);
  }
  if (!env.HALL_DB || !env.MONGMONG_SESSION_SECRET) return empty(503);

  try {
    await recordServiceVisit(env,visit.browserId);
    return empty(204);
  } catch {
    return empty(503);
  }
}
