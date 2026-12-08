export function homeHero(t,labels){
 return `<div class="hero-art"></div>
 <section class="hero site-width">
  <img class="hero-mascot" src="/mongmongi-mascot.webp" width="1170" height="1344" fetchpriority="high" alt="${labels.text12}">
  <h1>${t("몽몽이와 함께하는","Free AI dream")}<br><em>${t("무료 AI 꿈 해몽","interpretation")}</em></h1>
  <p>${t("당신의 꿈에는 어떤 이야기가 숨어 있을까요?","What story is hidden in your dream?")}<br>${labels.text17}</p>
 </section>`;
}

export function serviceIntroduction(t){
 const cards=[
  ["📖",t("한국 민속의 꿈 해석","Traditional dream interpretation"),t(
   "꿈 사전에서 출처와 함께 한국 민속의 해몽 사례를 읽을 수 있어요.",
   "Read examples of Korean dream folklore with sources in the dream dictionary.")],
  ["✦",t("AI 꿈 해몽","AI dream readings"),t(
   "AI가 꿈속 장면과 감정을 바탕으로 자신의 경험을 돌아볼 질문과 가능한 해석을 제안해요.",
   "AI uses the scenes and emotions in your dream to suggest interpretations and questions for reflection.")],
  ["🎲",t("꿈속 행운의 숫자","Dream-inspired lucky numbers"),t(
   "광고 보상이 확인되는 경우 내 꿈에 맞는 행운번호와 선정 이유를 볼 수 있어요.",
   "When an ad reward can be verified, you can see your dream-inspired numbers for entertainment and why they were chosen.")],
  ["🏆",t("명예의 전당","Hall of Fame"),t(
   "몽몽이가 제공한 번호와 공식 추첨 결과의 일치 기록을 확인할 수 있어요. 이 기록은 실제 구매나 당첨을 확인하지 않아요.",
   "See matches between Mongmong numbers and official draw results. These records do not verify ticket purchases or prizes.")]
 ];
 return `<section class="service-intro site-width" aria-labelledby="service-title">
  <div class="service-overview">
   <h2 id="service-title">${t("몽몽이에서 꿈 돌아보기","Explore your dreams with Mongmong")}</h2>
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
