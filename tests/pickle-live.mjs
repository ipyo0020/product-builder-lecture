import {createRequire} from 'node:module';
import {siteOrigin} from '../app/site.js';

const key=(process.env.PICKLE_CREDENTIAL??'').split('.')[0];
if (!/^[a-f0-9]{64}$/.test(key??'')) {
  throw Error('The GitHub Actions production environment does not have a valid PICKLE_CREDENTIAL secret.');
}

const {chromium,firefox}=createRequire(import.meta.url)(process.argv[2]);
const loginPath='/api/pickle/login';
const allowedPaths=new Set([loginPath,'/ko/','/api/context','/api/dream']);
const browsers=[];
let stage='launch';

async function login(browser,name) {
  const browserContext=await browser.newContext();
  await browserContext.route('**/*',route=>{
    const url=new URL(route.request().url());
    return url.origin===siteOrigin && allowedPaths.has(url.pathname) ? route.continue() : route.abort();
  });
  const page=await browserContext.newPage();
  await page.goto(siteOrigin+loginPath,{waitUntil:'domcontentloaded',timeout:20000});
  await page.locator('input[name="key"]').fill(key,{timeout:10000});
  const [response]=await Promise.all([
    page.waitForResponse(response=>response.url()===siteOrigin+loginPath &&
      response.request().method()==='POST',{timeout:20000}),
    page.locator('button[type="submit"]').click({timeout:20000})
  ]);
  if (response.status()!==303) {
    const ray=(await response.headerValue('cf-ray'))??'';
    console.error(name+' login returned HTTP '+response.status()+
      (/^[a-f0-9]+-[a-z]{3}$/i.test(ray) ? ' (CF-Ray '+ray+')' : ''));
    throw Error('Login rejected');
  }
  await page.waitForURL(siteOrigin+'/ko/',{waitUntil:'domcontentloaded',timeout:20000});
  const cookie=(await browserContext.cookies(siteOrigin)).find(cookie=>cookie.name==='__Host-mongmong-pickle');
  if (!cookie?.httpOnly || !cookie.secure || cookie.sameSite!=='Strict') throw Error('Missing secure session');
  const remaining=cookie.expires-Date.now()/1000;
  if (remaining<86330 || remaining>86405) throw Error('Unexpected session lifetime');
  return {name,page,session:cookie.value};
}

async function context({name,page}) {
  const info=await page.evaluate(async()=>{
    const response=await fetch('/api/context',{cache:'no-store'});
    return response.ok ? response.json() : null;
  });
  if (!info?.dreamReports || info.turnstileSiteKey!==null || info.dreamLucky!==false || info.retentionCapture!==false) {
    console.error(name+' did not receive an active Pickle context.');
    throw Error('Inactive Pickle session');
  }
}

async function readDream({name,page},dream) {
  const result=await page.evaluate(async dream=>{
    const response=await fetch('/api/dream',{
      method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({dream_text:dream,request_type:'initial',locale:'ko'}),
      signal:AbortSignal.timeout(65000)
    });
    const data=await response.json();
    return {
      status:response.status,reportOk:data.report?.status==='ok' && typeof data.report.interpretation==='string' &&
        data.report.interpretation.trim().length>0 && data.hall===null,
      error:['daily_limit','rate_limited','session','turnstile','disabled','upstream','timeout','busy','unavailable','refused']
        .includes(data.error) ? data.error : null,
      trace:response.headers.get('X-Mongmong-Dream-Trace')
    };
  },dream);
  const trace=/^[a-f0-9-]{36}$/.test(result.trace??'') ? ' (trace '+result.trace+')' : '';
  if (result.status!==200 || !result.reportOk) {
    console.error(name+' reading returned HTTP '+result.status+(result.error ? ' '+result.error : '')+trace);
    throw Error('Reading failed');
  }
  console.log(name+' received a valid live dream report'+trace);
}

try {
  for (const engine of [chromium,firefox]) browsers.push(await engine.launch());
  stage='login';
  const run=[await login(browsers[0],'Chromium'),await login(browsers[1],'Firefox')];
  if (run[0].session===run[1].session) throw Error('Sessions are identical');
  stage='verify both active sessions';
  await Promise.all(run.map(context));
  console.log('Both independent browser sessions remain active.');
  stage='concurrent dream readings';
  const results=await Promise.allSettled([
    readDream(run[0],'밤에 조용한 바닷가를 걸으며 멀리 등대 불빛을 보았습니다. 마음이 편안했습니다.'),
    readDream(run[1],'비가 그친 뒤 정원에서 작은 새가 나뭇가지에 앉는 것을 보았습니다. 기분이 좋았습니다.')
  ]);
  if (results.some(result=>result.status!=='fulfilled')) throw Error('A reading failed');
} catch {
  console.error('Production Pickle verification failed at '+stage+'.');
  process.exitCode=1;
} finally {
  await Promise.allSettled(browsers.map(browser=>browser.close()));
}
