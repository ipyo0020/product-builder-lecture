export function homeHero(t,labels){
 return `<div class="hero-art"></div>
 <section class="hero site-width">
  <img class="hero-mascot" src="/mongmongi-mascot.webp" width="1170" height="1344" alt="${labels.text12}">
  <h1>${t("몽몽이와 함께하는","Free AI dream")}<br><em>${t("무료 AI 꿈 해몽","interpretation")}</em></h1>
  <p>${t("당신의 꿈에는 어떤 이야기가 숨어 있을까요?","What story is hidden in your dream?")}<br>${labels.text17}</p>
 </section>`;
}

export function serviceIntroduction(t){
 const cards=[
  ["📖",t("전통 문헌 기반 해석","Traditional dream interpretation"),t(
   "고전 해몽에 전해 내려오는 상징을 참고해 꿈에 담긴 의미를 살펴봅니다.",
   "Explore what your dream may mean through symbols passed down in traditional dream interpretation.")],
  ["✦",t("AI 심층 상징 분석","In-depth AI symbol analysis"),t(
   "꿈속 장면과 감정을 종합해 재물, 일, 인간관계 등 다양한 관점에서 해석합니다.",
   "AI considers the scenes and emotions in your dream from several angles, including finances, work, and relationships.")],
  ["🎲",t("꿈속 행운의 숫자","Dream-inspired lucky numbers"),t(
   "광고 보상이 확인되는 경우 꿈의 상징에서 떠올린 오락용 행운 번호와 선정 근거를 볼 수 있어요.",
   "When an ad reward can be verified, you can see your dream-inspired numbers for entertainment and why they were chosen.")],
  ["🏆",t("명예의 전당","Hall of Fame"),t(
   "몽몽이가 제공한 번호와 공식 당첨번호의 일치 기록을 확인할 수 있어요.",
   "See verified matches between numbers from Mongmong and official lottery draws when records are available.")]
 ];
 return `<section class="service-intro site-width" aria-labelledby="service-title">
  <div class="service-overview">
   <h2 id="service-title">${t("고전 해몽 문헌과 현대 AI의 정교한 만남","Classic dream interpretation meets modern AI")}</h2>
   <p>${t("단순한 키워드 풀이를 넘어, 꿈의 맥락과 감정까지 깊이 있게 읽어냅니다.",
        "Go beyond keywords and explore the context and emotions of your dream.")}</p>
   <div class="service-cards">${cards.map(([icon,title,description])=>`<article class="panel service-card">
    <span aria-hidden="true">${icon}</span><h3>${title}</h3><p>${description}</p>
   </article>`).join("")}</div>
   <p><a class="text-button" href="/${t("ko","en")}/dictionary/">${t("꿈 해몽 사전 둘러보기","Browse the dream dictionary")}</a></p>
  </div>
  <div class="panel service-mascot">
   <div class="service-mascot-art">
    <img src="/app/mongmong-sleeping.webp" width="1254" height="1254" loading="lazy" decoding="async"
         alt="${t("초승달 위에서 잠든 몽몽술사","Mongmong asleep on a crescent moon")}">
    <span aria-hidden="true">✦</span><span aria-hidden="true">✧</span><span aria-hidden="true">✦</span>
   </div>
   <h3>${t("몽몽술사의 한마디","A word from Mongmong")}</h3>
   <blockquote>${t("“어떤 꿈이든 당신만의 소중한 이야기예요. 걱정하지 말고 저에게 편하게 들려주세요.”",
                   "“Every dream is a precious story of your own. Feel free to share it with me.”")}</blockquote>
  </div>
 </section>`;
}
