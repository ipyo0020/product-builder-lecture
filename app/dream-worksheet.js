// Nothing is persisted or transmitted. Only an explicit click copies or prints the fields.
const notes=[...document.querySelectorAll('.worksheet-step textarea')];
const copy=document.querySelector('#worksheet-copy');
const print=document.querySelector('#worksheet-print');
const status=document.querySelector('#worksheet-status');
const ko=document.documentElement.lang==='ko';
const noteText=()=>notes.map(note=>document.querySelector('label[for="'+note.id+'"]').textContent+'\n'+(note.value.trim()||'—')).join('\n\n');
if(copy && print && status){
  copy.hidden=false;print.hidden=false;
  copy.addEventListener('click',async()=>{
    if(!notes.some(note=>note.value.trim())){status.textContent=ko?'먼저 메모를 작성해 주세요.':'Write a note first.';return;}
    try{await navigator.clipboard.writeText(noteText());status.textContent=ko?'메모를 복사했어요.':'Notes copied.';}
    catch{status.textContent=ko?'복사할 수 없어요. 각 칸의 텍스트를 직접 선택해 복사해 주세요.':'Could not copy. Select and copy the text in each field manually.';}
  });
  print.addEventListener('click',()=>window.print());
  for(const note of notes){
    const output=document.createElement('div');output.className='worksheet-print-note';output.setAttribute('aria-hidden','true');
    function update(){output.textContent=note.value.trim()||'\u00a0\n\u00a0\n\u00a0';}
    note.after(output);update();note.addEventListener('input',update);
  }
}
