export function serviceIntroduction(t){
 const cards=[
  ["📖",t("한국 민속의 꿈 해석","Traditional dream interpretation"),t(
   "꿈 사전에서 출처와 함께 한국 민속의 해몽 사례를 읽을 수 있어요.",
   "Read examples of Korean dream folklore with sources in the dream dictionary.")],
  ["✦",t("몽몽이 꿈 해몽","Dream readings with Mongmong"),t(
   "몽몽이는 AI로 꿈속 장면과 그때의 감정을 살펴보고, 꿈이 어떤 의미일지 함께 생각해 볼 질문을 건네요.",
   "Mongmong uses AI to explore what happened in your dream, how it felt, and what it might mean to you.")],
  ["🎲",t("꿈에서 찾은 행운번호","Dream-inspired lucky numbers"),t(
   "꿈에서 떠올린 행운번호를 재미로 만나보세요. 실제 당첨을 예측하지 않아요.",
   "Your dream inspires a set of lucky numbers. They’re just for fun and can’t predict a win.")],
  ["🏆",t("명예의 전당","Hall of Fame"),t(
   "공식 추첨 번호와 일치한 행운번호를 확인해 보세요. 이 기록은 실제 구매나 당첨을 확인하지 않아요.",
   "See which lucky numbers matched official draws. These records do not verify ticket purchases or prizes.")]
 ];
 return `<details class="service-more" open>
  <summary>${t("몽몽이 서비스 소개","How Mongmong works")}</summary>
  <section class="service-intro" aria-labelledby="service-title">
  <div class="service-overview">
   <h2 id="service-title">${t("몽몽이 | 꿈을 읽어주는 특별한 친구","Meet Mongmong, a friend who listens to your dreams")}</h2>
   <p>${t("몽몽이는 꿈속 장면과 감정을 돌아보고, 한국의 꿈 해몽 문화를 함께 살펴보는 서비스예요.",
        "Mongmong helps you reflect on your dream scenes and emotions and explore Korean dream folklore.")}</p>
   <div class="service-cards">${cards.map(([icon,title,description])=>`<article class="panel service-card">
    <span aria-hidden="true">${icon}</span><h3>${title}</h3><p>${description}</p>
   </article>`).join("")}</div>
   <p><a class="text-button" href="/${t("ko","en")}/dictionary/">${t("꿈 해몽 사전 둘러보기","Browse the dream dictionary")}</a></p>
   <h3>${t("꿈 사전 편집 기준","Dictionary editorial standards")}</h3>
   <p>${t("사전은 AI를 활용해 상징별 의미와 상황에 따른 해석을 작성합니다. 민속 출처는 해당 기록의 문화적 맥락을 소개할 때 사용하며, 현대 해석은 꿈의 경험을 돌아보기 위한 예시입니다. 개별 원고의 운영자 검토 여부는 사전에 표시하고, 사실 오류나 잘못된 출처는 문의를 통해 정정할 수 있도록 합니다.","We use AI assistance to prepare symbolic meanings and situational readings. Folklore sources describe recorded cultural beliefs, while modern readings are examples for reflection. Each article shows its operator review status. Readers can report factual or citation errors for correction.")} <a href="/${t("ko","en")}/contact/">${t("정정 요청","Request a correction")}</a></p>
  </div>
  <div class="panel service-mascot">
   <div class="service-mascot-art">
    <img src="/app/mongmong-sleeping.webp" width="1254" height="1254" loading="lazy" decoding="async"
         alt="${t("초승달 위에서 잠든 몽몽이","Mongmong asleep on a crescent moon")}">
    <span aria-hidden="true">✦</span><span aria-hidden="true">✧</span><span aria-hidden="true">✦</span>
   </div>
   <h3>${t("몽몽이의 한마디","A word from Mongmong")}</h3>
   <blockquote>${t("“꿈이 다 기억나지 않아도 괜찮아요. 가장 먼저 떠오르는 장면부터 들려주세요.”",
                   "“It’s okay if you only remember a little. Tell me the first thing that comes to mind.”")}</blockquote>
  </div>
 </section></details>`;
}
