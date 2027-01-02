const menu=document.querySelector('.navigation-more');
if(menu){
 const desktop=window.matchMedia('(min-width:1056px)');
 const syncMenu=()=>{menu.open=desktop.matches;};
 syncMenu();desktop.addEventListener('change',syncMenu);
 document.addEventListener('click',event=>{if(!desktop.matches&&!menu.contains(event.target))menu.open=false;});
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!desktop.matches&&menu.open){menu.open=false;menu.querySelector('summary')?.focus();}
 });
}
