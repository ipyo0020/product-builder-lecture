import assert from 'node:assert/strict';
import {test} from 'node:test';
import {setTimeout as pause} from 'node:timers/promises';

import {openShareCard} from '../app/share-card.js';

class Control {
  listeners = new Map();
  value = '';

  addEventListener(name, callback) {
    this.listeners.set(name, callback);
  }

  async trigger(name) {
    return this.listeners.get(name)?.();
  }
}

function browserFixture() {
  const aspect = Object.assign(new Control(), {value:'square'});
  const save = new Control();
  const share = new Control();
  const insert = new Control();
  const erase = new Control();
  const inputs = [
    ['title', 72], ['type', 28], ['summary', 240]
  ].map(([key,maxLength])=>Object.assign(new Control(), {dataset:{cardField:key},maxLength}));
  const visibility = ['title','type','summary'].map(key=>Object.assign(new Control(),{
    dataset:{cardInclude:key},checked:true
  }));
  const attributes = new Map();
  let drawn = [];
  let draws = [];
  const gradient = {addColorStop(){}};
  const context = {
    createLinearGradient:()=>gradient,createRadialGradient:()=>gradient,
    fillRect(){},strokeRect(){},beginPath(){},moveTo(){},quadraticCurveTo(){},fill(){},
    arc(){},stroke(){},drawImage(){},
    measureText:value=>({width:value.length*20}),
    fillText(value,_x,y){drawn.push(value); draws.push({value,y});}
  };
  const dimensions = [];
  const canvas = {
    getContext:()=>context,
    toBlob(callback) {
      dimensions.push([this.width,this.height]);
      callback(new Blob(['mock PNG'], {type:'image/png'}));
    }
  };
  const controls = {
    '[data-card-size]':aspect, '.share-card-save':save, '.share-card-share':share,
    '[data-card-insert]':insert, '[data-card-erase]':erase, canvas, '.share-card-status':{}
  };
  const dialog = Object.assign(new Control(), {
    setAttribute:(name,value)=>attributes.set(name,value), querySelector:selector=>controls[selector],
    querySelectorAll:selector=>selector === '[data-card-field]' ? inputs : visibility,
    showModal(){this.open=true;},
    remove(){this.open=false;}
  });
  const downloads = [];
  const shares = [];
  return {
    visibility,attributes,inputs,aspect,save,share,insert,erase,dimensions,downloads,shares,dialog,
    clearDrawing(){drawn=[]; draws=[];},
    drawn:()=>drawn,draws:()=>draws,
    globals:{
      document:{
        querySelector:()=>undefined,
        createElement:tag=>tag==='dialog'?dialog:{click(){downloads.push(this.download);},remove(){}},
        body:{append(){}}
      },
      navigator:{canShare:options=>options.files.length===1,share:async data=>{shares.push(data);}},
      Image:class {
        naturalWidth = 720;
        naturalHeight = 720;
        set src(_) { queueMicrotask(this.onload); }
      }
    }
  };
}

test('share cards preview generic wording by default and export the selected PNG dimensions',async t=>{
  const ui = browserFixture();
  for (const [name,value] of Object.entries(ui.globals)) {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>{
      if (descriptor) Object.defineProperty(globalThis,name,descriptor);
      else delete globalThis[name];
    });
  }
  // Retain the real preview delay and skip the download URL cleanup delay in this fixture.
  const schedule = globalThis.setTimeout;
  t.mock.method(globalThis,'setTimeout',(callback,delay)=>schedule(callback,Math.min(delay,70)));
  const options = {
    language:'ko',instagram:true,
    result:{title:'선택한 제목',type:'선택한 유형',summary:'선택한 요약',dream:'꿈 원문'},
    onSave:aspect=>events.push(['save',aspect]),onShare:aspect=>events.push(['share',aspect])
  };
  const events = [];
  openShareCard(options);
  assert.equal(ui.attributes.get('data-clarity-mask'),'true');
  await pause(120);
  assert.ok(ui.drawn().includes('당신의 꿈에는 어떤 이야기가 숨어 있을까요?'));
  assert.ok(!ui.drawn().includes(options.result.title));
  assert.deepEqual(ui.dimensions,[[1080,1080]]);

  ui.clearDrawing();
  await ui.insert.trigger('click');
  await pause(120);
  assert.ok(ui.drawn().includes(options.result.title));
  assert.ok(ui.drawn().includes(options.result.type));
  assert.ok(ui.drawn().includes(options.result.summary));
  assert.ok(!ui.drawn().includes(options.result.dream));

  ui.clearDrawing();
  const beforeChanges = ui.dimensions.length;
  ui.visibility[2].checked=false;
  await ui.visibility[2].trigger('change');
  await ui.visibility[1].trigger('change');
  await pause(120);
  assert.ok(!ui.drawn().includes(options.result.summary));
  assert.ok(ui.drawn().includes(options.result.title));
  assert.equal(ui.dimensions.length,beforeChanges+1);

  ui.visibility[2].checked=true;
  ui.clearDrawing();
  for (const input of ui.inputs) {
    input.value='꿈'.repeat(input.maxLength);
    await input.trigger('input');
  }
  await pause(120);
  const footer=ui.draws().find(entry=>entry.value==='mongmongai.com');
  assert.ok(ui.draws().filter(entry=>entry.value.includes('꿈')).every(entry=>entry.y<footer.y-40));

  ui.aspect.value='feed';
  await ui.aspect.trigger('change');
  await pause(120);
  assert.deepEqual(ui.dimensions.at(-1),[1080,1350]);
  await ui.save.trigger('click');
  assert.deepEqual(ui.downloads,['mongmong-feed.png']);

  ui.aspect.value='story';
  await ui.aspect.trigger('change');
  await pause(120);
  assert.deepEqual(ui.dimensions.at(-1),[1080,1920]);
  await ui.share.trigger('click');
  assert.deepEqual(Object.keys(ui.shares[0]),['files']);
  assert.equal(ui.shares[0].files[0].name,'mongmong-story.png');
  assert.equal(ui.shares[0].files[0].type,'image/png');
  assert.deepEqual(events,[['save','feed'],['share','story']]);
});
