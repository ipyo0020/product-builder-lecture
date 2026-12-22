import {readFile,readdir} from 'node:fs/promises';
import {dictionaryCulture} from '../editorial/dictionary-culture.js';
import {interpretations} from '../app/locales/editorial.js';
import {symbolGuides} from '../app/locales/symbol-guides.js';

const directory=new URL('../editorial/batches/',import.meta.url);
const reasonsDirectory=new URL('../editorial/scene-reasons/',import.meta.url);
const cards={ko:new Map(),en:new Map()};
for(const file of (await readdir(directory)).filter(x=>/^(ko-\d\d|en)\.txt$/.test(x)).sort()){
  const lang=file.slice(0,2);
  const lines=(await readFile(new URL(file,directory),'utf8')).trim().split(/\r?\n/);
  const reasonLines=(await readFile(new URL(file,reasonsDirectory),'utf8')).trim().split(/\r?\n/);
  const reasons=new Map(reasonLines.map(line=>{
    const [slug,...explanations]=line.split('|');
    return [slug,explanations];
  }));
  if(lines.length!==reasonLines.length || reasons.size!==reasonLines.length)
    throw Error('Invalid scene explanations '+file);
  for(const line of lines){
    const [slug,lead,...pairs]=line.split('|');
    const explanations=reasons.get(slug);
    if(!explanations || explanations.length!==pairs.length)
      throw Error('Missing scene explanations '+slug);
    const scenes=pairs.map((pair,index)=>{
      const [title,body,...extra]=pair.split(':');
      if(!title || !body || extra.length) throw Error('Malformed scene '+line);
      const reason=explanations[index];
      if(!reason) throw Error('Missing explanation for '+slug+'/'+title);
      return [title,body+' '+reason];
    });
    if(cards[lang].has(slug)||!lead) throw Error('Invalid reading '+slug);
    cards[lang].set(slug,{lead,scenes});
  }
}

// Directly documented motifs only. Modern scene readings are separate editorial interpretations.
const customs={
 '대변을-보는-꿈':'배설물이 몸에 묻는 모습을 큰 행운에 빗댄 길몽 풀이가 있어요. 단순히 용변을 보는 것과는 다른 장면이며 재물이나 복권 당첨의 근거는 없어요.',
 '소변을-보는-꿈':'민속 기록에서 행운에 연결한 사례는 오줌을 뒤집어쓴 장면이에요. 화장실을 찾거나 줄 서서 기다리는 이야기에 그대로 적용되지는 않아요.',
 '거울':'옛 기록에는 거울이 깨지는 꿈을 부부의 이별과 연결한 흉몽 풀이가 있어요. 실제 관계의 미래를 판단하는 근거로 쓸 수는 없어요.',
 '집':'집을 수리하는 꿈에 좋은 일이 생긴다는 풀이를 붙인 반면 대들보가 부러지는 꿈은 불길하게 보았어요. 집이 온전해지는지 무너지는지가 옛 풀이를 가른 단서예요.',
 '달':'해와 달의 빛이 몸에 닿는 장면을 높은 벼슬과 연결한 옛 기록이 있어요. 달을 멀리 바라보는 장면과는 구분해요.',
 '돌아가신-분':'조상이 말을 건네거나 음식을 권하는 꿈을 길몽으로 보던 기록이 있어요. 말씀이 없었다고 반대로 흉몽이 되는 것은 아니에요.'
};
const birth={
  '반지':'한국의 태몽 기록에는 금반지가 나와요. 결혼을 약속하는 반지나 평소 끼는 장신구까지 모두 태몽으로 보지는 않아요.',
  '꽃':'꽃이 태몽의 소재로 전해져요. 선물로 받은 꽃이 기억난다면 당시에 가족이 어떤 소식을 기다렸는지도 함께 살펴볼 만해요.',
  '닭':'태몽에 등장하는 동물 중 수탉이 있어요. 새벽을 알리는 울음과 아이를 기다리며 해석한 수탉의 모습은 서로 다른 맥락이에요.',
  '별':'별을 태몽의 소재로 기록한 사례도 있어요. 밤하늘의 별을 본 것과 별이 떨어진 것을 같은 사건의 징조로 볼 수는 없어요.',
  '산':'산은 아이를 기다리던 가족들이 의미를 부여한 태몽 소재이기도 해요. 산행에 얽힌 길흉 풀이와는 전승 배경이 달라요.',
  '달':'태몽 기록에는 반달도 등장해요. 달의 모양에 붙인 옛 의미로 아이의 성별을 판단할 수는 없어요.',
  '태양':'한국의 태몽 이야기에서 해는 달이나 별처럼 가족이 아이의 탄생에 의미를 부여한 천체 중 하나예요.',
  dragon:'태몽 전승에서는 황룡과 흑룡을 따로 기록했어요. 색에 따른 구분은 당시의 믿음으로, 아이의 앞날과 성별을 알려 주지 않아요.',
  pig:'태몽 자료에는 돼지꿈을 길몽으로 여긴 사례도 있어요. 가족의 기쁜 기대가 담긴 이야기예요.',
  '호랑이':'태몽에 등장하는 동물 가운데 호랑이가 있어요. 힘 있는 동물에게 아이에 관한 기대를 담은 옛 문화로 읽을 수 있어요.',
  '새':'태몽 자료에는 새도 등장합니다. 어떤 새가 무슨 행동을 했는지 구체적으로 밝히는 길흉 풀이와는 구별돼요.'
};
const omitFolk=new Set(['시험','지각','추락','쫓기는-꿈','돈을-줍는-꿈','교통사고']);
function sourcesFor(slug,code,review){
  const ko=code==='ko';
  const notes=[];
  if(ko && customs[slug])notes.push(['folklore',customs[slug]]);
  else if(ko && review && !omitFolk.has(slug)){
    notes.push([review.source==='birth'?'birth':'folklore',review.tradition]);
  }else if(!ko && interpretations[slug]){
    notes.push([interpretations[slug].source,interpretations[slug].en[0]]);
  }else {
    const record=dictionaryCulture[slug];
    if(record?.[code] && slug!=='김치') notes.push([record.source,record[code]]);
  }
  if(ko && birth[slug] && !notes.some(([key])=>key.startsWith('birth'))){
    notes.push(['birthDreams',birth[slug]]);
  }
  return notes;
}

