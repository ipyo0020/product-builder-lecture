import {siteOrigin} from '../../../app/site.js';
import {authenticatePickle} from '../../../server/pickle.js';
import {readText} from '../../../server/security.js';

const headers={
  'Cache-Control':'no-store',
  'Content-Type':'text/html; charset=utf-8',
  'Content-Security-Policy':"default-src 'none'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'Referrer-Policy':'same-origin',
  'X-Content-Type-Options':'nosniff'
};

function form(status=200,message='') {
  return new Response(`<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>몽몽이 피클 로그인</title>
<h1>피클 로그인</h1>
${message ? `<p role="alert">${message}</p>` : ''}
<form method="post" action="/api/pickle/login">
  <label>인증키 <input name="key" type="password" required minlength="64" maxlength="64" autocomplete="off"></label>
  <button type="submit">로그인</button>
</form>
</html>`,{status,headers});
}

export function onRequestGet({request}) {
  return new URL(request.url).origin===siteOrigin ? form() : new Response(null,{status:404,headers});
}

function denied(request,reason,message) {
  console.warn(JSON.stringify({
    component:'mongmong_pickle',event:'login_denied',reason,
    ray:request.headers.get('CF-Ray')
  }));
  return message ? form(403,message) : new Response(null,{status:403,headers});
}

export async function onRequestPost({request,env}) {
  if (new URL(request.url).origin!==siteOrigin) return denied(request,'host');
  const origin=request.headers.get('Origin');
  if (origin!==siteOrigin) return denied(request,origin==='null' ? 'origin_null' : origin ? 'origin_mismatch' : 'origin_missing');
  if (!/^application\/x-www-form-urlencoded(?:\s*;|$)/i.test(request.headers.get('Content-Type')??'')) {
    return form(415,'로그인 양식을 사용해 주세요.');
  }
  let keys;
  try { keys=new URLSearchParams(await readText(request,256)).getAll('key'); }
  catch { return form(400,'로그인 요청이 올바르지 않습니다.'); }
  if (keys.length!==1) return denied(request,'invalid_form','인증키를 확인해 주세요.');
  const {cookie,reason}=await authenticatePickle(request,env,keys[0].trim());
  if (!cookie) return denied(request,reason,'인증키를 확인해 주세요.');
  return new Response(null,{status:303,headers:{...headers,'Set-Cookie':cookie,Location:'/ko/'}});
}
