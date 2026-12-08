import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createServer} from 'node:https';
import {createRequire} from 'node:module';
import {Readable} from 'node:stream';
import {siteOrigin} from '../app/site.js';
import {onRequestGet, onRequestPost} from '../functions/api/pickle/login.js';
import {getPickleSession} from '../server/pickle.js';

const [, , playwrightPath, keyPath, certPath]=process.argv;
const {chromium,firefox}=createRequire(import.meta.url)(playwrightPath);
const key='ab'.repeat(32);
const expiry=Math.floor(Date.now()/1000)+365*86400;
const env={PICKLE_CREDENTIAL:key+'.'+expiry,MONGMONG_SESSION_SECRET:'local-browser-test',HALL_DB:{}};
const loginPath='/api/pickle/login';

const server=createServer({key:readFileSync(keyPath),cert:readFileSync(certPath)},async (incoming,outgoing)=>{
  try {
    const url=new URL(incoming.url,siteOrigin);
    const headers=new Headers(incoming.headers);
    // Translate the test server's origin while preserving the browser's Origin decision.
    if (headers.get('Origin')===origin) headers.set('Origin',siteOrigin);
    const request=new Request(url,{method:incoming.method,headers,
      ...(incoming.method==='POST' ? {body:Readable.toWeb(incoming),duplex:'half'} : {})});
    let response;
    if (url.pathname===loginPath) {
      response=incoming.method==='POST' ? await onRequestPost({request,env}) : onRequestGet({request});
      if (url.searchParams.has('legacy')) response.headers.set('Referrer-Policy','no-referrer');
    } else if (url.pathname==='/ko/') {
      const session=await getPickleSession(request,env);
      response=new Response(session ? session.id : 'signed out');
    } else {
      response=new Response(null,{status:404});
    }
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    outgoing.writeHead(500);
    outgoing.end();
    console.error(error);
  }
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='https://127.0.0.1:'+server.address().port;
const browsers=[];
try {
  for (const engine of [chromium,firefox]) browsers.push(await engine.launch());
  const pages=await Promise.all(browsers.map(browser=>browser.newPage({ignoreHTTPSErrors:true})));
  const submit=async (page,suffix='')=>{
    await page.goto(origin+loginPath+suffix);
    await page.locator('input[name="key"]').fill(key);
    const posted=page.waitForResponse(response=>response.url()===origin+loginPath && response.request().method()==='POST');
    await page.locator('button[type="submit"]').click();
    return posted;
  };
  assert.equal((await submit(pages[0],'?legacy')).status(),403);
  const sessionId=async page=>{
    await page.goto(origin+'/ko/');
    return page.locator('body').innerText();
  };
  assert.equal((await submit(pages[0])).status(),303);
  const first=await sessionId(pages[0]);
  assert.match(first,/^pickle:/);
  assert.equal((await submit(pages[1])).status(),303);
  const second=await sessionId(pages[1]);
  assert.match(second,/^pickle:/);
  assert.notEqual(first,second);
  assert.equal(await sessionId(pages[0]),first);
  for (const page of pages) {
    const cookie=(await page.context().cookies()).find(item=>item.name==='__Host-mongmong-pickle');
    assert.ok(cookie?.secure && cookie.httpOnly);
    assert.equal(cookie.sameSite,'Strict');
    const remaining=cookie.expires-Date.now()/1000;
    assert.ok(remaining>86340 && remaining<=86401);
  }

  env.PICKLE_CREDENTIAL='cd'.repeat(32)+'.'+expiry;
  assert.deepEqual(await Promise.all(pages.map(sessionId)),['signed out','signed out']);
  console.log('Chromium and Firefox verified login, concurrent sessions, 24-hour cookies, and key rotation.');
} finally {
  await Promise.allSettled(browsers.map(browser=>browser.close()));
  server.close();
}
