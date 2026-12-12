import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cleanupHall,hallRetentionStatus} from '../server/hall-retention.js';
import {hallEnvironment,legacyReward} from './hall-fixture.js';
import {koreaTarget,recordEntry,syncKorea,verify} from '../server/hall.js';
import {onRequestGet as hall} from '../functions/api/hall.js';
import {onRequestPost as manage,onRequestPut as review} from '../functions/api/hall/manage.js';

const origin='https://example.test';
const story={
  status:'ok',request_type:'initial',locale:'ko',title:'꿈',summary:'해몽 요약',dream_type:'변화',
  interpretation:'종합 해몽',symbols:[],traditional_interpretation:'전통 해몽',scenario_interpretations:[],
  psychological_interpretation:'심리 해석',life_areas:[],daily_message:'조언',
  lucky_numbers:{status:'locked',game:'',main_numbers:[],special_numbers:[],generation_summary:'',explanations:[]},
  disclaimer:'참고용입니다.',notice:''
};
const numbers=[1,2,3,4,5,6];
const report={lucky_numbers:{main_numbers:numbers,explanations:numbers.map(number=>({
  number,group:'main',symbol:'SEA',reason:'꿈의 상징에서 보완한 숫자',method:'derived',
  source_id:'mongmong_derived_v4',source_title:'',original_number:null
}))}};
const query=(env,params='')=>hall({request:new Request(origin+'/api/hall'+params),env}).then(response=>response.json());

test('Korean assignment moves to the next round at the Saturday 20:00 KST cutoff',()=>{
  const before=koreaTarget(new Date('2026-12-05T10:59:59.999Z'));
  assert.equal(before.date,'2026-12-05');
  assert.equal(before.cutoff,'2026-12-05T11:00:00.000Z');
  const next=koreaTarget(new Date(before.cutoff));
  assert.equal(next.date,'2026-12-12');
  assert.equal(next.round,before.round+1);
});

