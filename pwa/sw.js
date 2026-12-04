self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  // Serve only homepage navigations here. All assets, API calls and
  // authentication requests go directly through the browser.
  if (request.method !== 'GET' || request.mode !== 'navigate' ||
      url.origin !== self.location.origin || !['/', '/ko/', '/en/'].includes(url.pathname)) return;

  event.respondWith(fetch(request, {cache:'no-cache'}).catch(() => {
    const korean = url.pathname === '/ko/';
    return new Response(korean ? '인터넷에 연결한 후 페이지를 새로고침해 주세요.' :
      'Reconnect to the internet and reload this page.', {
      status:503,
      headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}
    });
  }));
});
