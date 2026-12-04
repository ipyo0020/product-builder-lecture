const curated = {
  '뱀':'snake', '돼지':'pig', '용':'dragon', '돈':'money', '물':'water',
  '불':'fire', '이빨이 빠지는 꿈':'teeth', '하늘':'sky', '가족':'family',
  '고양이':'cat', '강아지':'dog'
};

export function symbolSlug(symbol) {
  const name = symbol.koreanName ?? symbol.name;
  return curated[name] ?? name.replaceAll(' ', '-');
}
