const pages=['home','dictionary','hall','info'];
const aliases={result:'home',lottery:'hall'};
const exclusions=[
  'a', 'button', 'input', 'textarea', 'select', 'label', 'summary', 'dialog',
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
  let gesture;
  let animation;

  function start(event) {
    gesture=null;
    if (!mobile.matches || event.touches.length!==1) return;
    const view=getView();
    const index=pages.indexOf(aliases[view]??view);
    const touch=event.touches[0];
    // Reserve the edges for native back/forward gestures.
    if (index<0 || touch.clientX<24 || touch.clientX>document.documentElement.clientWidth-24 ||
        blocksSwipe(event.target,root)) return;
    gesture={view,index,id:touch.identifier,x:touch.clientX,y:touch.clientY,scroll:window.scrollY};
  }

  function move(event) {
    if (!gesture) return;
    if (event.touches.length!==1) {
      gesture=null;
      return;
    }
    const touch=event.touches[0];
    const dx=Math.abs(touch.clientX-gesture.x);
    const dy=Math.abs(touch.clientY-gesture.y);
    if ((dy>12 && dy>dx*0.75) || Math.abs(window.scrollY-gesture.scroll)>6) {
      gesture=null;
      return;
    }
    // Claim horizontal movement before the browser cancels the touch stream.
    if (dx>=12 && dx>dy*1.4 && event.cancelable) event.preventDefault();
  }

  function end(event) {
    const start=gesture;
    gesture=null;
    if (!start || !mobile.matches || event.touches.length || getView()!==start.view ||
        Math.abs(window.scrollY-start.scroll)>6) return;
    const touch=event.changedTouches[0];
    if (touch.identifier!==start.id) return;
    const dx=touch.clientX-start.x;
    const dy=touch.clientY-start.y;
    if (Math.abs(dx)<58 || Math.abs(dx)<Math.abs(dy)*1.6) return;
    const direction=dx<0 ? 1 : -1;
    const page=pages[start.index+direction];
    if (!page) return;
    animation?.cancel();
    navigate(page==='home' ? getDreamView() : page);
    if (!reducedMotion.matches) {
      animation=root.animate?.([
        {transform:`translateX(${direction*42}px)`,opacity:0.65},
        {transform:'translateX(0)',opacity:1}
      ],{duration:270,easing:'cubic-bezier(0.22, 1, 0.36, 1)'});
    }
  }

  root.addEventListener('touchstart',start,{passive:true});
  root.addEventListener('touchmove',move,{passive:false});
  root.addEventListener('touchend',end,{passive:true});
  root.addEventListener('touchcancel',()=>{gesture=null;},{passive:true});
  window.addEventListener('hashchange',()=>animation?.cancel());
}
