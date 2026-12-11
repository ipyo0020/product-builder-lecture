import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crc32,deflateSync} from 'node:zlib';
import {readFileSync} from 'node:fs';
import {cleanCard,clean, needsSquareReview} from '../server/dream-square.js';
import {browser,hallEnvironment} from './hall-fixture.js';
import {onRequestGet as feed,squareWrite} from '../functions/api/dream-square.js';
import {onRequestGet as review,onRequestPost as moderate} from '../functions/api/security/dream-square.js';

const origin='https://example.test';
const samplePng='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jq2kAAAAASUVORK5CYII=';
const siteverify=async(_url,{body})=>{
  assert.ok(JSON.parse(body).response);
  return Response.json({success:true,action:'dream_square_post',hostname:'example.test'});
};

test('moderation gates anonymous posts and card attachments, preserves locale boundaries, and honors owner deletion',async t=>{
  const {env,sqlite}=hallEnvironment();
  t.after(()=>sqlite.close());
  sqlite.exec(readFileSync(new URL('../migrations/0010_dream_square.sql',import.meta.url),'utf8'));
  const writer=(await browser(env)).cookie;
  const other=(await browser(env)).cookie;
  const read=(params='',cookie=writer)=>feed({env,request:new Request(origin+'/api/dream-square?'+params,
    {headers:{Cookie:cookie}})});
  const post=(action,body,cookie=writer,expectedOrigin=origin)=>squareWrite({env,request:new Request(
    origin+'/api/dream-square?action='+action,{method:'POST',headers:{Cookie:cookie,Origin:expectedOrigin,'Content-Type':'application/json'},
      body:JSON.stringify(body)})},siteverify);
  const action=(id,command,secret=env.SECURITY_ADMIN_SECRET)=>moderate({env,request:new Request(origin+'/api/security/dream-square',{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Authorization:'Bearer '+secret},
    body:JSON.stringify({id,action:command})})});
  const message={lang:'ko',nickname:'달빛 여우',avatar:'fox',body:'달이 밝은 꿈',consent:true,token:'fixture-post-token'};
  assert.equal((await post('post',message,writer,'https://elsewhere.invalid')).status,403);
  assert.equal((await post('post',{...message,consent:false})).status,400);
  assert.equal((await post('post',{...message,body:'name@example.test'})).status,400);
  const initial=await post('post',{...message,image:samplePng});
  assert.equal(initial.status,201);
  const own=await initial.json();
  assert.equal(own.status,'pending');
  assert.equal(own.item,undefined);
  assert.equal((await (await read('lang=ko')).json()).items.length,0);
  assert.equal((await read('image='+own.id)).status,404);
  assert.equal((await action(own.id,'approve','bad')).status,403);
  const queue=await (await review({env,request:new Request(origin+'/api/security/dream-square',{
    headers:{Authorization:'Bearer '+env.SECURITY_ADMIN_SECRET}
  })})).json();
  assert.equal(queue.items[0].status,'pending');
  assert.equal((await action(own.id,'approve')).status,200);
  assert.equal((await read('image='+own.id)).headers.get('content-type'),'image/png');
  assert.equal((await (await read('lang=en')).json()).items.length,0);
  const publicItem=(await (await read('lang=ko')).json()).items[0];
  assert.equal(publicItem.body,message.body);
  assert.equal(publicItem.mine,1);
  assert.ok(!('author_key' in publicItem) && !('delete_key' in publicItem));
  assert.match(publicItem.created_at,/^\d{4}-\d{2}-\d{2}$/);
  for(let attempt=0;attempt<2;attempt++){
    assert.equal((await (await post('like',{id:own.id,set:true},other)).json()).likes,1);
  }
  assert.equal((await post('report',{id:own.id,reason:'spam'},other)).status,200);
  assert.equal((await post('report',{id:own.id,reason:'privacy'},other)).status,200);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM dream_square_reports').get().n,1);
  assert.equal(sqlite.prepare('SELECT reason FROM dream_square_reports').get().reason,'privacy');
  const replyResult=await post('post',{...message,body:'답글',token:'fixture-reply',parent:own.id},other);
  assert.equal(replyResult.status,201);
  const reply=await replyResult.json();
  assert.equal(reply.status,'public');
  assert.equal(reply.item.body,'답글');
  assert.equal((await (await read('lang=ko&parent='+own.id)).json()).items.length,1);
  assert.equal((await post('delete',{id:own.id},other)).status,404);
  assert.equal((await action(own.id,'hide')).status,200);
  assert.equal((await post('report',{id:own.id,reason:'privacy'},other)).status,404);
  assert.equal((await (await read('lang=ko&parent='+own.id)).json()).items.length,0);
  const renewed=(await browser(env)).cookie;
  assert.equal((await post('delete',{id:own.id,code:own.deleteCode},renewed)).status,200);
  assert.deepEqual({...sqlite.prepare('SELECT status,body,image_png FROM dream_square_posts WHERE id=?').get(own.id)},
    {status:'deleted',body:'',image_png:null});
});