test('official reconciliation, privacy review, withdrawal, and duplicate protection use D1 schema',async()=>{
  const {env,sqlite}=hallEnvironment();
  for(const migration of ['0005_service_readings','0006_service_hall','0008_hall_retention']){
    sqlite.exec(readFileSync(new URL('../migrations/'+migration+'.sql',import.meta.url),'utf8'));
  }
  const now=new Date();
  const target=koreaTarget(now);
  const makeEntry = async (dream,consent,eventId,result=report,publicationScope) => {
    const rewarded=await legacyReward(env,dream,story,eventId);
    const receipt=await verify(env.HALL_SESSION_SECRET,rewarded.receipt);
    const input={receipt,target,dream,initial:story,archive:true,consent,publicationScope,report:result,generatedAt:now.toISOString(),now:new Date()};
    const record=await recordEntry(env,input);
    assert.ok(record?.management);
    assert.equal(await recordEntry(env,input),null);
    return record;
  };
  const approved=await makeEntry('공개에 동의한 꿈',true,'reward-1');
  const privateEntry=await makeEntry('절대로 저장하지 않을 꿈',false,'reward-2');
  const full=await makeEntry('전체 공개에 동의한 꿈',true,'reward-full',report,'full');
  await makeEntry('일치하지 않은 꿈',true,'reward-3',
    {lucky_numbers:{...report.lucky_numbers,main_numbers:[10,11,12,13,14,15]}});
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM hall_stories').get().count,3);
  assert.equal((await query(env)).stats.matches,0);
  assert.equal((await query({})).stats.generated,0);
  assert.equal((await query(env,'?game=mega')).stats.generated,0);

  const change=(code,action)=>manage({env,request:new Request(origin+'/api/hall/manage',{
    method:'POST',headers:{Origin:origin},body:JSON.stringify({code,action})
  })});
  const privateToken=await verify(env.HALL_SESSION_SECRET,privateEntry.management);
  assert.equal((await change(privateEntry.management,'delete')).status,200);

  const published=new Date(target.date+'T12:00:00Z');
  await assert.rejects(syncKorea(env.HALL_DB,published,async()=>new Response(null,{status:503})));
  assert.equal((await query(env)).stats.matches,0);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM hall_private_payloads').get().n,3);
  await cleanupHall(env.HALL_DB,new Date('2099-01-01'));
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM hall_private_payloads').get().n,3);
  const officialRow={ltEpsd:target.round,ltRflYmd:target.date.replaceAll('-',''),bnsWnNo:7};
  numbers.forEach((number,index)=>officialRow['tm'+(index+1)+'WnNo']=number);
  const provider=async url=>{
    assert.equal(new URL(url).hostname,'www.dhlottery.co.kr');
    return Response.json({data:{list:[officialRow]}});
  };
  await syncKorea(env.HALL_DB,published,provider);
  await syncKorea(env.HALL_DB,published,provider);
  sqlite.prepare("UPDATE hall_sync SET synced_at=? WHERE game='lotto645'").run(new Date().toISOString());
  const found=await query(env,'?tier=1&sort=tier');
  assert.equal(found.stats.generated,4);
  assert.equal(found.stats.unique,2);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM hall_stories').get().count,3);
  assert.equal(found.stats.t1,3);
  assert.equal(found.records.length,3);
  assert.ok(found.records.every(item=>!('dream' in item) && !('report' in item)));
  assert.equal((await query(env,'?tier=3')).records.length,0);

  const id=sqlite.prepare("SELECT entry_id FROM hall_stories WHERE publication_scope='summary'").get().entry_id;
  const fullId=sqlite.prepare("SELECT entry_id FROM hall_stories WHERE publication_scope='full'").get().entry_id;
  assert.throws(()=>sqlite.prepare('UPDATE hall_entries SET round=0').run(),/immutable/);
  assert.throws(()=>sqlite.prepare("UPDATE hall_entries SET session_id='anonymous:unissued'").run(),/immutable/);
  const summary={title:'익명 제목',question:'꿈은 어떤 뜻인가요?',content:'익명화한 꿈',interpretation:'검토한 요약'};
  const approve=(id,fields)=>review({env,request:new Request(origin+'/api/hall/manage',{
    method:'PUT',headers:{Authorization:'Bearer '+env.HALL_REVIEW_SECRET},
    body:JSON.stringify({id,action:'approve',...fields})
  })});
  assert.equal((await approve(id,{summary:{...summary,question:'x'.repeat(351)}})).status,400);
  assert.equal((await approve(id,{summary,dream:'비공개 원문',report:story,reasons:report.lucky_numbers.explanations})).status,200);
  assert.equal((await approve(fullId,{summary})).status,400);
  assert.equal((await approve(fullId,{summary,dream:'검토한 전체 꿈',report:story,reasons:report.lucky_numbers.explanations})).status,200);
  const publicRecords=(await query(env)).records;
  assert.ok(publicRecords.every(item=>item.summary===null && !('dream' in item) && !('report' in item) && !('reasons' in item)));
  assert.equal(sqlite.prepare('SELECT dream FROM hall_stories WHERE entry_id=?').get(fullId).dream,'검토한 전체 꿈');
  assert.ok(publicRecords.every(item=>!('revealed_at' in item) && !('session_id' in item)));
  const compared=Date.parse(sqlite.prepare('SELECT MAX(compared_at) AS at FROM hall_retention_comparisons').get().at);
  const due=new Date(compared+7*86_400_000);
  await cleanupHall(env.HALL_DB,new Date(compared+6*86_400_000));
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM hall_private_payloads').get().n,3);
  assert.equal((await hallRetentionStatus(env.HALL_DB,due)).queue.reduce((total,row)=>total+row.due,0),4);
  await Promise.all([cleanupHall(env.HALL_DB,due),cleanupHall(env.HALL_DB,due)]);
  const retained=await hallRetentionStatus(env.HALL_DB,due);
  assert.equal(retained.log.reduce((total,row)=>total+row.deleted,0),4);
  assert.equal(retained.stories.private,0);
  assert.equal(retained.issues[0].issued,4);
  assert.ok((await query(env)).records.every(item=>item.summary===null));
  assert.equal((await change(approved.management,'withdraw')).status,200);
  assert.ok((await query(env)).records.every(item=>item.summary===null));
  assert.equal((await change(privateEntry.management,'delete')).status,200);
  assert.equal((await change(full.management,'delete')).status,200);
  assert.ok((await query(env)).records.every(item=>!('dream' in item) && item.summary===null));
  assert.equal((await query(env)).stats.generated,4);
  assert.equal((await query(env)).stats.matches,3);
  assert.equal(sqlite.prepare('SELECT id FROM hall_entries WHERE session_id=?').get(privateToken.id),undefined);
  assert.equal(sqlite.prepare('SELECT session_id FROM hall_reveals WHERE session_id=?').get(privateToken.id),undefined);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM hall_consumed').get().count,4);
  sqlite.close();
});

