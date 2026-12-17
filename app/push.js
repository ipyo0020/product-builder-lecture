const post=async (data,secret)=>{
  const response=await fetch('/api/push',{method:'POST',headers:{'Content-Type':'application/json',
    ...(secret?{Authorization:'Bearer '+secret}:{})},body:JSON.stringify(data),signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error('push');
  return response.json();
};

export function pushAdmin() {
  const ko=document.documentElement.lang==='ko';
  const labels=ko?['현황','전체 켜기','전체 끄기','내 기기 번호 테스트','내 기기 아침 테스트']:
    ['Stats','Enable all','Disable all','Match test on this device','Morning test on this device'];
  return '<h3>Web Push</h3><div class="chips">'+['stats','on','off','test','morning'].map((action,i)=>
    '<button class="secondary" type="submit" value="admin-'+action+'">'+labels[i]+'</button>').join('')+
    '</div><p data-push-admin role="status"></p>';
}
export async function updatePushAdmin(form,action,secret) {
  const ko=document.documentElement.lang==='ko';
  const s=await post({action},secret);
  form.querySelector('[data-push-admin]').textContent=s.queued===true?
    (ko?'이 기기로 테스트 발송을 예약했어요.':'Test queued for this device.'):
    [s.enabled?'ON':'OFF',...(ko?['활성','오늘 신규(KST)','누적 발송','성공','실패','대기']:
      ['Active','New today (KST)','Total','Accepted','Failed','Queued']).map((label,i)=>
        label+' '+[s.active,s.today,s.accepted+s.failed,s.accepted,s.failed,s.queued][i])].join(' · ');
}

export function pushControls(root,getLanguage,getReceipt) {
  const t=(ko,en)=>getLanguage()==='ko'?ko:en;
  const zone=()=>Intl.DateTimeFormat().resolvedOptions().timeZone;
  const supported=()=>typeof Notification!=='undefined' && typeof PushManager!=='undefined' && !!navigator.serviceWorker;
  const ios=()=>typeof navigator!=='undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) ||
    navigator.platform==='MacIntel' && navigator.maxTouchPoints>1) && !navigator.standalone &&
    !window.matchMedia('(display-mode: standalone)').matches;
  let key,active,registration,busy=false,note='';
  const button=(action,label,disabled=false)=>`<button type="button" class="secondary" data-push="${action}" ${disabled||busy?'disabled':''}>${label}</button>`;
  function content(card) {
    if (ios()) return button('guide',t('iOS 16.4 이상 · 홈 화면에 추가 후 신청하기','iOS 16.4+ · Add to Home Screen first'));
    if (!supported()) return t('이 브라우저는 알림을 지원하지 않아요.','Notifications are unavailable in this browser.');
    const permission=Notification.permission;
    const blocked=permission==='denied';
    const ready=key && registration && !blocked;
    const status=blocked?t('차단됨 · 브라우저 설정에서 변경하세요.','Blocked · Change in browser settings.'):
      permission==='granted'?t('허용됨','Allowed'):t('미결정','Not decided');
    const toggle=(field,label)=>button(field,label+(active?.[field]?' ON':' OFF'),!ready && !active?.[field]);
    const complete=t('알림 신청이 완료되었어요!','You’re signed up for notifications!');
    const auto=t('번호 일치 알림을 켜면 이 브라우저에서 이후 발급받는 번호도 자동 등록돼요.',
      'Match alerts automatically include future numbers issued in this browser.');
    return `<p>${auto}</p>${!card||blocked?'<p>'+t('알림 권한 · ','Permission · ')+status+'</p>':''}
      ${!key?'<p>'+t('현재 새 알림을 신청할 수 없어요.','New subscriptions are currently unavailable.')+'</p>':''}
      <div class="chips">${card?(active?.matches && permission==='granted' ? '<strong>'+complete+'</strong>':
        button('join',t('🔔 무료 알림 받기','🔔 Get free alerts'),!ready)):
        toggle('matches',t('번호 일치 알림','Number matches'))+toggle('morning',t('매일 현지 오전 8시 꿈 해몽 알림','Daily dream reminder at 8 AM local time'))+
        (active?button('test',t('테스트 알림 받기','Send test'),!ready)+button('remove',t('알림 구독 취소','Unsubscribe')):'')}
      </div><p role="status">${note}</p>`;
  }
  function draw() {
    root.querySelectorAll?.('[data-push-box]').forEach(box=>{
      const wrapper=box.closest('[data-push-section]');
      if(wrapper) wrapper.hidden=!key && !active;
      box.innerHTML=content(box.dataset.pushBox==='card');
    });
  }
  async function save(subscription,matches,morning,receipt) {
    await post({action:'save',subscription,locale:getLanguage(),zone:zone(),matches,morning,receipt});
    active={matches,morning,zone:zone(),locale:getLanguage()};
  }
  async function refresh() {
    if (busy || (!supported() && !ios())) return;
    try {
      const response=await fetch('/api/push',{cache:'no-store'});
      if (!response.ok || busy) return;
      const data=await response.json();
      if (busy) return;
      key=data.key;
      active=data.active;
      draw();
      if (!supported() || ios() || (!key && !active)) return;
      registration=await navigator.serviceWorker.ready;
      const sub=await registration.pushManager.getSubscription();
      if (!busy && active) {
        if (!sub || Notification.permission!=='granted') {
          await post({action:'remove'});
          active=null;
        } else if (active.zone!==zone() || active.locale!==getLanguage()) {
          await save(sub,!!active.matches,!!active.morning);
        }
      }
    } catch { /* The rest of the reading stays available. */ }
    draw();
  }
  root.addEventListener?.('click',async event=>{
    const action=event.target.closest('[data-push]')?.dataset.push;
    if (!action || busy) return;
    if (action==='guide') return document.querySelector('[data-install="iphone"]')?.click();
    busy=true;
    note='';
    try {
      if (action==='remove') {
        await post({action});
        active=null;
        await (await registration.pushManager.getSubscription())?.unsubscribe();
        note=t('알림 구독을 취소했어요.','Unsubscribed.');
      } else if (action==='test') {
        await post({action});
        note=t('다음 발송 주기에 테스트 알림을 보내요.','Test queued for the next delivery cycle.');
      } else {
        const matches=action==='join'||(action==='matches'?!active?.matches:!!active?.matches);
        const morning=action==='morning'?!active?.morning:!!active?.morning;
        const receipt=action==='join'?getReceipt():undefined;
        if (Notification.permission==='default' && await Notification.requestPermission()!=='granted') return;
        if (Notification.permission!=='granted') return;
        let sub=await registration.pushManager.getSubscription();
        if (!sub) {
          const applicationServerKey=Uint8Array.from(atob(key.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
          sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
        }
        await save(sub,matches,morning,receipt);
        if (action!=='join') note=t('알림 설정을 저장했어요.','Notification settings saved.');
      }
    } catch {
      note=t('저장하지 못했어요. 연결과 알림 권한을 확인해 주세요.','Check your connection and notification permission and try again.');
    } finally { busy=false; draw(); }
  });
  document.addEventListener?.('visibilitychange',()=>{if (document.visibilityState==='visible') void refresh();});
  return {refresh,card:()=>`<aside class="push-card" data-push-section ${key||active?'':'hidden'}><h3>${t('행운이 찾아오면 알려드릴게요!','We’ll let you know when luck finds you!')}</h3>
    <p>${t('내 행운번호가 공식 추첨 번호와 일치하면 몽몽이가 알려드려요.','Mongmong will notify you when your lucky numbers match an official draw.')}</p>
    <div data-push-box="card">${content(true)}</div></aside>`,
    settings:panel=>panel(t('알림 설정','Notification settings'),'<div data-push-box="settings">'+content(false)+'</div>').replace('<section ', '<section data-push-section '+(key||active?'':'hidden ') )};
}
