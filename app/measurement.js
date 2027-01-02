import {siteOrigin} from './site.js';

const actions = new Set(['dream_start','dream_complete','lucky_number_issued',
  'dream_card_share','pwa_install','push_subscribe','dictionary_use']);
const screens = new Set(['home','records','result','hall','lottery','dream-square','dictionary','info']);
let previous = '';
let fields;

export function allowed() {
  try {
    return location.origin === siteOrigin &&
      !document.documentElement.hasAttribute('data-preview') &&
      !document.documentElement.hasAttribute('data-live-preview') &&
      localStorage.getItem('mongmongi.analytics') === 'allow';
  } catch { return false; }
}

// Use the existing Google tag's command queue. Never configure a second tag.
function command() {
  try { (window.dataLayer ||= []).push(arguments); } catch {}
}

export function measure(name) {
  if (!fields || !allowed() || !actions.has(name)) return;
  command('event',name,{...fields,send_to:'G-H1V2FT25BX'});
}

export function screenView() {
  if (!allowed()) return;
  const [,pathLanguage,section,article] = location.pathname.split('/');
  const language = (pathLanguage || document.documentElement.lang) === 'ko' ? 'ko' : 'en';
  const route = location.hash.slice(1) || 'home';
  const screen = section === 'lab' ? (article ? 'lab/article' : 'lab')
    : section === 'dictionary' ? (article ? 'article' : 'dictionary')
    : route === 'admin' ? null : screens.has(route) ? route : 'home';
  if (!screen) {
    fields = undefined;
    previous = '';
    return;
  }
  const page = siteOrigin+'/'+language+'/'+(screen==='home'?'':screen+'/');
  if (previous === page) return true;
  fields = {page_location:page,page_referrer:previous,page_title:'Mongmong '+screen,
    app_mode:window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone ? 'standalone':'browser'};
  const started = document.querySelector('#optional-analytics')?.dataset.started;
  previous = page;
  command('set', {...fields});
  // The container already sends the initial page_view on document load.
  if (started) command('event','page_view',{...fields,send_to:'G-H1V2FT25BX'});
  if (screen === 'dictionary' || screen === 'article') {
    if (started) measure('dictionary_use');
    else return 'dictionary';
  }
  return true;
}

