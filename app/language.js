// The build also inlines this function before the landing page can paint.
export function initialLanguage() {
  const valid = code => code === 'ko' || code === 'en';
  const path = location.pathname.split('/')[1];
  if (valid(path)) return path;
  try {
    const saved = localStorage.getItem('mongmongi.language');
    if (valid(saved)) return saved;
  } catch { /* Storage may be blocked. */ }
  const installed = new URLSearchParams(location.search).get('pwa');
  if (valid(installed)) return installed;
  const primary = navigator.language || navigator.languages?.[0] || '';
  return /^ko(?:[-_]|$)/i.test(primary) ? 'ko' : 'en';
}

export function rememberLanguage(code) {
  try { localStorage.setItem('mongmongi.language', code); } catch {}
}
