import {pushAdmin,updatePushAdmin} from './push.js';
import {reviewSquare,squareReviewLabel} from './dream-square-admin.js';

const fields={
  daily_requests:1000000,daily_microusd:1000000000,dream_session_minute:120,dream_ip_minute:3000,
  ad_session_ten_minutes:60,ad_ip_ten_minutes:2000
};

export function securityAdmin(copy,panel) {
  const repo='https://github.com/ipyo0020/product-builder-lecture';
  const ads=document.documentElement.lang==='ko'?panel('광고 관리',`
    <div class="chips">
      <a class="chip" href="${repo}/actions/workflows/ad-settings.yml" rel="noopener noreferrer" target="_blank">광고 ON/OFF</a>
      <a class="chip" href="${repo}/blob/main/scripts/ad-settings.json" rel="noopener noreferrer" target="_blank">저장된 설정</a>
      <a class="chip" href="${repo}/blob/main/scripts/coupang-events.json" rel="noopener noreferrer" target="_blank">이벤트 이미지와 링크</a>
    </div>
    <p>GitHub 관리자 계정으로 Run workflow를 열고 main에서 변경할 광고만 선택해 실행하세요. 운영 배포가 끝나면 적용됩니다.</p>
    <p>쿠팡 전체를 끄면 개별 설정은 보존됩니다. 애드센스는 승인과 광고 슬롯 등록 후에만 노출됩니다.</p>`):'';
  return ads+panel(copy('securityAdmin'),`<form id="security-admin" class="global-admin">
    <label>${copy('securitySecret')} <input name="secret" type="password" autocomplete="off" required></label>
    <button class="secondary" type="submit" value="load">${copy('securityLoad')}</button>
    <button class="secondary" type="submit" value="lottery-status">${copy('lotterySyncStatus')}</button>
    <button class="secondary" type="submit" value="lottery-refresh">${copy('lotterySyncRefresh')}</button>
    ${pushAdmin()}
    <ul id="lottery-sync-status" aria-live="polite"></ul>
    <button class="secondary" type="submit" value="retention">${copy('hallRetentionPreview')}</button>
    <ul id="hall-retention-status" aria-live="polite"></ul>
    <label>${copy('hallPublicationReference')} <input name="publication" maxlength="36" autocomplete="off"></label>
    <button class="secondary" type="submit" value="hall-hide">${copy('hallHidePublication')}</button>
    <fieldset disabled>
      ${Object.entries(fields).map(([field,max])=>`<label>${copy('security_'+field)} <input
        name="${field}" type="number" min="0" max="${field==='daily_microusd'?max/1000000:max}" step="${field==='daily_microusd'?0.000001:1}" required></label>`).join('')}
      <button class="primary" type="submit" value="save">${copy('securitySave')}</button>
    </fieldset><p role="status"></p>
    <button class="secondary" type="submit" value="square-review">${squareReviewLabel()}</button>
    <div data-square-review></div></form>`);
}

export async function updateSecurityAdmin(event,copy) {
  event.preventDefault();
  const form=event.target;
  const secret=form.elements.secret.value;
  const status=form.querySelector('[role="status"]');
  const fieldset=form.querySelector('fieldset');
  const action=event.submitter?.value;
  const saving=action==='save';
  const settings=Object.fromEntries(Object.keys(fields).map(key=>[key,key==='daily_microusd'?Math.round(form.elements[key].valueAsNumber*1000000):form.elements[key].valueAsNumber]));
  const button=event.submitter;
  if (button) button.disabled=true;
  try {
    if (action?.startsWith('admin-')) return await updatePushAdmin(form,action,secret);
    if (action==='square-review') {
      await reviewSquare(form.querySelector('[data-square-review]'),secret,copy('securityUnavailable'));
      status.textContent='';
      return;
    }
    if (action==='hall-hide') {
      const response=await fetch('/api/security/hall-publication',{
        method:'POST',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json'},
        body:JSON.stringify({id:form.elements.publication.value.trim()}),signal:AbortSignal.timeout(8500)
      });
      if (!response.ok) throw Error('unavailable');
      status.textContent=copy('hallPublicationHidden');
      return;
    }
    if (action==='retention') {
      const result=await fetch('/api/security/retention',{
        headers:{Authorization:'Bearer '+secret},signal:AbortSignal.timeout(8500)
      });
      if (!result.ok) throw Error('unavailable');
      const data=await result.json();
      const time=value=>new Date(value).toLocaleString();
      const kind=value=>copy(value==='private'?'hallRetentionPrivate':'hallRetentionUnmatched');
      const lines=[
        copy('hallRetentionDb')+' · '+(data.sizeBytes==null?'—':data.sizeBytes.toLocaleString()+' B'),
        copy('hallRetentionQueue')+' · '+data.queue.reduce((total,row)=>total+row.scheduled,0),
        ...data.queue.map(row=>[kind(row.kind),copy('hallRetentionDue')+' '+row.due,time(row.nextDeletionAt)].join(' · ')),
        copy('hallRetentionLog')+' · '+(data.log.length || '—'),
        ...data.log.map(row=>[time(row.ran_at),kind(row.kind),row.deleted].join(' · '))
      ];
      const items=lines.map(value=>{
        const item=document.createElement('li');
        item.textContent=value;
        return item;
      });
      form.querySelector('#hall-retention-status').replaceChildren(...items);
      status.textContent='';
      return;
    }
    if (action==='lottery-status' || action==='lottery-refresh') {
      const response=await fetch('/api/security/lottery',{
        method:action==='lottery-refresh'?'POST':'GET',
        headers:{Authorization:'Bearer '+secret},signal:AbortSignal.timeout(15_000)
      });
      if (!response.ok) throw Error('unavailable');
      const result=await response.json();
      const items=result.status.map(row=>{
        const item=document.createElement('li');
        const current=row.latest===row.target;
        const type=row.error==='provider_unavailable'?'unavailable':current?'official':'delayed';
        item.textContent=[row.game,copy(type),row.latest,row.checkedAt &&
          copy('lotterySyncChecked')+' '+new Date(row.checkedAt).toLocaleString(),row.updatedAt &&
          copy('updated')+' '+new Date(row.updatedAt).toLocaleString()].filter(Boolean).join(' · ');
        return item;
      });
      form.querySelector('#lottery-sync-status').replaceChildren(...items);
      status.textContent='';
      return;
    }
    const response=await fetch('/api/security',{
      method:saving?'PUT':'GET',
      headers:{Authorization:'Bearer '+secret,...(saving?{'Content-Type':'application/json'}:{})},
      body:saving?JSON.stringify(settings):undefined,signal:AbortSignal.timeout(8500)
    });
    if (!response.ok) throw Error('unavailable');
    const result=await response.json();
    for (const key of Object.keys(fields)) form.elements[key].value=key==='daily_microusd'?result.settings[key]/1000000:result.settings[key];
    fieldset.disabled=false;
    const signals=result.signals.reduce((total,item)=>total+item.hits,0);
    status.textContent=copy('securityUsage').replace('{day}',result.day)
      .replace('{requests}',result.usage.requests).replace('{usd}',(result.usage.microusd/1000000).toFixed(4))
      .replace('{signals}',signals);
  } catch {
    status.textContent=copy('securityUnavailable');
  } finally {
    if (button) button.disabled=false;
  }
}
