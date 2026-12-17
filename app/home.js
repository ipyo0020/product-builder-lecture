export function homeHero(t,labels){
 return `<div class="hero-art"></div>
 <section class="hero site-width">
  <img class="hero-mascot" src="/mongmongi-mascot.webp" width="1170" height="1344" fetchpriority="high" alt="${labels.text12}">
  <h1><em>${t("오늘은 어떤 꿈을 꾸셨나요?","What did you dream about last night?")}</em></h1>
  <p>${t("꿈에는 저마다의 이야기가 있어요.<br>몽몽이가 꿈속에 숨겨진 의미와 행운을 찾아드려요.","Every dream has a story.<br>Discover hidden meanings <span class='dream-luck'>and a little luck with Mongmong.</span>")}</p>
 </section>`;
}