export function reading({code,slug,review,fullEdit,newEntry,escape,sourceLink}){
  const ko=code==='ko';
  const card=cards[code].get(slug);
  if(!card)throw Error('Missing second edition '+slug);
  const previous=review??fullEdit;
  // The final scenes in each batch and the established guides cover the more common readings.
  const established=previous?.scenes??symbolGuides[slug]?.[code]??[];
  const scenes=[...card.scenes.slice(2),...established,...card.scenes.slice(0,2)];
  if(scenes.length<4||scenes.length>6||new Set(scenes.map(([s])=>s)).size!==scenes.length)
    throw Error('Invalid scene count '+slug);
  const notes=sourcesFor(slug,code,review);
  const perspective=review?[review.feeling,review.mind]:
    fullEdit?[fullEdit.reflection]:newEntry?[newEntry.scene,newEntry.reflection]:[interpretations[slug]?.[code]?.[1]];
  const intro=previous?.intro??review?.lead;
  const meaning=ko && newEntry && !review ? newEntry.intro : '';
  const warning=['로또','복권에-당첨되는-꿈'].includes(slug)
    ? '<p>꿈과 행운번호는 실제 복권 당첨을 예측하거나 보장하지 않아요.</p>':'';
  return `<p class="symbol-lead">${escape(card.lead)}</p>
    ${intro || meaning ? `<p>${escape(intro||meaning)}</p>`:''}
    ${warning}
    ${notes.length?`<section class="folk"><h2>${ko?'전통 해몽과 민속 기록':'Korean folk traditions'}</h2>
      ${notes.map(([ref,note])=>`<p>${escape(note)}</p><small>${sourceLink(ref,code)}</small>`).join('')}</section>`:''}
    <section class="dream-scenarios"><h2>${ko?'상황별 해몽':'Readings by scene'}</h2>
      ${scenes.map(([heading,body])=>`<div><h3>${escape(heading)}</h3><p>${escape(body)}</p></div>`).join('')}
    </section>
    ${perspective.some(Boolean)?`<section class="symbol-notes"><h2>${ko?'심리적 관점과 꿈속 감정':'Feelings and personal context'}</h2>${perspective.filter(Boolean).map(p=>`<p>${escape(p)}</p>`).join('')}</section>`:''}`;
}
