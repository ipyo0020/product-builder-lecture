import {measure} from './measurement.js';
const post=async (data,secret)=>{
  const response=await fetch('/api/push',{method:'POST',headers:{'Content-Type':'application/json',
    ...(secret?{Authorization:'Bearer '+secret}:{})},body:JSON.stringify(data),signal:AbortSignal.timeout(10000)});
  if (!response.ok) throw Error('push');
  return response.json();
};

const probes=new WeakMap();
export function pushAdmin() {
  const ko=document.documentElement.lang==='ko';
  const labels=ko?['현황','전체 켜기','전체 끄기']:['Stats','Enable all','Disable all'];
  const buttons=(names,text)=>'<div class="chips">'+names.map((action,i)=>
    '<button class="secondary" type="submit" value="admin-'+action+'">'+text[i]+'</button>').join('')+'</div>';
  return '<h3>Web Push</h3>'+buttons(['stats','on','off'],labels)+'<p data-push-admin role="status"></p>'+
    '<h3>'+(ko?'관리자 전용 테스트 · 전체 OFF':'Administrator test · global OFF')+'</h3>'+
    '<p>'+(ko?'이 브라우저 한 대에만 한 번 보냅니다. 등록 후 15분 안에 요청하고 화면을 유지하세요.':
      'One message to this browser only. Send within 15 minutes and keep this page open.')+'</p>'+
    buttons(['probe-prepare','probe-register'],ko?['1. 관리자 인증','2. 이 기기 등록']:['1. Authenticate','2. Register this device'])+
    '<label>'+(ko?'제목':'Title')+'<input name="probeTitle" maxlength="60" autocomplete="off"></label>'+
    '<label>'+(ko?'내용':'Message')+'<input name="probeBody" maxlength="240" autocomplete="off"></label>'+
    buttons(['probe-send','probe-status','probe-cancel'],ko?['3. 이 기기에 발송','발송 상태','테스트 등록 취소']:['3. Send to this device','Status','Cancel test'])+
    '<p data-probe-status role="status"></p>';
}

