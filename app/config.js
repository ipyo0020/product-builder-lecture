const livePreview = globalThis.document?.documentElement.hasAttribute?.('data-live-preview') === true;
export const development = !livePreview && (['localhost','127.0.0.1','[::1]','demo.product-builder-lecture-5sa.pages.dev'].includes(location.hostname) ||
  globalThis.document?.documentElement.hasAttribute('data-preview') === true);
export const defaults = Object.freeze({
  languages:true, interpretation:false, followup:false, lucky:false, lottery:false, hall:false,
  adsense:false, rewarded:false, coupang:false, ownAds:false
});
export const flags = {...defaults,...(development ? {interpretation:true,followup:true,lucky:true,lottery:true,hall:true,rewarded:true} : {})};
export const settings = {
  model:'mock', initialLength:700, replyLength:300, maxInput:2000, dailyCost:0, requestLimit:60, suggestions:3,
  prompt:'', adCountries:'', adPages:'home,result,dictionary', adFallback:'retry', questionsPerReward:1, bannerImage:'', bannerLink:'',
  enabledGames:{lotto645:true,powerball:true,mega:true}, enabledLanguages:{ko:true,en:true},
  defaultLanguage:'en', countryGames:{KR:'lotto645',US:'powerball'}, adOutcome:'normal', failReply:false, latest:true
};
export function read(key) {
  try { return localStorage.getItem('mongmongi.'+key); } catch { return null; }
}
export function write(key,value) {
  try { localStorage.setItem('mongmongi.'+key,value); } catch {}
}
export async function context() {
  // A static preview must never switch to live reports through /api/context.
  if (globalThis.document?.documentElement?.hasAttribute?.('data-preview')) {
    return {country:document.documentElement.lang==='en'?'US':'KR'};
  }
  try {
    const response = await fetch('/api/context',{signal:AbortSignal.timeout(2000)});
    return response.ok ? await response.json() : {};
  } catch { return {}; }
}
