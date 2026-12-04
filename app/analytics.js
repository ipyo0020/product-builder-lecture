import {development,read} from './config.js';

export function analytics() {
  const template = document.querySelector('#optional-analytics');
  if (development || read('analytics') !== 'allow' || !template || template.dataset.started) return;
  template.dataset.started = 'true';
  for (const original of template.content.querySelectorAll('script')) {
    const script = document.createElement('script');
    for (const {name,value} of original.attributes) script.setAttribute(name,value);
    script.textContent = original.textContent;
    document.head.append(script);
  }
  document.dispatchEvent(new Event('mongmong:analytics-ready'));
}
