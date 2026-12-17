const release='__BUILD_ID__';

// This is a network-only worker. Taking control never navigates a client or
// swaps an app shell underneath an active form. Each window decides when to reload.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  try {
    const keys=await caches.keys();
    await Promise.all(keys.filter(key=>/^mongmong-(?:static|shell|assets)-v[\w.-]+$/.test(key))
      .map(key=>caches.delete(key)));
  } catch { /* CacheStorage is optional in private browsing. */ }
  await self.clients.claim();
  for (const client of await self.clients.matchAll({type:'window'})) {
    client.postMessage({type:'mongmong-release',release});
  }
})()));

self.addEventListener('fetch', event => {
  const {request} = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // Also revalidate old unversioned module URLs when migrating an installed app.
  if (url.pathname.startsWith('/app/') && ['script','style'].includes(request.destination)) {
    event.respondWith(fetch(request,{cache:'no-cache'}));
    return;
  }
  if (request.mode !== 'navigate' || !['/', '/ko/', '/en/'].includes(url.pathname)) return;
  event.respondWith(fetch(request,{cache:'no-store'}).catch(() => {
    const korean = url.pathname === '/ko/';
    return new Response(korean ? '인터넷에 연결한 후 페이지를 새로고침해 주세요.' :
      'Reconnect to the internet and reload this page.', {
      status:503,
      headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}
    });
  }));
});

self.addEventListener('push',event=>{
  const {title,body,tag,game,locale}=event.data.json();
  event.waitUntil(self.registration.showNotification(title,{body,tag,data:{game,locale}}));
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const {game,locale}=event.notification.data??{};
  const path=locale==='ko'?'/ko/':'/en/';
  const target=['lotto645','mega','powerball'].includes(game)?'?pushGame='+game+'#hall':'#home';
  event.waitUntil(self.clients.openWindow(path+target));
});
