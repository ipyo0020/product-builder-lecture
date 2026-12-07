const labels={
  ko:{title:'꿈 광장 검수',approve:'승인',hide:'숨기기',delete:'삭제',image:'첨부 보기',empty:'검수할 댓글이 없어요.',reports:'신고',confirm:'댓글을 삭제할까요?'},
  en:{title:'Review Dream Square',approve:'Approve',hide:'Hide',delete:'Delete',image:'View attachment',empty:'No comments to review.',reports:'Reports',confirm:'Delete this comment?'}
};

async function reviewRequest(secret,action,id) {
  const url='/api/security/dream-square'+(action==='image'?'?image='+encodeURIComponent(id):'');
  const response=await fetch(url,{
    method:['approve','hide','delete'].includes(action)?'POST':'GET',
    headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json'},
    body:['approve','hide','delete'].includes(action)?JSON.stringify({action,id}):undefined,
    signal:AbortSignal.timeout(8500)
  });
  if(!response.ok)throw Error('unavailable');
  return response;
}

export function squareReviewLabel(){
  return (labels[document.documentElement.lang]??labels.en).title;
}

export async function reviewSquare(container,secret,errorMessage) {
  const copy=labels[document.documentElement.lang]??labels.en;
  const {items}=await (await reviewRequest(secret,'list')).json();
  const create=(tag,text='')=>Object.assign(document.createElement(tag),{textContent:text});
  const buttons=(card,post,action)=>{
    const button=create('button',copy[action]);
    button.type='button';
    button.className='secondary';
    if(action==='approve' && post.image){button.dataset.squareApprove='';button.disabled=true;}
    button.addEventListener('click',async()=>{
      if(action==='delete'&&!confirm(copy.confirm))return;
      button.disabled=true;
      try{
        if(action==='image'){
          const data=await (await reviewRequest(secret,action,post.id)).blob();
          const url=URL.createObjectURL(data);
          const image=create('img');
          image.alt=copy.image;
          image.style.maxWidth='min(100%, 360px)';
          image.addEventListener('load',()=>{
            URL.revokeObjectURL(url);
            card.querySelector('[data-square-approve]').disabled=false;
          },{once:true});
          image.addEventListener('error',()=>URL.revokeObjectURL(url),{once:true});
          image.src=url;
          card.append(image);
          button.remove();
        }else{
          await reviewRequest(secret,action,post.id);
          await reviewSquare(container,secret,errorMessage);
        }
      }catch{
        container.prepend(create('p',errorMessage));
      }finally{button.disabled=false;}
    });
    return button;
  };
  container.replaceChildren(...(items.length?items.map(post=>{
    const card=create('article');
    card.className='square-card';
    card.append(create('strong',post.nickname+' · '+post.lang+' · '+post.status),
      create('p',post.body),create('small',copy.reports+' '+post.reports));
    const actions=create('div');
    actions.className='square-actions';
    for(const action of [...(post.image?['image']:[]),'approve','hide','delete'])actions.append(buttons(card,post,action));
    card.append(actions);
    return card;
  }):[create('p',copy.empty)]));
}
