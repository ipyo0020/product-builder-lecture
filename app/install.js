export function setupInstall() {
  const section = document.querySelector('#app-install');
  const dialog = document.querySelector('#app-install-guide');
  const standalone = window.matchMedia('(display-mode: standalone)');
  const inApp = /KAKAOTALK|FBAN|FBAV|FB_IAB|Instagram|NAVER|Line\/|; wv\)|TikTok|BytedanceWebview/i.test(navigator.userAgent);
  let deferredPrompt;
  let installed = false;
  let detectedInstall = false;
  let checkingInstall = false;
  let prompting = false;

  function updateVisibility() {
    section.hidden = installed || detectedInstall || standalone.matches || navigator.standalone === true;
    if (section.hidden && dialog.open) dialog.close();
  }

  async function checkInstalled() {
    if (checkingInstall || installed || inApp || !navigator.getInstalledRelatedApps) return;
    checkingInstall = true;
    try {
      const apps = await navigator.getInstalledRelatedApps();
      detectedInstall = apps.some(app=>app.platform==='webapp');
      updateVisibility();
    } catch {
      // Standalone and appinstalled detection remain available.
    } finally {
      checkingInstall = false;
    }
  }

  window.addEventListener('focus', checkInstalled);
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferredPrompt = event;
    detectedInstall = false;
    updateVisibility();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferredPrompt = undefined;
    updateVisibility();
  });
  standalone.addEventListener('change', updateVisibility);

  function updateInstall(language) {
    const ko = language === 'ko';
    const manifest = document.querySelector('link[rel="manifest"]');
    const href = '/manifest-' + language + '.webmanifest';
    if (manifest.getAttribute('href') !== href) manifest.href = href;
    section.innerHTML = `
      <div><h2 id="app-install-title">${ko ? '몽몽이를 내 휴대폰에' : 'MONGMONG AI on your phone'}</h2>
      <p>${ko ? '매일 아침, 당신의 꿈을 가장 가까운 곳에서 만나보세요.' : 'Keep your dreams close, every morning.'}</p>
      ${inApp ? `<p>${ko ? '설치하려면 앱 메뉴에서 외부 브라우저로 열거나, 주소를 복사해 Chrome 또는 Safari에서 여세요.' :
        'To install, use the app menu to open this page in your browser, or copy the address into Chrome or Safari.'}</p>` : ''}</div>
      <div class="actions">
        <button class="secondary" type="button" data-install="android">${ko ? 'Android 바로가기 설치' : 'Install Android shortcut'}</button>
        <button class="secondary" type="button" data-install="iphone">${ko ? 'iPhone 바로가기 설치' : 'Install iPhone shortcut'}</button>
      </div>`;
    updateVisibility();
    void checkInstalled();
  }

  function showGuide(iphone) {
    const ko = document.documentElement.lang === 'ko';
    const steps = iphone ? [
      ['◉', ko ? 'Safari에서 몽몽이 홈페이지를 여세요.' : 'Open the MONGMONG AI homepage in Safari.'],
      ['⇧', ko ? '공유 버튼을 누르세요.' : 'Tap Share.'],
      ['⊞', ko ? '홈 화면에 추가를 선택하세요.' : 'Choose Add to Home Screen.'],
      ['✓', ko ? '지원되는 버전에서는 웹 앱으로 열기를 켜세요.' : 'Turn on Open as Web App when available.'],
      ['＋', ko ? '추가를 누르세요.' : 'Tap Add.']
    ] : [
      ['◉', ko ? 'Chrome에서 몽몽이 홈페이지를 여세요.' : 'Open the MONGMONG AI homepage in Chrome.'],
      ['⋮', ko ? '브라우저 메뉴를 여세요.' : 'Open the browser menu.'],
      ['⊞', ko ? '앱 설치 또는 홈 화면에 추가를 선택하고 확인하세요.' : 'Select Install app or Add to Home screen, then confirm.']
    ];
    dialog.innerHTML = `
      <div class="dialog-heading"><h2 id="app-install-guide-title">${iphone ? 'iPhone' : 'Android'} ${ko ? '설치 방법' : 'installation'}</h2></div>
      ${inApp ? `<p>${ko ? '현재 앱의 메뉴에서 외부 브라우저로 열기를 선택하세요.' : 'Choose Open in browser from the current app’s menu.'}</p>` : ''}
      <ol>${steps.map(([icon, label]) => `<li><span class="app-install-icon" aria-hidden="true">${icon}</span>${label}</li>`).join('')}</ol>
      <form method="dialog" class="actions"><button class="secondary" type="submit">${ko ? '닫기' : 'Close'}</button></form>`;
    dialog.showModal();
  }

  section.addEventListener('click', async event => {
    const platform = event.target.closest('[data-install]')?.dataset.install;
    if (!platform || prompting || section.hidden) return;
    if (platform === 'android' && deferredPrompt && !inApp) {
      const prompt = deferredPrompt;
      deferredPrompt = undefined;
      prompting = true;
      try {
        const choice = await prompt.prompt();
        const result = choice?.outcome ? choice : await prompt.userChoice;
        if (result?.outcome === 'accepted') void checkInstalled();
        return;
      } catch {
        // The browser may invalidate a deferred prompt. Offer the manual steps.
      } finally {
        prompting = false;
      }
    }
    showGuide(platform === 'iphone');
  });

  if (window.isSecureContext && 'serviceWorker' in navigator) {
    const register=()=>navigator.serviceWorker.register('/sw.js', {updateViaCache:'none'})
      .catch(error => console.warn('Service worker registration failed', error));
    if (document.readyState==='complete') void register();
    else window.addEventListener('load',register,{once:true});
  }

  return updateInstall;
}