test('public pagination returns ten rows and popular order gives the highest reaction count first',async t=>{
  const {env,sqlite}=hallEnvironment();
  t.after(()=>sqlite.close());
  sqlite.exec(readFileSync(new URL('../migrations/0010_dream_square.sql',import.meta.url),'utf8'));
  const insert=sqlite.prepare("INSERT INTO dream_square_posts (id,lang,nickname,avatar,body,status,created_at,likes) VALUES (?,'en','Dreamer','owl','Moon','public',?,?)");
  for(let n=1;n<=11;n++)insert.run('id-'+n,new Date(n*86400000).toISOString(),n===1?7:0);
  const read=async params=>(await feed({env,request:new Request(origin+'/api/dream-square?lang=en&'+params)})).json();
  assert.equal((await read('sort=latest')).items.length,10);
  assert.equal((await read('sort=latest')).hasMore,true);
  assert.equal((await read('sort=latest&page=1')).items[0].id,'id-1');
  assert.equal((await read('sort=popular')).items[0].id,'id-1');
  sqlite.prepare("UPDATE dream_square_posts SET image_png=? WHERE id='id-1'").run(samplePng);
  const cards=await read('filter=card');
  assert.equal(cards.total,11);
  assert.equal(cards.filtered,1);
  assert.equal(cards.items[0].id,'id-1');
  assert.equal((await read('filter=story')).filtered,10);
  assert.match(cards.items[0].posted_at,/T00:00:00Z$/);

});


test('publish clean text immediately, queue suspicious or repeated text, and reject personal details',async t=>{
  const {env,sqlite}=hallEnvironment();
  t.after(()=>sqlite.close());
  sqlite.exec(readFileSync(new URL('../migrations/0010_dream_square.sql',import.meta.url),'utf8'));
  const {cookie}=await browser(env);
  let sequence=0;
  const publish=(body,nickname='Moonlit Fox')=>squareWrite({env,request:new Request(origin+'/api/dream-square?action=post',{
    method:'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},
    body:JSON.stringify({lang:'en',nickname,avatar:'fox',body,consent:true,token:'story-'+sequence++})
  })},siteverify);
  const publicPost=await (await publish('I dreamed of a quiet beach.')).json();
  assert.equal(publicPost.status,'public');
  assert.equal(publicPost.item.body,'I dreamed of a quiet beach.');
  assert.ok(!('deleteCode' in publicPost.item));
  for(const [message,nickname] of [
    ['I dreamed of a quiet beach.','Moonlit Fox'],['Free money at https://example.test','Moonlit Fox'],
    ['죽어 버려','Moonlit Fox'],['Normal text','Click here']
  ]){
    const held=await (await publish(message,nickname)).json();
    assert.equal(held.status,'pending');
    assert.equal(held.item,undefined);
  }
  const read=await (await feed({env,request:new Request(origin+'/api/dream-square?lang=en')})).json();
  assert.deepEqual(read.items.map(item=>item.body),['I dreamed of a quiet beach.']);
});

