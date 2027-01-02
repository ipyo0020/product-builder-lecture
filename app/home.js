export function homeHero(t,labels){
 return `<div class="hero-art"></div>
 <section class="hero site-width">
  <img class="hero-mascot" src="/mongmongi-mascot.webp" width="1170" height="1344" fetchpriority="high" alt="${labels.text12}">
  <h1><em>${t("오늘은 어떤 꿈을 꾸셨나요?","What did you dream about last night?")}</em></h1>
  <p>${t("꿈에는 저마다의 이야기가 있어요.<br>몽몽이와 꿈속 장면, 감정, 전통 해몽의 의미를 살펴보세요.","Every dream has a story.<br>Explore dream scenes, feelings and traditional interpretations with Mongmong.")}</p>
 </section>`;
}

// The landing HTML and hydrated home share the same readable links.
const readings = [
  ['snake','뱀이 다가오는 꿈','뱀이 멈췄는데도 눈을 떼지 못했다면, 실제로 벌어진 일보다 다음에 일어날 일을 걱정하던 순간일 수 있어요.',
    '<path d="M9 36h24c10 0 10-10 1-10H19c-10 0-10-12 0-12h9M31 14h6l3-3m-3 3 3 3"/><ellipse cx="29" cy="14" rx="4" ry="3"/>'],
  ['pig','돼지가 들어오는 꿈','문을 열고 반겼다면 함께 누릴 기쁨에, 집이 어질러져 당황했다면 새 기회에 따르는 수고에 마음이 기울었을 수 있어요.',
    '<path d="M11 19 8 9q7-1 11 5 5-2 10 0 4-6 11-5l-3 10q11 20-13 20T11 19Z"/><rect x="16" y="24" width="16" height="10" rx="5"/><path d="M21 28v2m6-2v2M15 21h1m16 0h1"/>'],
  ['teeth','이가 빠지는 꿈','발표 중에 발음이 샜다면 말이 잘 전달될지 걱정한 장면일 수 있어요. 가족의 안위를 알려 주는 징조로 볼 근거는 없어요.',
    '<path d="M24 12C11 4 6 15 12 24c3 5 2 16 7 16 3 0 2-13 5-13s2 13 5 13c5 0 4-11 7-16 6-9 1-20-12-12Zm-4-1 7 4M36 5v8m-4-4h8"/>']
];
const englishReadings = [
  ['snake','Dreaming of a snake','If the snake never moved but you felt afraid, consider the difference between what you saw and what you expected to happen.'],
  ['pig','Dreaming of a pig','A pig at home may call to mind abundance in everyday life. Notice whether you welcomed it or worried about looking after it.'],
  ['teeth','Dreaming of losing teeth','Notice whether a missing tooth affected speaking, eating or smiling. That detail can make the dream easier to understand in your own context.']
];

export function popularReadings(language) {
  const korean=language==='ko';
  const cards=korean?readings:englishReadings.map((entry,index)=>[...entry,readings[index][3]]);
  return `<section class="home-readings" aria-labelledby="readings-title">
    <header><h2 id="readings-title">${korean?'추천 꿈 해몽':'Recommended dream readings'}</h2><a href="/${language}/dictionary/">${korean?'사전 전체 보기':'Browse the dictionary'} <span aria-hidden="true">→</span></a></header>
    <div>${cards.map(([slug,title,intro,art])=>`<a href="/${language}/dictionary/${slug}/">
      <svg viewBox="0 0 48 48" width="46" height="46" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${art}</svg>
      <h3>${title} <span aria-hidden="true">›</span></h3><p>${intro}</p></a>`).join('')}</div>
  </section>
  ${korean?`<section class="panel home-saju" aria-labelledby="saju-home-title">
    <h2 id="saju-home-title">몽몽이 무료 사주 · 올해 운세</h2>
    <p>생년월일과 태어난 시간으로 만세력을 확인하고, 나의 오행과 올해의 운세를 살펴보세요. 회원가입 없이 이용할 수 있어요.</p>
    <p><a href="/ko/saju/">내 사주 풀이 보기 →</a></p>
  </section>`:''}
  ${korean?`<section class="home-lab" aria-labelledby="lab-title">
    <header><h2 id="lab-title">몽몽이 꿈 연구소</h2><a href="/ko/lab/">전체 6편 →</a></header>
    <a href="/ko/lab/dream-recall/"><small>기억과 수면</small>분명 꿈을 꿨는데 왜 기억이 나지 않을까요?</a>
    <a href="/ko/lab/recurring-dreams/"><small>감정과 반복</small>반복되는 꿈은 매번 같은 의미일까요?</a>
    <a href="/ko/lab/birth-dreams/"><small>한국의 꿈 문화</small>태몽과 전통 해몽 문화, 용꿈이 가족의 이야기가 되기까지</a>
  </section>`:''}
  <section class="panel home-reading-guide">
    <h2>${korean?'꿈을 기억하는 세 가지 단서':'Three details to record about a dream'}</h2>
    <p>${korean?'가장 선명했던 장소나 상징, 꿈에서 한 행동, 깬 뒤 남은 감정을 각각 짧게 적어 보세요. 뱀을 보고 놀란 꿈과 가까이서 편안하게 지켜본 꿈은 같은 상징이어도 다른 풀이를 살펴볼 수 있어요.':'Write down the place or symbol you remember, what you did, and how you felt on waking. A frightening encounter with a snake and calmly watching one can lead to different readings.'}</p>
    <p><a href="/${language}/guide/">${korean?'꿈 기록 워크시트 열기 →':'Open the dream journal worksheet →'}</a></p>
    <p>${korean?'꿈 사전은 민속 기록과 현대의 가능한 해석을 함께 소개하는 AI 활용 참고 자료예요.':'The dictionary is an AI-assisted reference combining documented folklore with possible modern interpretations.'} <a href="/${language}/about/">${korean?'해몽 기준 및 서비스 소개':'How our dream readings work'}</a></p>
  </section>`;
}
