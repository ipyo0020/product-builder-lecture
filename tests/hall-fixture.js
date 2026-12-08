import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {dreamReceipt,sign} from '../server/hall.js';
import {onRequestGet as context} from '../functions/api/context.js';
import {onRequestPost as openAd} from '../functions/api/hall/ad.js';
import {getSession} from '../server/security.js';
import {onRequestPost as rewardCallback} from '../functions/api/hall/reward.js';

export function hallEnvironment() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('PRAGMA foreign_keys=ON');
  sqlite.exec(readFileSync(new URL('../migrations/0001_hall.sql',import.meta.url),'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0002_security.sql',import.meta.url),'utf8'));
  sqlite.exec(readFileSync(new URL('../migrations/0003_hall_privacy.sql',import.meta.url),'utf8'));
  const db = {
    prepare(sql) {
      const statement = (values=[])=>({
        bind:(...args)=>statement(args),
        first:async()=>sqlite.prepare(sql).get(...values),
        all:async()=>({results:sqlite.prepare(sql).all(...values)}),
        run:async()=>({meta:sqlite.prepare(sql).run(...values)}),
        execute:()=>{
          const query=sqlite.prepare(sql);
          return query.columns().length ? {results:query.all(...values)} : {meta:query.run(...values)};
        }
      });
      return statement();
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const result=statements.map(statement=>statement.execute());
        sqlite.exec('COMMIT');
        return result;
      } catch(error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    }
  };
  sqlite.prepare("INSERT INTO hall_sync VALUES ('lotto645',?)").run(new Date().toISOString());
  return {sqlite,env:{HALL_DB:db,HALL_ENABLED:'true',HALL_SESSION_SECRET:'test-session-secret',
    HALL_REWARD_SECRET:'test-reward-secret',HALL_REVIEW_SECRET:'test-review-secret',
    MONGMONG_SESSION_SECRET:'test-cookie-secret',TURNSTILE_SITE_KEY:'test-sitekey',TURNSTILE_SECRET_KEY:'siteverify-secret',
    SECURITY_ADMIN_SECRET:'security-test-admin',DREAM_AI_ENABLED:'true',DREAM_LUCKY_ENABLED:'true',HALL_REWARDED_ADS_ENABLED:'true',HALL_REWARDED_PROVIDER_VERIFIED:'true',OPENAI_API_KEY:'test-api-key'}};
}

export async function browser(env) {
  const url='https://example.test/api/context';
  const response=await context({env,request:new Request(url)});
  const cookie=response.headers.get('Set-Cookie').split(';')[0];
  return {cookie,session:await getSession(new Request(url,{headers:{Cookie:cookie}}),env)};
}

export async function rewardDream(env,dream,report,id) {
  const {cookie,session:owner}=await browser(env);
  const {id:session,receipt}=await dreamReceipt(env,dream,report,new Date(),owner);
  const prepared=await openAd({env,request:new Request('https://example.test/api/hall/ad',{
    method:'POST',headers:{Origin:'https://example.test',Cookie:cookie},
    body:JSON.stringify({receipt})
  })});
  const {permitId}=await prepared.json();
  const callback = async event=>rewardCallback({env,request:new Request('https://example.test/api/hall/reward',{
    method:'POST',headers:{'X-Hall-Reward':await sign(env.HALL_REWARD_SECRET,event)}
  })});
  const event={kind:'reward',receipt,eventId:id,permitId};
  const response=await callback(event);
  return {session,receipt,cookie,owner,response,callback,event};
}