test('card attachments publish only after successful content and personal-information checks',async t=>{
  const {env,sqlite}=hallEnvironment();
  t.after(()=>sqlite.close());
  sqlite.exec(readFileSync(new URL('../migrations/0010_dream_square.sql',import.meta.url),'utf8'));
  const {cookie}=await browser(env);
  const requests=[];
  let sequence=0;
  const post=(config)=>{
    const {consent=true,flagged=false,safe=true,fail=false,cardOnly=false}=config;
    return squareWrite({env,request:new Request(origin+'/api/dream-square?action=post',{
      method:'POST',headers:{Origin:origin,Cookie:cookie,'Content-Type':'application/json'},
      body:JSON.stringify({lang:'ko',nickname:'달빛 여우',avatar:'fox',body:cardOnly?'':'달이 밝은 꿈 '+sequence,
        consent:true,image:samplePng,imageScanConsent:consent,token:'image-story-'+sequence++})
    })},siteverify,async(url,{body})=>{
      requests.push(new URL(url).pathname);
      const data=JSON.parse(body);
      if(url.endsWith('/moderations')){
        assert.ok(data.input[0].image_url.url.startsWith('data:image/png;base64,'));
        return Response.json({results:[{flagged}]});
      }
      assert.equal(data.store,false);
      if(fail)return new Response(null,{status:503});
      return Response.json({status:'completed',output:[{type:'message',
        content:[{type:'output_text',text:JSON.stringify({safe})}]}]});
    });
  };
  const accepted=await (await post({cardOnly:true})).json();
  assert.equal(accepted.status,'public');
  assert.equal(accepted.item.image,1);
  assert.equal(accepted.item.body,'');
  const image=async id=>feed({env,request:new Request(origin+'/api/dream-square?image='+id)});
  assert.equal((await image(accepted.id)).status,200);
  for(const config of [{flagged:true},{safe:false},{fail:true},{consent:false}]){
    const held=await (await post(config)).json();
    assert.equal(held.status,'pending');
    assert.equal((await image(held.id)).status,404);
  }
  assert.deepEqual(requests,[
    '/v1/moderations','/v1/responses','/v1/moderations',
    '/v1/moderations','/v1/responses','/v1/moderations','/v1/responses'
  ]);
});


test('Dream Square filters direct contact details and queues contact handles', () => {
  assert.equal(clean('제 집 주소는 여기에 있어요',500),null);
  assert.equal(clean('Contact me on my other account',500),null);
  assert.equal(needsSquareReview('별빛','카카오톡 아이디는 여기예요'),true);
  assert.equal(needsSquareReview('Starlight','Discord: starlight'),true);
  assert.equal(needsSquareReview('Starlight','Find me at @sample_name'),true);
  assert.equal(needsSquareReview('Starlight','I went to 123 Example Street'),true);
  assert.equal(needsSquareReview('별빛','꿈에서 신상을 공개한다고 했어요'),true);
  assert.equal(needsSquareReview('Starlight','I dreamed about playing a game with my friends.'),false);
});


test('Dream Square accepts full-size PNG cards and rejects oversized dimensions',()=>{
  const png=(width,height)=>{
    const chunk=(name,data)=>{
      const length=Buffer.alloc(4);
      length.writeUInt32BE(data.length);
      const content=Buffer.concat([Buffer.from(name),data]);
      const crc=Buffer.alloc(4);
      crc.writeUInt32BE(crc32(content));
      return Buffer.concat([length,content,crc]);
    };
    const header=Buffer.alloc(13);
    header.writeUInt32BE(width);
    header.writeUInt32BE(height,4);
    header[8]=8;
    return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),
      chunk('IDAT',deflateSync(Buffer.alloc((width+1)*height))),chunk('IEND',Buffer.alloc(0))
    ]).toString('base64');
  };
  const card=png(1080,1920);
  assert.equal(cleanCard(card),card);
  assert.equal(cleanCard(png(1081,1920)),null);
});
