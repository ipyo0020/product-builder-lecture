let loading;

function loadTurnstile() {
  if (globalThis.turnstile) return Promise.resolve();
  if (!loading) loading=new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async=true;
    const fail=()=>{
      clearTimeout(timer);
      script.remove();
      loading=undefined;
      reject(Error('turnstile'));
    };
    const timer=setTimeout(fail,12000);
    script.onload=()=>{
      clearTimeout(timer);
      if (!globalThis.turnstile) return fail();
      resolve();
    };
    script.onerror=fail;
    document.head.append(script);
  });
  return loading;
}

export async function turnstileToken(sitekey,action) {
  await loadTurnstile();
  const host=document.querySelector('#turnstile-host');
  const widget=document.createElement('div');
  host.append(widget);
  host.hidden=false;
  let id;
  let timer;
  try {
    return await new Promise((resolve,reject)=>{
      const fail=()=>reject(Error('turnstile'));
      timer=setTimeout(fail,120000);
      id=globalThis.turnstile.render(widget,{
        sitekey,action,appearance:'interaction-only',retry:'never',
        callback:resolve,'error-callback':fail,'expired-callback':fail,'timeout-callback':fail
      });
    });
  } finally {
    clearTimeout(timer);
    if (id!==undefined) globalThis.turnstile.remove(id);
    widget.remove();
    host.hidden=true;
  }
}
