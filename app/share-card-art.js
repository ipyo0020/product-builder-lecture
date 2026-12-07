const width = 1080;
const serif = '"Noto Serif KR", "AppleMyungjo", Georgia, serif';
const sans = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';

function wrap(ctx, text, maxWidth) {
  const lines = [];
  for (const paragraph of text.split(/\n/)) {
    let line = '';
    for (const word of paragraph.trim().match(/\s+|[^\s]+/gu) ?? []) {
      if (ctx.measureText(line + word).width <= maxWidth) {
        line += word;
        continue;
      }
      if (line) lines.push(line.trimEnd());
      line = '';
      for (const character of word.trimStart()) {
        if (line && ctx.measureText(line + character).width > maxWidth) {
          lines.push(line);
          line = '';
        }
        line += character;
      }
    }
    lines.push(line.trim());
  }
  return lines;
}

function textBlock(ctx, text, x, y, {maxWidth,size,minSize=size,maxLines=1,weight=500,font=sans,color}) {
  if (!text) return y;
  let lines;
  let fontSize=size;
  for (;;) {
    ctx.font=`${weight} ${fontSize}px ${font}`;
    lines=wrap(ctx,text,maxWidth);
    if (lines.length<=maxLines || fontSize===minSize) break;
    fontSize=Math.max(minSize,fontSize-2);
  }
  if (lines.length>maxLines) {
    lines=lines.slice(0,maxLines);
    const last=Array.from(lines.at(-1).trimEnd());
    while (last.length && ctx.measureText(last.join('')+'…').width>maxWidth) last.pop();
    lines[maxLines-1]=last.join('')+'…';
  }
  const lineHeight=Math.ceil(fontSize*1.3);
  ctx.fillStyle=color;
  lines.forEach((line,index)=>ctx.fillText(line,x,y+index*lineHeight));
  return y+lines.length*lineHeight;
}

function roundedRect(ctx,x,y,w,h,r) {
  ctx.beginPath();
  ctx.moveTo(x+r,y);
  ctx.lineTo(x+w-r,y);
  ctx.quadraticCurveTo(x+w,y,x+w,y+r);
  ctx.lineTo(x+w,y+h-r);
  ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
  ctx.lineTo(x+r,y+h);
  ctx.quadraticCurveTo(x,y+h,x,y+h-r);
  ctx.lineTo(x,y+r);
  ctx.quadraticCurveTo(x,y,x+r,y);
}

function sparkle(ctx,x,y,size) {
  ctx.beginPath();
  ctx.moveTo(x,y-size);
  ctx.quadraticCurveTo(x+2,y-2,x+size,y);
  ctx.quadraticCurveTo(x+2,y+2,x,y+size);
  ctx.quadraticCurveTo(x-2,y+2,x-size,y);
  ctx.quadraticCurveTo(x-2,y-2,x,y-size);
  ctx.fill();
}

function ornament(ctx,type,x,y,size) {
  ctx.beginPath();
  if (type==='coins') {
    ctx.arc(x,y,size*.68,0,Math.PI*2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x,y,size*.45,0,Math.PI*2);
    ctx.stroke();
    return;
  }
  if (type==='petals' || type==='leaves') {
    ctx.moveTo(x-size*.65,y+size*.4);
    ctx.quadraticCurveTo(x-size*.4,y-size,x+size*.78,y-size*.55);
    ctx.quadraticCurveTo(x+size*.68,y+size*.45,x-size*.65,y+size*.4);
    ctx.fill();
    return;
  }
  if (type==='moon') {
    ctx.moveTo(x+size*.3,y-size);
    ctx.quadraticCurveTo(x-size*1.3,y-size*.65,x-size*.65,y+size*.6);
    ctx.quadraticCurveTo(x-size*.15,y+size,x+size*.7,y+size*.44);
    ctx.quadraticCurveTo(x-size*.55,y+size*.35,x+size*.3,y-size);
    ctx.fill();
    return;
  }
  sparkle(ctx,x,y,size);
}

function drawHero(ctx,mascot,theme,y,height) {
  const x=78;
  const w=width-x*2;
  const center=width/2;
  const sky=ctx.createLinearGradient(x,y,x+w,y+height);
  sky.addColorStop(0,'#090b1b');
  sky.addColorStop(.62,theme.background);
  sky.addColorStop(1,'#090b1b');
  roundedRect(ctx,x,y,w,height,28);
  ctx.fillStyle=sky;
  ctx.fill();

  const halo=ctx.createRadialGradient(center,y+height*.52,16,center,y+height*.52,height*.6);
  halo.addColorStop(0,theme.glow);
  halo.addColorStop(1,'transparent');
  roundedRect(ctx,x,y,w,height,28);
  ctx.fillStyle=halo;
  ctx.fill();

  ctx.fillStyle=theme.light;
  for(let index=0;index<66;index++){
    const starX=x+34+(index*149.273)%(w-68);
    const starY=y+25+(index*121.417)%(height-50);
    ctx.globalAlpha=.25+(index%5)*.12;
    const size=1.8+(index%3)*.7;
    ctx.fillRect(starX,starY,size,size);
  }
  ctx.globalAlpha=1;

  ctx.strokeStyle=theme.accent;
  ctx.lineWidth=2;
  ctx.beginPath();
  ctx.arc(center,y+height*.52,height*.36,0,Math.PI*2);
  ctx.globalAlpha=.46;
  ctx.stroke();
  ctx.globalAlpha=1;

  const imageSize=height*.79;
  const scale=Math.min(imageSize/mascot.naturalWidth,imageSize/mascot.naturalHeight);
  const imageWidth=mascot.naturalWidth*scale;
  const imageHeight=mascot.naturalHeight*scale;
  ctx.drawImage(mascot,center-imageWidth/2,y+height*.52-imageHeight/2,imageWidth,imageHeight);

  ctx.fillStyle=theme.accent;
  ctx.strokeStyle=theme.light;
  ctx.lineWidth=2.6;
  [[.20,.34,21],[.78,.55,27],[.71,.23,13]].forEach(([left,top,size])=>{
    ornament(ctx,theme.decoration,x+w*left,y+height*top,size);
  });
  ctx.fillStyle=theme.light;
  sparkle(ctx,x+w*.28,y+height*.67,13);
  sparkle(ctx,x+w*.86,y+height*.29,9);

  roundedRect(ctx,x,y,w,height,28);
  ctx.strokeStyle=theme.accent;
  ctx.lineWidth=2;
  ctx.stroke();
}

