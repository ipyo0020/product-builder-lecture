const pages=['home','dictionary','hall','dream-square'];
const aliases={result:'home',lottery:'hall'};
const exclusions=[
  'a', 'button', 'input', 'textarea', 'select', 'label', 'summary', 'form', 'dialog',
  '[contenteditable]', '[role="slider"]', '[role="spinbutton"]',
  '[aria-roledescription="carousel"]', '[data-no-page-swipe]'
].join(',');

function blocksSwipe(target,root) {
  if (target.closest(exclusions)) return true;
  for (let element=target;element && element!==root;element=element.parentElement) {
    if (element.scrollWidth>element.clientWidth &&
        /^(auto|scroll)$/.test(getComputedStyle(element).overflowX)) return true;
  }
  return Boolean(window.getSelection()?.toString());
}

export function installPageSwipe(root,{getView,getDreamView,navigate}) {
  const mobile=window.matchMedia('(max-width: 850px) and (pointer: coarse)');
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const scrollPositions=new Map();
  let gesture;
  let animation;

  function slide(from,duration,opacity=1) {
    animation?.cancel();
    root.style.transform='';
    if (!from || reducedMotion.matches) return;
    animation=root.animate?.([
      {transform:`translateX(${from}px)`,opacity},
      {transform:'translateX(0)',opacity:1}
    ],{duration,easing:'cubic-bezier(0.22, 1, 0.36, 1)'});
  }

  function cancel() {
    const offset=gesture?.offset;
    gesture=null;
    if (offset) slide(offset,190);
  }

  function start(event) {
    cancel();
    if (!mobile.matches || event.touches.length!==1) return;
    const view=getView();
    const index=pages.indexOf(aliases[view]??view);
    const touch=event.touches[0];
    // Reserve the edges for native back/forward gestures.
    if (index<0 || touch.clientX<24 || touch.clientX>document.documentElement.clientWidth-24 ||
        blocksSwipe(event.target,root)) return;
    gesture={view,index,id:touch.identifier,x:touch.clientX,y:touch.clientY,scroll:window.scrollY,offset:0,dragging:false};
  }

  function move(event) {
    if (!gesture) return;
    if (event.touches.length!==1) {
      cancel();
      return;
    }
    const touch=event.touches[0];
    const delta=touch.clientX-gesture.x;
    const dx=Math.abs(delta);
    const dy=Math.abs(touch.clientY-gesture.y);
    if ((dy>12 && dy>dx*0.75) || Math.abs(window.scrollY-gesture.scroll)>6) {
      cancel();
      return;
    }
    if (!gesture.dragging && (dx<12 || dx<=dy*1.4)) return;
    gesture.dragging=true;
    // Claim horizontal movement before the browser cancels the touch stream.
    if (event.cancelable) event.preventDefault();
    if (reducedMotion.matches) return;
    const direction=delta<0 ? 1 : -1;
    const limit=root.clientWidth*0.32;
    gesture.offset=Math.sign(delta)*Math.min(limit,dx*(pages[gesture.index+direction] ? 0.64 : 0.18));
    animation?.cancel();
    root.style.transform=`translateX(${gesture.offset}px)`;
  }

  function end(event) {
    const start=gesture;
    if (!start) return;
    if (!mobile.matches || event.touches.length || getView()!==start.view ||
        Math.abs(window.scrollY-start.scroll)>6) return cancel();
    const touch=event.changedTouches[0];
    const dx=touch.clientX-start.x;
    const dy=touch.clientY-start.y;
    if (touch.identifier!==start.id || Math.abs(dx)<58 || Math.abs(dx)<Math.abs(dy)*1.6) return cancel();
    const direction=dx<0 ? 1 : -1;
    const page=pages[start.index+direction];
    if (!page) return cancel();

    gesture=null;
    animation?.cancel();
    root.style.transform='';
    const view=page==='home' ? getDreamView() : page;
    const position=window.scrollY;
    scrollPositions.set(start.view,position);
    navigate(view,{swipeScroll:scrollPositions.get(view)??position});
    const remaining=Math.max(36,Math.min(120,(root.clientWidth-Math.abs(dx))*0.32));
    slide(direction*remaining,250,0.78);
  }

  root.addEventListener('touchstart',start,{passive:true});
  root.addEventListener('touchmove',move,{passive:false});
  root.addEventListener('touchend',end,{passive:true});
  root.addEventListener('touchcancel',cancel,{passive:true});
  window.addEventListener('hashchange',()=>{
    gesture=null;
    slide(0,0);
  });
}
