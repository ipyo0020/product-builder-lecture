import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setTimeout as pause} from 'node:timers/promises';
import {openShareCard} from '../app/share-card.js';
import {drawCard} from '../app/share-card-art.js';
import {cardThemes,recommendCardTheme} from '../app/share-card-themes.js';

class Control {
  listeners = new Map();
  attributes = new Map();
  dataset = {};
  value = '';
  addEventListener(name,callback){this.listeners.set(name,callback);}
  setAttribute(name,value){this.attributes.set(name,value);}
  trigger(name,event){return this.listeners.get(name)?.(event);}
}

function mockCanvas(){
  let text=[];
  const gradients=[];
  const gradient={addColorStop(_offset,color){gradients.push(color);}};
  const context={
    createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    fillRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},quadraticCurveTo(){},
    fill(){},arc(){},stroke(){},drawImage(){},closePath(){},clip(){},save(){},restore(){},
    measureText:value=>({width:[...value].length*21}),
    fillText(value,_x,y){text.push({value,y});}
  };
  const dimensions=[];
  const canvas={
    dataset:{},
    getContext:()=>context,
    toBlob(callback){
      dimensions.push([this.width,this.height]);
      const header=new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,0,0,0,0,0]);
      const view=new DataView(header.buffer);
      view.setUint32(16,this.width);
      view.setUint32(20,this.height);
      callback(new Blob([header],{type:'image/png'}));
    }
  };
  return {canvas,dimensions,gradients,draws:()=>text,clear(){text=[];}};
}