// The colors mirror .lotto-range-* and .lotto-bonus in the existing result.
const lottoColors=['#e59400','#0064c9','#d7254b','#6d7282','#22863f'];
function drawLuckyBalls(ctx,lucky,label,top){
  const balls=lucky.special===null?lucky.numbers:[...lucky.numbers,lucky.special];
  const center=width/2;
  textBlock(ctx,label,center,top,{maxWidth:560,size:24,weight:650,color:'#ffdfa9'});
  const start=center-(balls.length-1)*43;
  const y=top+72;
  balls.forEach((number,index)=>{
    const x=start+index*86;
    const special=index===lucky.numbers.length;
    const range=lucky.game==='lotto645'?Math.floor((number-1)/10):-1;
    if(special) ctx.fillStyle='#392b27';
    else if(range>=0) ctx.fillStyle=lottoColors[range];
    else {
      const gradient=ctx.createRadialGradient(x-9,y-14,0,x,y,29);
      gradient.addColorStop(0,'#563d82');
      gradient.addColorStop(1,'#231838');
      ctx.fillStyle=gradient;
    }
    ctx.strokeStyle=special?'#c69b63':'#a98ac8';
    ctx.lineWidth=1.5;
    ctx.beginPath();
    ctx.arc(x,y,29,0,Math.PI*2);
    ctx.fill();
    ctx.stroke();
    textBlock(ctx,String(number),x,y-16,{
      maxWidth:58,size:25,weight:750,color:special?'#ffdfa9':range===0?'#211400':'#fff'
    });
  });
}

export function drawCard(canvas,height,wording,locale,mascot,theme) {
  canvas.width=width;
  canvas.height=height;
  const ctx=canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is unavailable');

  const story=height===1920;
  const top=story?256:66;
  const bottom=story?1590:height-66;
  const gradient=ctx.createLinearGradient(0,0,width,height);
  gradient.addColorStop(0,theme.background);
  gradient.addColorStop(.58,'#151328');
  gradient.addColorStop(1,'#090b18');
  ctx.fillStyle=gradient;
  ctx.fillRect(0,0,width,height);

  ctx.strokeStyle=theme.accent;
  ctx.lineWidth=2;
  roundedRect(ctx,29,29,width-58,height-58,38);
  ctx.stroke();
  ctx.lineWidth=1;
  ctx.globalAlpha=.46;
  roundedRect(ctx,46,46,width-92,height-92,26);
  ctx.stroke();
  ctx.globalAlpha=1;

  ctx.textBaseline='top';
  ctx.textAlign='left';
  textBlock(ctx,locale.label,78,top,{maxWidth:500,size:30,weight:650,color:theme.light});
  ctx.textAlign='right';
  textBlock(ctx,wording.date,width-78,top,{maxWidth:320,size:25,minSize:21,color:theme.muted});

  const heroTop=top+63;
  const heroHeight=Math.round((bottom-top)*.41);
  drawHero(ctx,mascot,theme,heroTop,heroHeight);

  const center=width/2;
  ctx.textAlign='center';
  let y=heroTop+heroHeight+25;
  if (wording.type) {
    roundedRect(ctx,196,y,width-392,50,25);
    ctx.fillStyle=theme.background;
    ctx.fill();
    ctx.strokeStyle=theme.accent;
    ctx.lineWidth=1.75;
    ctx.stroke();
    textBlock(ctx,wording.type,center,y+9,{maxWidth:642,size:28,minSize:22,weight:650,color:theme.light});
    y+=66;
  }

  if (wording.title) {
    y=textBlock(ctx,wording.title,center,y,{
      maxWidth:880,size:65,minSize:42,maxLines:2,weight:700,font:serif,color:'#fcf7ff'
    })+15;
  }
  const footerY=bottom-31;
  const luckyTop=footerY-163;
  const summaryEnd=wording.lucky?luckyTop-14:footerY-23;
  if (wording.summary && y+31<summaryEnd) {
    const maxLines=Math.min(7,Math.max(1,Math.floor((summaryEnd-y)/38)));
    textBlock(ctx,wording.summary,center,y,{
      maxWidth:830,size:29,minSize:23,maxLines,color:'#ebe6f4'
    });
  }

  if (wording.lucky) {
    drawLuckyBalls(ctx,wording.lucky,locale.lucky,luckyTop);
    textBlock(ctx,locale.luckyDisclaimer,center,luckyTop+109,{
      maxWidth:890,size:22,minSize:17,maxLines:2,color:theme.muted
    });
  }

  ctx.fillStyle=theme.accent;
  ctx.globalAlpha=.62;
  ctx.fillRect(78,footerY-14,width-156,1.5);
  ctx.globalAlpha=1;
  ctx.textAlign='left';
  textBlock(ctx,locale.brand||'MONGMONG AI',78,footerY,{maxWidth:480,size:25,weight:650,color:theme.light});
  ctx.textAlign='right';
  textBlock(ctx,'mongmongai.com',width-78,footerY,{maxWidth:400,size:25,color:theme.muted});
}