test('only enrolled matches can publish verified cards, and owner deletion preserves the match',async()=>{
  const {env,sqlite}=hallEnvironment();
  for(const migration of ['0006_service_hall','0008_hall_retention','0009_hall_anonymous_publication']){
    sqlite.exec(readFileSync(new URL('../migrations/'+migration+'.sql',import.meta.url),'utf8'));
  }
  const {onRequestPost:hide}=await import('../functions/api/security/hall-publication.js');
  env.HALL_ANONYMOUS_PUBLICATION='true';
  const now=new Date();
  const target=koreaTarget(now);
  const {deriveCard,renderCard}=await import('../server/hall-card.js');
  const proposal={public_safety:'safe',public_dream_title:'황금빛 뱀의 추격',public_dream_keywords:['황금빛','뱀','산길','추격'],
    public_dream_summary:'산길에서 황금빛 뱀이 따라왔어요.',public_interpretation_summary:'풍요와 기회를 상징해요. 풍요를 뜻해요.'};
  const dream='산길에서 황금빛 뱀이 뒤따라왔어요.';
  const reading={...story,summary:'황금빛 뱀은 풍요와 기회를 상징해요.'};
  const card=deriveCard(dream,reading,proposal);
  assert.equal(deriveCard(dream,reading),null);
  for (const public_safety of [undefined,null,true,'withhold']) {
    assert.equal(deriveCard(dream,reading,{...proposal,public_safety}),null);
  }
  for (const risk of ['우리 회사 부장님','친구 이름','서울 주소','연락처 010','진료','정치','소송','@account','직\u200b장']) {
    assert.equal(deriveCard(risk+' '+dream,reading,proposal),null);
  }
  assert.equal(deriveCard(dream,{...reading,interpretation:'수술과 관련된 사생활'},proposal),null);
  assert.deepEqual(renderCard(card,'ko').keywords,['뱀','황금빛','산길','추격']);
  assert.deepEqual(deriveCard('이메일 test@example.test '+dream,reading,proposal),card);
  assert.deepEqual(deriveCard('우리 회사 '+dream,reading,proposal),card);
  assert.equal(deriveCard('호랑이가 나타났어요.',reading,proposal),null);
  assert.equal(deriveCard(dream,reading,{...proposal,public_dream_keywords:[]}),null);
  assert.equal(renderCard({words:[0,1,999],theme:0},'ko'),null);
  const make=async(event,dream,anonymous)=>{
    const reward=await legacyReward(env,dream,story,event);
    const receipt=await verify(env.HALL_SESSION_SECRET,reward.receipt);
    return recordEntry(env,{receipt,target,dream,initial:story,archive:true,anonymous,report,
      generatedAt:now.toISOString(),now:new Date()});
  };
  const enrolled=await make('new',dream,card);
  const legacy=await make('old','과거 꿈',false);
  const risky=await make('risk','이메일 test@example.test',null);
  assert.ok(enrolled && legacy && risky);
  assert.equal((await query(env)).records.length,0);
  const candidate=sqlite.prepare('SELECT card FROM hall_public_cards').get().card;
  assert.equal(JSON.parse(candidate).notice,'anonymous-hall-v3');
  assert.doesNotMatch(candidate,/산길|황금빛|풍요|management|receipt|owner_key/);
  const officialRow={ltEpsd:target.round,ltRflYmd:target.date.replaceAll('-',''),bnsWnNo:7};
  numbers.forEach((n,index)=>officialRow['tm'+(index+1)+'WnNo']=n);
  await syncKorea(env.HALL_DB,new Date(target.date+'T12:00:00Z'),
    async()=>Response.json({data:{list:[officialRow]}}));
  const page=await query(env,'?lang=ko');
  assert.equal(page.stats.matches,3);
  assert.equal(page.hasPublishedStories,true);
  const otherTier=await query(env,'?tier=5');
  assert.deepEqual(otherTier.records,[]);
  assert.equal(otherTier.hasPublishedStories,true);
  assert.equal((await query(env,'?game=mega')).hasPublishedStories,false);
  const publication=page.records.find(row=>row.summary);
  assert.match(publication.summary.title,/뱀/);
  assert.match(publication.summary.guide,/뱀.*기회.*풍요/);
  assert.match(renderCard(card,'en').guide,/snake.*opportunity.*abundance/);
  assert.ok(page.records.filter(row=>!row.summary).every(row=>!row.generalGuide));
  assert.equal(JSON.stringify(page).includes(enrolled.management),false);
  for(const key of ['entry_id','session_id','owner_key','management','dream','report','reasons','card','notice']) {
    assert.equal(Object.hasOwn(publication,key),false);
  }
  assert.deepEqual((await query(env,'?lang=en')).records.find(r=>r.summary).summary.keywords,
    ['snake','golden','mountain path','chase']);
  assert.equal(page.records.filter(row=>row.summary).length,1);
  assert.doesNotMatch(JSON.stringify(page),/이메일|example\.test|과거 꿈|떠다니는 꿈|owner_key|revealed_at/);
  assert.equal((await hide({request:new Request(origin+'/api/security/hall-publication',{method:'POST'}),env})).status,403);
  const remove=await manage({env,request:new Request(origin+'/api/hall/manage',{
    method:'POST',headers:{Origin:origin},body:JSON.stringify({code:enrolled.management,action:'delete'})
  })});
  assert.equal(remove.status,200);
  assert.ok((await query(env)).records.every(row=>row.summary===null));
  const afterDeletion=await query(env);
  assert.equal(afterDeletion.hasPublishedStories,false);
  assert.ok(afterDeletion.records.every(row=>!row.summary && !row.generalGuide));
  assert.equal((await query(env)).stats.matches,3);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM hall_public_cards').get().n,0);
  sqlite.close();
});