async function probe(form,action,secret,ko) {
  const out=form.querySelector('[data-probe-status]');
  const session=probes.get(form)??{};
  if (session.busy) return;
  probes.set(form,session);
  session.busy=true;
  const say=(a,b)=>{out.textContent=ko?a:b;};
  async function call(data) {
    const r=await fetch('/api/admin-push',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+secret},
      body:JSON.stringify({action,...data}),redirect:'error',signal:AbortSignal.timeout(12000)});
    if (!r.ok) throw Error(String(r.status));
    return r.json();
  }
  try {
    if (action==='prepare') {
      session.key=(await call({})).key;
      return say('인증 완료. 이 기기 등록을 누르세요.','Authenticated. Register this device.');
    }
    if (action==='register') {
      if (!session.key) return say('먼저 관리자 인증을 하세요.','Authenticate first.');
      if (!window.PushManager || !window.Notification || !navigator.serviceWorker)
        return say('푸시 지원 브라우저 또는 홈 화면 앱에서 열어 주세요.','Use a supported browser or installed app.');
      if (Notification.permission!=='granted' && await Notification.requestPermission()!=='granted')
        return say('알림 권한이 필요합니다.','Notification permission required.');
      const manager=(await navigator.serviceWorker.ready).pushManager;
      const key=Uint8Array.from(atob(session.key.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
      const sub=await manager.getSubscription()??await manager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      const current=new Uint8Array(sub.options.applicationServerKey);
      if (current.length!==key.length || !key.every((v,i)=>v===current[i]))
        return say('기존 구독 키가 다릅니다. 별도 브라우저를 사용하세요.','Different subscription key. Use another browser.');
      session.token=(await call({subscription:sub})).token;
      session.endpoint=sub.endpoint;
      return say('이 기기를 등록했습니다. 제목과 내용을 입력하세요.','Registered. Enter a title and message.');
    }
    if (!session.token) return say('이 화면에서 기기를 등록하세요.','Register here first.');
    const data={token:session.token};
    if (action==='send') {
      data.title=form.elements.probeTitle.value.trim();
      data.body=form.elements.probeBody.value.trim();
      if (!data.title || !data.body) return say('제목과 내용을 모두 입력하세요.','Enter both fields.');
      const sub=await (await navigator.serviceWorker.ready).pushManager.getSubscription();
      if (sub?.endpoint!==session.endpoint) return say('구독이 변경되었습니다. 테스트를 취소하세요.','Subscription changed. Cancel this test.');
    }
    const {state}=await call(data);
    const messages={ready:['등록 완료','Registered'],queued:['발송 대기 중입니다. 약 5분 후 상태를 확인하세요.','Queued. Check in about 5 minutes.'],
      sending:['전송 중','Sending'],accepted:['푸시 서비스 접수 완료. 실제 수신은 기기에서 확인하세요.','Accepted. Check your device for delivery.'],
      failed:['전송 실패','Delivery failed'],cancelled:['테스트 등록 취소 완료','Test cancelled']};
    say(...messages[state]);
    if (state==='cancelled') probes.delete(form);
  } catch (e) {
    if (e.message==='409') say('전체 OFF 상태, 일반 구독 여부, 기존 테스트 또는 만료를 확인하세요.','Check global OFF, existing subscriptions or expiry.');
    else say('관리자 인증, 알림 권한 및 연결을 확인하세요.','Check credentials, permissions and connection.');
  } finally { session.busy=false; }
}
export async function updatePushAdmin(form,action,secret) {
  const ko=document.documentElement.lang==='ko';
  if (action.startsWith('admin-probe-')) return probe(form,action.slice(12),secret,ko);
  const s=await post({action},secret);
  form.querySelector('[data-push-admin]').textContent=    [s.enabled?'ON':'OFF',...(ko?['활성','오늘 신규(KST)','누적 발송','성공','실패','대기']:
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
    const message=busy?t('알림 신청 중…','Enabling notifications…'):blocked?'':note;
    return `<p>${auto}</p>${!card||blocked?'<p>'+t('알림 권한 · ','Permission · ')+status+'</p>':''}
      ${!key?'<p>'+t('현재 새 알림을 신청할 수 없어요.','New subscriptions are currently unavailable.')+'</p>':''}
      <div class="chips">${card?(active?.matches && permission==='granted' ? '<strong>'+complete+'</strong>':
        button('join',t('🔔 무료 알림 받기','🔔 Get free alerts'),!ready)):
        toggle('matches',t('번호 일치 알림','Number matches'))+toggle('morning',t('매일 현지 오전 8시 꿈 해몽 알림','Daily dream reminder at 8 AM local time'))+
        (active?button('test',t('테스트 알림 받기','Send test'),!ready)+button('remove',t('알림 구독 취소','Unsubscribe')):'')}
      </div><p role="status">${message}</p>`;
  }
  function draw() {
    root.querySelectorAll?.('[data-push-box]').forEach(box=>{
      const wrapper=box.closest('[data-push-section]');
      if(wrapper) wrapper.hidden=false;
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
    if (!action || busy || (action==='join' && active?.matches)) return;
    if (action==='guide') return document.querySelector('[data-install="iphone"]')?.click();
    busy=true;
    note='';
    draw();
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
        if (Notification.permission==='default' && await Notification.requestPermission()!=='granted') {
          note=t('알림 권한을 허용해 주세요.','Allow notifications to continue.');
          return;
        }
        if (Notification.permission!=='granted') return;
        let sub=await registration.pushManager.getSubscription();
        if (!sub) {
          const applicationServerKey=Uint8Array.from(atob(key.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
          sub=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey});
        }
        await save(sub,matches,morning,receipt);
        if (action==='join') measure('push_subscribe');
        if (action!=='join') note=matches||morning?t('알림이 활성화되었어요.','Notifications enabled.'):t('알림 설정을 저장했어요.','Notification settings saved.');
      }
    } catch {
      note=t('저장하지 못했어요. 연결과 알림 권한을 확인해 주세요.','Check your connection and notification permission and try again.');
    } finally { busy=false; draw(); }
  });
  document.addEventListener?.('visibilitychange',()=>{if (document.visibilityState==='visible') void refresh();});
  return {refresh,card:()=>`<aside class="push-card" data-push-section><h3>${t('행운이 찾아오면 알려드릴게요!','We’ll let you know when luck finds you!')}</h3>
    <p>${t('내 행운번호가 공식 추첨 번호와 일치하면 몽몽이가 알려드려요.','Mongmong will notify you when your lucky numbers match an official draw.')}</p>
    <div data-push-box="card">${content(true)}</div></aside>`,
    settings:panel=>panel(t('알림 설정','Notification settings'),'<div data-push-box="settings">'+content(false)+'</div>').replace('<section ', '<section data-push-section ')};
}
