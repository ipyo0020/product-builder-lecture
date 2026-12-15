export function homeHero(t,labels){
 return `<div class="hero-art"></div>
 <section class="hero site-width">
  <img class="hero-mascot" src="/mongmongi-mascot.webp" width="1170" height="1344" fetchpriority="high" alt="${labels.text12}">
  <h1><em>${t("무료 AI 꿈 해몽","Free AI dream interpretation")}</em></h1>
  <p>${t("꿈의 기억이 사라지기 전에, 몽몽이에게 들려주세요.","Discover the story behind your dream")}</p>
 </section>`;
}
