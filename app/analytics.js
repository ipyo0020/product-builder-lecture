import {allowed,screenView,measure} from './measurement.js';
import {development,read} from './config.js';
import {recordStatsVisit} from './stats-visitor.js';

let analyticsConsentGranted=false;
function googleCommand() {
  (window.dataLayer ||= []).push(arguments);
}

function consentCommand(mode, analyticsStorage) {
  googleCommand('consent',mode,{
    analytics_storage:analyticsStorage,
    ad_storage:'denied',
    ad_user_data:'denied',
    ad_personalization:'denied'
  });
}

export function revokeAnalytics() {
  if (document.querySelector('#optional-analytics')?.dataset.started) {
    consentCommand('update','denied');
    analyticsConsentGranted=false;
  }
}

export function analytics() {
  if (development || read('analytics') !== 'allow') return;
  void recordStatsVisit();
  const template = document.querySelector('#optional-analytics');
  if (!template || !allowed()) return;
  if (template.dataset.started) {
    if (!analyticsConsentGranted) {
      consentCommand('update','granted');
      analyticsConsentGranted=true;
    }
    screenView();
    return;
  }
  const initial = screenView();
  if (!initial) {
    template.dataset.deferred='true';
    return;
  }
  // The site has separate analytics consent and does not use analytics for ad targeting.
  consentCommand('default','denied');
  consentCommand('update','granted');
  analyticsConsentGranted=true;
  googleCommand('set',{
    allow_google_signals:false,allow_ad_personalization_signals:false,ads_data_redaction:true
  });
  template.dataset.started = 'true';
  for (const original of template.content.querySelectorAll('script')) {
    const script = document.createElement('script');
    for (const {name,value} of original.attributes) script.setAttribute(name,value);
    script.textContent = original.textContent;
    document.head.append(script);
  }
  if (initial==='dictionary') measure('dictionary_use');
  document.dispatchEvent(new Event('mongmong:analytics-ready'));
}

export function trackNavigation() {
  const template = document.querySelector('#optional-analytics');
  if (template?.dataset.started) screenView();
  else if (template?.dataset.deferred && location.hash !== '#admin') analytics();
}
