import {development,read} from './config.js';
import {recordStatsVisit} from './stats-visitor.js';

export function analytics() {
  if (development || read('analytics') !== 'allow') return;
  void recordStatsVisit();
  const template = document.querySelector('#optional-analytics');
  if (!template || template.dataset.started) return;
  template.dataset.started = 'true';
  for (const original of template.content.querySelectorAll('script')) {
    const script = document.createElement('script');
    for (const {name,value} of original.attributes) script.setAttribute(name,value);
    script.textContent = original.textContent;
    document.head.append(script);
  }
  document.dispatchEvent(new Event('mongmong:analytics-ready'));
}
