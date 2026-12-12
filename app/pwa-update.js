const marker='mm_update';
const valid=value=>typeof value==='string' && /^[a-f0-9]{12}$/.test(value);
const pendingKey='mongmong.pwa.attempt';
const laterKey='mongmong.pwa.later';
function read(key) {
  try { return sessionStorage.getItem(key); } catch { return null; }
}
function remember(key,value) {
  try { sessionStorage.setItem(key,value); } catch { /* URL guard still works. */ }
}
async function fresh(url) {
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),10000);
  try {
    const response=await fetch(url,{cache:'no-store',signal:controller.signal});
    if (!response.ok) throw Error('Release unavailable');
    return await response.text();
  } finally { clearTimeout(timer); }
}

export function watchRelease({busy=()=>false,editing=()=>false}={}) {
  const current=document.querySelector('meta[name="mongmong-release"]')?.content;
  if (!valid(current)) return;
  const entry=new URL(location.href);
  const requested=entry.searchParams.get(marker);
  if (requested===current) {
    entry.searchParams.delete(marker);
    entry.searchParams.delete('mm_retry');
    history.replaceState(history.state,'',entry);
  }
  const ko=()=>document.documentElement.lang==='ko';
  let registration,checking=false,applying=false,pending='',banner,timer;
  let lastCheck=0,editRevision=0;
  document.addEventListener('input',()=>{ editRevision++; },true);
  const interrupted=()=>document.hidden || busy() || document.querySelector(
    'dialog[open],#square-composer:not([hidden]),.square-attachment:not([hidden])'
  ) || [...document.querySelectorAll('textarea,[contenteditable="true"]')].some(field=>
    field.id!=='dream' && (field.value??field.textContent).trim());
  const idle=()=>!interrupted() && !editing() && !document.querySelector(
    'input:focus,textarea:focus,select:focus,[contenteditable]:focus,#dream-form textarea:not(:placeholder-shown)'
  );
  function clear() {
    clearTimeout(timer);
    banner?.remove();
    banner=null;
    pending='';
  }

  async function apply(manual) {
    if (applying || !pending || document.hidden) return;
    const target=pending;
    const status=banner.querySelector('p');
    if (interrupted()) {
      if (manual) status.textContent=ko()?'해몽이나 글 작성을 마친 뒤 다시 눌러주세요.':'Finish your reading or draft before updating.';
      return;
    }
    if (!manual && (!idle() || read(pendingKey)===target || requested===target)) return;
    if (manual && editing() && !confirm(ko()?
      '현재 화면의 저장하지 않은 내용은 사라질 수 있어요. 지금 업데이트할까요?':
      'Unsaved work on this screen may be lost. Update now?')) return;
    const revision=editRevision;
    applying=true;
    const button=banner.querySelector('button');
    button.disabled=true;
    try {
      const url=new URL(location.href);
      url.searchParams.set(marker,target);
      if (requested===target) url.searchParams.set('mm_retry',String(Date.now()));
      // Wait for this edge to serve the matching HTML before leaving the current page.
      const html=await fresh(url);
      if (!html.includes('<meta name="mongmong-release" content="'+target+'">')) throw Error('Release not ready');
      if (revision!==editRevision || pending!==target || interrupted() || (!manual && !idle())) return;
      remember(pendingKey,target);
      url.hash=location.hash;
      clear();
      location.replace(url.href);
    } catch {
      status.textContent=ko()?'최신 화면을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.':'Update unavailable. Please try again shortly.';
    } finally {
      applying=false;
      button.disabled=false;
    }
  }

  function offer(release) {
    if (!valid(release)) return;
    if (release===current) return clear();
    if (pending===release || applying) return;
    clear();
    if (read(laterKey)===release) return;
    pending=release;
    banner=document.createElement('aside');
    banner.id='pwa-update';
    banner.setAttribute('aria-live','polite');
    banner.innerHTML=ko()
      ? '<p>몽몽이가 새로워졌어요!</p><button class="primary">최신 버전 적용</button><button class="text-button">나중에</button>'
      : '<p>Mongmong has an update!</p><button class="primary">Update now</button><button class="text-button">Later</button>';
    const [update,later]=banner.querySelectorAll('button');
    update.onclick=()=>apply(true);
    later.onclick=()=>{
      if (!applying) { remember(laterKey,release); clear(); }
    };
    document.body.append(banner);
    if (idle()) timer=setTimeout(()=>apply(false),10000);
  }

  async function check(force=false) {
    if (document.hidden || checking || applying || navigator.onLine===false) return;
    if (!force && Date.now()-lastCheck<5000) return;
    lastCheck=Date.now();
    checking=true;
    try {
      if (registration && !registration.installing) void registration.update().catch(()=>{});
      const {release}=JSON.parse(await fresh('/version.json?from='+current));
      offer(release);
    } catch { /* An offline resume keeps the current screen intact. */ }
    finally { checking=false; }
  }
  if ('serviceWorker' in navigator) {
    const workers=navigator.serviceWorker;
    workers.addEventListener('message',event=>{
      if (event.source===workers.controller && event.data?.type==='mongmong-release' && event.data.release!==current) void check(true);
    });
    workers.register('/sw.js',{updateViaCache:'none'}).then(reg=>{
      registration=reg;
      reg.addEventListener('updatefound',()=>{
        const worker=reg.installing;
        worker?.addEventListener('statechange',()=>{
          if (worker.state==='activated' && navigator.serviceWorker.controller) void check();
        });
      });
    }).catch(()=>{});
  }
  window.addEventListener('pageshow',event=>{
    if (event.persisted) clear();
    void check(event.persisted);
  });
  window.addEventListener('online',()=>check(true));
  document.addEventListener('visibilitychange',()=>{ if (!document.hidden) void check(true); });
  window.addEventListener('focus',()=>check());
  window.addEventListener('pagehide',()=>clearTimeout(timer));
  setInterval(()=>check(),15*60*1000);
  void check();
}