function mockStudio(t,{files=true,exposeLuckyToggle=false,square=false}={}){
  const art=mockCanvas();
  const names=['document','navigator','Image'];
  const previous=Object.fromEntries(names.map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
  t.after(()=>{
    for(const name of names){
      if(previous[name])Object.defineProperty(globalThis,name,previous[name]);
      else delete globalThis[name];
    }
  });
  const controls=Object.fromEntries(['[data-card-title]','[data-card-summary]','[data-share-status]',
    '.share-card-save','.share-card-share','[data-card-instagram]','[data-card-threads]','[data-card-kakao]',
    '[data-card-kakao-fallback]','[data-card-kakao-preview]','[data-card-summary-toggle]',
    '[data-share-block]','[data-card-more]','.share-card-more','[data-card-spec]'].map(name=>[name,new Control()]));
  controls['.share-card-more'].hidden=true;
  controls['[data-card-native]']=controls['.share-card-share'];
  if(square)controls['[data-card-square]']=new Control();
  controls.canvas=art.canvas;
  const groups=Object.fromEntries([
    ['cardTheme',Object.keys(cardThemes)],['cardRatio',['square','feed','story']],['cardLanguage',['ko','en']]
  ].map(([key,values])=>[key,Object.fromEntries(values.map(value=>[value,Object.assign(new Control(),{dataset:{[key]:value}})]))]));
  if(exposeLuckyToggle)controls['[data-card-lucky-toggle]']=new Control();
  const dialog=Object.assign(new Control(),{
    querySelector:selector=>controls[selector],
    querySelectorAll:selector=>Object.values(groups[{
      '[data-card-theme]':'cardTheme','[data-card-ratio]':'cardRatio','[data-card-language]':'cardLanguage'
    }[selector]]),
    showModal(){this.open=true;},close(){this.open=false;this.trigger('close');},remove(){this.open=false;}
  });
  const downloads=[];
  const shares=[];
  const squareEvents=[];
  const copiedCanvases=[];
  const globals={
    document:{
      querySelector:selector=>selector==='#dream-square' ? (square?{}:null) : dialog.open?dialog:null,
      createElement:tag=>tag==='dialog'?dialog:tag==='canvas'?{
        getContext:()=>({drawImage:(...args)=>copiedCanvases.push(args)}),
        toDataURL:()=> 'data:image/png;base64,Y2FyZA=='
      }:{click(){downloads.push(this.download);},remove(){}},
      dispatchEvent(event){squareEvents.push(event);if(square)event.preventDefault();return !event.defaultPrevented;},
      body:{append(){}}
    },
    navigator:{canShare:()=>files,share:async data=>{shares.push(data);}},
    Image:class{
      naturalWidth=720;
      naturalHeight=720;
      set src(_){queueMicrotask(()=>this.onload());}
    }
  };
  for(const name of names)Object.defineProperty(globalThis,name,{value:globals[name],configurable:true});
  return {
    ...art,dialog,controls,groups,downloads,shares,squareEvents,copiedCanvases,
    click(group,key){dialog.trigger('click',{target:{closest:()=>groups[group][key]}});}
  };
}

test('the card recommends a palette from the actual Korean or English classification',()=>{
  const examples={
    wealth:['길몽 · 재물운','A dream of prosperity'],
    success:['성취운','Achievement'],
    love:['길몽 · 인연','Relationships'],
    growth:['변화 · 성장','New beginnings'],
    calm:['평온','Calm and healing'],
    caution:['주의 · 재물운','Caution or anxiety']
  };
  for(const [theme,types] of Object.entries(examples)){
    for(const type of types)assert.equal(recommendCardTheme(type),theme);
  }
  assert.equal(recommendCardTheme(''), 'success');
});

test('each of the eighteen palette and aspect combinations keeps long reading content inside the card',()=>{
  const {canvas,draws,clear}=mockCanvas();
  for(const [id,theme] of Object.entries(cardThemes)){
    for(const height of [1080,1350,1920]){
      clear();
      drawCard(canvas,height,{title:'꿈의 장면 '.repeat(70),type:'길몽 · 재물운',summary:'요약 '.repeat(350),
        date:'2026. 12. 7.'},{label:'오늘의 꿈 카드',brand:'몽몽이'},
      {naturalWidth:720,naturalHeight:720},{...theme,id});
      assert.equal(canvas.width,1080);
      assert.equal(canvas.height,height);
      assert.ok(draws().some(entry=>entry.value==='길몽 · 재물운'));
      assert.ok(draws().some(entry=>entry.value==='mongmongai.com'));
      const footer=draws().find(entry=>entry.value==='mongmongai.com');
      assert.ok(draws().filter(entry=>entry.value.includes('요약')).every(entry=>entry.y<footer.y-20));
      if(height===1920)assert.ok(draws().every(entry=>entry.y>=250&&entry.y<=1600));
    }
  }
});

test('studio previews the actual result immediately and exports only the selected PNG',async t=>{
  const ui=mockStudio(t);
  const clock=globalThis.setTimeout;
  t.mock.method(globalThis,'setTimeout',(callback,delay)=>clock(callback,Math.min(delay,30)));
  const result={title:'실제 해몽 제목',type:'길몽 · 재물운',summary:'실제 해몽 요약',language:'ko',
    createdAt:new Date(2026,11,7,12).getTime(),dream:'공유되지 않는 꿈 원문'};
  const events=[];
  openShareCard({language:'ko',result,onSave:format=>events.push(['save',format]),
    onShare:(format,channel)=>events.push(['share',format,channel])});
  await t.waitFor(()=>assert.equal(ui.controls['.share-card-save'].disabled,false));
  const original=ui.draws().map(entry=>entry.value);
  assert.ok(original.includes(result.title),JSON.stringify({original,status:ui.controls['[data-share-status]'].textContent}));
  assert.ok(original.includes(result.type));
  assert.ok(original.some(value=>value.includes('2026')&&value.includes('7')));
  assert.ok(original.includes(result.summary));
  assert.equal(ui.controls['[data-card-summary-toggle]'].attributes.get('aria-pressed'),'true');
  assert.ok(!original.includes(result.dream));
  assert.equal(ui.dialog.attributes.get('data-clarity-mask'),'true');
  assert.equal(ui.groups.cardTheme.wealth.attributes.get('aria-pressed'),'true');
  for(const platform of ['facebook','x','copy']){
    assert.ok(ui.dialog.innerHTML.includes(`data-share-action="${platform}"`));
  }
  assert.deepEqual(ui.dimensions.at(-1),[1080,1350]);

  ui.clear();
  ui.click('cardTheme','love');
  assert.equal(ui.groups.cardTheme.love.attributes.get('aria-pressed'),'true');
  assert.ok(ui.draws().some(entry=>entry.value===result.type));
  assert.ok(!ui.draws().some(entry=>entry.value==='사랑운'));
  assert.ok(ui.gradients.includes(cardThemes.love.glow));

  ui.clear();
  ui.click('cardLanguage','en');
  assert.ok(ui.draws().some(entry=>entry.value==='TODAY’S DREAM CARD'));
  assert.ok(ui.draws().some(entry=>entry.value===result.type));
  assert.ok(ui.draws().some(entry=>entry.value==='Dec 7, 2026'));
  assert.equal(ui.controls['[data-share-block]'].dataset.shareLanguage,'en');
  ui.clear();
  ui.controls['[data-card-summary-toggle]'].trigger('click');
  assert.ok(!ui.draws().some(entry=>entry.value===result.summary));

  ui.click('cardRatio','square');
  assert.equal(ui.canvas.height,1080);
  assert.equal(ui.canvas.dataset.cardAspect,'square');
  ui.click('cardRatio','story');
  assert.equal(ui.canvas.height,1920);
  assert.equal(ui.canvas.dataset.cardAspect,'story');
  assert.equal(ui.controls['.share-card-save'].disabled,true);
  await t.waitFor(()=>assert.equal(ui.controls['.share-card-save'].disabled,false));
  assert.deepEqual(ui.dimensions.at(-1),[1080,1920]);
  await ui.controls['.share-card-save'].trigger('click');
  assert.deepEqual(ui.downloads,['mongmong-story.png']);
  await ui.controls['[data-card-instagram]'].trigger('click');
  assert.deepEqual(Object.keys(ui.shares[0]),['files']);
  assert.equal(ui.shares[0].files[0].type,'image/png');
  for(const platform of ['threads','kakao']){
    await ui.controls[`[data-card-${platform}]`].trigger('click');
    assert.deepEqual(ui.shares.at(-1),ui.shares[0]);
  }
  const png=new DataView(await ui.shares[0].files[0].arrayBuffer());
  assert.deepEqual([png.getUint32(16),png.getUint32(20)],[1080,1920]);
  assert.equal(ui.shares[0].files[0].name,'mongmong-story.png');
  assert.deepEqual(events,[['save','story'],['share','story','instagram'],['share','story','threads'],['share','story','kakao']]);
  ui.controls['[data-card-more]'].trigger('click');
  assert.equal(ui.controls['.share-card-more'].hidden,false);
});

test('without native files, show manual upload instructions and prepare the Kakao preview only on request',async t=>{
  const ui=mockStudio(t,{files:false});
  const prepared=[];
  let sent=0;
  openShareCard({language:'en',result:{title:'Actual dream',type:'Reflection'},
    prepareKakaoPreview:async (...args)=>{prepared.push(args);return ()=>{sent++;};}});
  await pause(125);
  for(const selector of ['[data-card-instagram]','[data-card-threads]','.share-card-share']){
    await ui.controls[selector].trigger('click');
    assert.match(ui.controls['[data-share-status]'].textContent,/Save the image/);
  }
  await ui.controls['[data-card-kakao]'].trigger('click');
  assert.equal(ui.controls['[data-card-kakao-fallback]'].hidden,false);
  assert.equal(prepared.length,0);
  await ui.controls['[data-card-kakao-preview]'].trigger('click');
  assert.equal(prepared.length,1);
  assert.equal(prepared[0][0].type,'image/png');
  assert.deepEqual(prepared[0].slice(1),['en',{width:1080,height:1350}]);
  assert.equal(sent,0);
  await ui.controls['[data-card-kakao-preview]'].trigger('click');
  assert.equal(sent,1);
  assert.deepEqual(ui.shares,[]);
});

test('a failed native file share offers saving and manual upload',async t=>{
  const ui=mockStudio(t);
  navigator.share=async()=>{throw new DOMException('Failed','NotAllowedError');};
  openShareCard({language:'en',result:{title:'Actual dream'}});
  await pause(125);
  await ui.controls['[data-card-threads]'].trigger('click');
  assert.match(ui.controls['[data-share-status]'].textContent,/Save the image/);
});

test('the editor applies all three dimensions to the actual canvas and file export',async t=>{
  const ui=mockStudio(t);
  openShareCard({language:'en',result:{title:'A distinct dream',type:'Reflection'}});
  for(const [aspect,height] of [['square',1080],['feed',1350],['story',1920]]){
    await pause(100);
    ui.click('cardRatio',aspect);
    assert.equal(ui.canvas.dataset.cardAspect,aspect);
    assert.deepEqual([ui.canvas.width,ui.canvas.height],[1080,height]);
    await pause(100);
    await ui.controls['.share-card-share'].trigger('click');
    const file=ui.shares.at(-1).files[0];
    const png=new DataView(await file.arrayBuffer());
    assert.equal(file.name,'mongmong-'+aspect+'.png');
    assert.deepEqual([png.getUint32(16),png.getUint32(20)],[1080,height]);
  }
});

test('a revealed number set can be included, independently of aspect ratio or summary',async t=>{
  const ui=mockStudio(t,{exposeLuckyToggle:true});
  const lucky={game:'powerball',numbers:[5,14,22,31,69],special:25};
  openShareCard({language:'ko',result:{title:'공유 제목',type:'표시될 해몽 분류',summary:'선택 가능한 요약',lucky}});
  await pause(95);
  assert.match(ui.dialog.innerHTML,/행운 번호 포함/);
  const toggle=ui.controls['[data-card-lucky-toggle]'];
  assert.equal(toggle.attributes.get('aria-pressed'),'true');
  assert.ok(ui.draws().some(entry=>entry.value==='69'));
  for(const aspect of ['square','feed','story']){
    ui.clear();
    ui.click('cardRatio',aspect);
    const drawn=ui.draws();
    const footer=drawn.find(entry=>entry.value==='mongmongai.com').y;
    for(const number of [...lucky.numbers,lucky.special]){
      assert.ok(drawn.some(entry=>entry.value===String(number) && entry.y<footer-30));
    }
    assert.ok(drawn.some(entry=>entry.value==='표시될 해몽 분류'));
    assert.ok(drawn.some(entry=>entry.value==='꿈에서 떠올린 행운번호예요. 실제 당첨을 예측하지 않아요.'));
    assert.ok(drawn.some(entry=>entry.value==='선택 가능한 요약'));
  }
  ui.clear();
  toggle.trigger('click');
  assert.ok(!ui.draws().some(entry=>entry.value==='69'));
  assert.ok(ui.draws().some(entry=>entry.value==='선택 가능한 요약'));
  toggle.trigger('click');
  ui.clear();
  ui.controls['[data-card-summary-toggle]'].trigger('click');
  assert.ok(ui.draws().some(entry=>entry.value==='69'));
  assert.ok(!ui.draws().some(entry=>entry.value==='선택 가능한 요약'));
});

test('the number option is absent without a reveal or when the numbers are invalid',async t=>{
  const ui=mockStudio(t);
  for(const lucky of [undefined,{game:'lotto645',numbers:[1,1,2,3,4,5],special:null}]){
    openShareCard({language:'en',result:{title:'A dream',lucky}});
    await pause(95);
    assert.doesNotMatch(ui.dialog.innerHTML,/data-card-lucky-toggle/);
    ui.dialog.trigger('close');
  }
});


test('Dream Square has a visible bilingual action that hands off the current canvas without a download',async t=>{
  const ui=mockStudio(t,{square:true});
  const result={title:'A dream under the moon',summary:'A quiet dream'};
  for(const [language,label] of [['ko','꿈 광장에 올리기'],['en','Post to Dream Square']]){
    openShareCard({language,result});
    await pause(125);
    const html=ui.dialog.innerHTML;
    assert.ok(html.includes(label));
    assert.ok(html.indexOf('data-card-square')<html.indexOf('id="card-more-actions"'));
    const renders=ui.dimensions.length;
    await ui.controls['[data-card-square]'].trigger('click');
    assert.deepEqual(ui.copiedCanvases.at(-1),[ui.canvas,0,0,1080,1350]);
    assert.equal(ui.dimensions.length,renders);
    assert.equal(ui.squareEvents.at(-1).type,'mongmong:square-card');
    assert.equal(ui.squareEvents.at(-1).detail.image,'Y2FyZA==');
    assert.equal(ui.dialog.open,false);
  }
  assert.deepEqual(ui.downloads,[]);
  assert.deepEqual(ui.shares,[]);
});
