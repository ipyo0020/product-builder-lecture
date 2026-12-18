import {allowed,screenView,measure} from './measurement.js';
import {development,read} from './config.js';
import {recordStatsVisit} from './stats-visitor.js';

export function analytics() {
  if (development || read('analytics') !== 'allow') return;
  void recordStatsVisit();
  const template = document.querySelector('#optional-analytics');
  if (!template || !allowed()) return;
  if (template.dataset.started) {
    screenView();
    return;
  }
  const initial = screenView();
  if (!initial) {
    template.dataset.deferred='true';
    return;
  }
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