test('every game hides fictional cards on empty filtered pages with a real match',async()=>{
  const {hallView}=await import('../app/hall.js');
  const {games}=await import('../app/lottery.js');
  for(const game of Object.keys(games)){
    const view=(matches,page)=>hallView({game,games,language:'ko',data:{records:[],stats:{matches}},
      filters:{tier:'1',sort:'tier',page},copy:k=>k,esc:String,panel:(_,html)=>html,balls:()=>'',button:()=>''});
    assert.match(view(0,0),/hall-empty-story/);
    for(const page of [0,1]) assert.doesNotMatch(view(1,page),/hall-empty-story|hall-fiction-label|hallFirstStory|mongmong-hall-empty/);
  }
});

test('bilingual guides require a verified public summary and ignore stale unrelated examples',async()=>{
  const {renderCard}=await import('../server/hall-card.js');
  const {hallView}=await import('../app/hall.js');
  const {games}=await import('../app/lottery.js');
  for (const language of ['ko','en']) for(const game of Object.keys(games)) {
    const copy=(await import('../app/locales/'+language+'.js')).default;
    const render=extra=>hallView({language,official:'',statistics:'',copy:key=>copy[key],esc:String,game,games,
      data:{records:[{round:1254,tier:5,date:'2026-12-12',matched:[1,2,3],winning:[1,2,3,4,5,6],bonus:7,...extra}]},
      filters:{page:0,tier:'',sort:'latest'},panel:(_,body)=>body,button:()=>'',balls:()=>''});
    const html=render({dream:'sensitive text',report:'unpublished',owner_key:'secret',numbers:[1,2,3,7,8,9]});
    assert.equal(html,render({numbers:[4,5,6,8,9,10]}));
    assert.equal(html,render({generalGuide:{kind:'general',title:'stale'}}));
    assert.doesNotMatch(html,/data-guide|hall-guide-note/);
    const summary=renderCard({words:[0,24,29],theme:10},language);
    const approved=render({summary});
    assert.ok(approved.includes(summary.guide));
    assert.match(approved,language==='ko'?/뱀.*풍요/:/snake.*abundance/);
    assert.doesNotMatch(html,/sensitive text|unpublished|secret|undefined/);
  }
});

test('one verified match renders only the four text fields beneath the numbers',async()=>{
  const {deriveCard,renderSummary}=await import('../server/hall-card.js');
  const {hallView}=await import('../app/hall.js');
  const {games}=await import('../app/lottery.js');
  const dream='커다란 황금빛 뱀을 만나는 꿈.';
  const report={status:'ok',locale:'ko',summary:'전통적인 해몽에서 풍요와 새로운 기회를 뜻해요.'};
  const proposal={public_safety:'safe',public_dream_title:'황금빛 뱀을 만나는 꿈',
    public_dream_keywords:['뱀','황금빛','커다란','만남'],public_dream_summary:'커다란 황금빛 뱀을 만났어요.',
    public_interpretation_summary:'풍요와 기회를 상징합니다.'};
  const code=deriveCard(dream,report,proposal);
  assert.equal(deriveCard(dream,{...report,summary:'휴식을 뜻해요.'},proposal),null);
  for (const language of ['ko','en']) {
    const summary=renderSummary(code,language);
    const copy=(await import('../app/locales/'+language+'.js')).default;
    if (language==='ko') {
      assert.equal(summary.title,'황금빛 뱀을 만나는 꿈');
      assert.match(summary.content,/커다란 황금빛 뱀을 만나는/);
      assert.match(summary.interpretation,/기회.*풍요/);
    }
    const html=hallView({language,official:'',statistics:'',copy:key=>copy[key],esc:String,game:'lotto645',games,
      data:{records:[{round:1254,tier:5,matched:[1,2,3],winning:[1,2,3,4,5,6],bonus:7,
        summary,reference:'hidden-ref',nickname:'hidden-name',management:'hidden-key'}]},
      filters:{page:0,tier:'',sort:'latest'},panel:(_,body)=>body,button:()=>'',balls:()=>'draw-numbers'});
    assert.ok(html.indexOf(summary.title)>html.indexOf('draw-numbers'));
    for (const field of [...summary.keywords,summary.content,summary.interpretation]) assert.ok(html.includes(field));
    assert.doesNotMatch(html,/hidden-ref|hidden-name|hidden-key|data-guide=|<canvas|data-share/);
    assert.ok(!html.includes(dream) && !html.includes(report.summary));
  }
});
