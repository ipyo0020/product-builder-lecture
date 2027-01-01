// A self-guided worksheet, not an AI reading or a diagnostic tool.
// It renders the same content to visitors and crawlers, and sends no answers to a server.
export function dreamGuide(code) {
  const ko=code==='ko';
  const title=ko?'꿈 기록 워크시트: 나만의 해몽을 시작하는 방법':'Dream journal worksheet: make sense of a dream';
  const description=ko?'꿈의 장면, 행동, 감정, 현실의 경험을 구분하는 몽몽이의 무료 기록 워크시트입니다. 가입이나 AI 전송 없이 사용할 수 있어요.':'A free worksheet to separate dream scenes, actions, emotions and waking experiences without signing up or submitting a dream to AI.';
  const steps=ko?[
    ['1. 기억난 장면만','장소, 등장인물, 사물 하나를 기록해 보세요. 기억나지 않는 세부사항은 비워 두세요.','예: 낯선 역에서 기차가 떠나고 있었다.'],
    ['2. 내가 한 행동','장면 자체와 내가 한 행동을 분리해 보세요. 바라봤나요, 따라갔나요, 피했나요?','예: 뛰어가지 않고 플랫폼에서 지켜봤다.'],
    ['3. 꿈속과 깬 뒤의 감정','꿈에서 느낀 감정과 깬 직후 느낀 감정이 같았는지 살펴보세요. 점수나 해석이 필요하지 않아요.','예: 꿈속에서는 평온했지만 깬 뒤에는 아쉬웠다.'],
    ['4. 현실에서 떠오르는 일과 다른 가능성','최근 느꼈던 비슷한 감정이나 익숙한 장면이 있나요? 연결되는 일이 없다면 억지로 뜻을 붙이지 않아도 돼요.','예: 마감이 다가오지만 잠시 쉬고 싶었던 마음. 혹은 어제 본 역의 모습일 수도 있다.']
  ]:[
    ['1. What I actually remember','Record a place, person or object. Leave details you cannot recall blank instead of guessing.','Example: A train was leaving a station I did not recognize.'],
    ['2. What I did','Separate the scene from your own response. Did you watch, follow or move away?','Example: I stayed on the platform rather than running after it.'],
    ['3. Feelings in the dream and after waking','Notice if your feelings changed between the dream and waking. You do not need a score or a diagnosis.','Example: I felt calm in the dream and disappointed after waking.'],
    ['4. Waking context and another possibility','Did a recent experience bring up a similar image or feeling? Leave this open if there is no connection.','Example: I wanted a break despite an approaching deadline; or the station might simply resemble one I saw yesterday.']
  ];
  const comparison=ko?[
    ['같은 뱀, 서로 다른 장면','숲길의 뱀이 가만히 있었고 나는 안전하게 우회했다면, 위험을 알아차린 후 어떻게 대처했는지 돌아볼 수 있어요. 뱀이 다가오는데도 호기심으로 지켜봤다면 낯선 상황에 대한 관심이 더 잘 맞는 질문일 수 있어요.'],
    ['같은 기차, 서로 다른 감정','기차를 놓쳐 다급했다면 시간에 쫓겼던 상황과 비교해 볼 수 있어요. 반대로 떠나는 기차를 편안하게 바라봤다면 쉬고 싶었던 마음을 떠올릴 수도 있어요. 일치하는 경험이 없으면 어느 쪽도 정답으로 고르지 마세요.']
  ]:[
    ['The same snake, two different scenes','If a snake stayed still on a path and you safely walked around it, reflect on noticing and responding to risk. If it approached and you watched with curiosity, a question about interest in unfamiliar situations may be a better fit.'],
    ['The same train, two different feelings','Missing a train in a panic might invite reflection on being rushed. Watching one leave with relief could bring up a wish to pause. If neither resembles your experience, neither interpretation has to be right.']
  ];
  const t=(a,b)=>ko?a:b;
  const fields=steps.map(([heading,help,example],i)=>`<section class="worksheet-step"><h2><label for="dream-note-${i}">${heading}</label></h2><p id="hint-${i}">${help}</p><p class="worksheet-example">${example}</p><textarea id="dream-note-${i}" aria-describedby="hint-${i}" rows="3" maxlength="1200" autocomplete="off"></textarea></section>`).join('');
  return {title,description,html:`<article class="dream-worksheet">
    <h1>${title}</h1><p>${description}</p>
    <p>${t('상징 하나로 꿈의 뜻을 정하는 대신, 기억난 사실과 가능성이 있는 해석을 나누는 연습이에요. 아래 칸을 채워도 서버로 제출되거나 몽몽이의 자동 저장 기록에 추가되지 않아요. 이 페이지를 닫기 전에 필요한 내용만 직접 복사해 보관하세요.','Instead of assigning a fixed meaning to one symbol, separate the details you remember from possible reflections. Answers on this page are not submitted to Mongmong or added to its saved reading history. Copy anything you wish to keep before leaving.')}</p>
    ${fields}
    <button type="button" id="worksheet-copy" hidden>${t('내 메모 복사','Copy my notes')}</button>
    <button type="button" id="worksheet-print" hidden>${t('인쇄 / PDF 저장','Print / save as PDF')}</button>
    <p role="status" id="worksheet-status"></p>
    <section><h2>${t('같은 상징도 다른 질문으로 이어져요','One symbol can lead to different questions')}</h2>${comparison.map(([h,p])=>`<h3>${h}</h3><p>${p}</p>`).join('')}</section>
    <section><h2>${t('다음에 꿈을 기록할 때','When you record your next dream')}</h2><p>${t('일주일 동안 날짜, 기억난 장면, 감정만 남겨 보세요. 같은 상징이 나와도 내가 한 행동이나 달라진 결말을 비교해 보세요. 꿈만으로 미래, 건강 상태 또는 복권 당첨을 판단하지 마세요.','For a week, note the date, the scene and the feeling. If a symbol returns, compare your response and any changes in the ending. Do not use a dream to determine the future, a health condition or a lottery result.')}</p></section>
    <p><a href="/${code}/dictionary/">${t('꿈 해몽 사전 둘러보기','Browse the dream dictionary')}</a> · <a href="/${code}/#home">${t('몽몽이 맞춤 해몽','Try a personalized reading')}</a></p>
    </article>`,script:`<script type="module" src="/app/dream-worksheet.js"></script>`};
}
