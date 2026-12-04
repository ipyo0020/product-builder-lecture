export const siteOrigin = 'https://mongmongai.com';
export const socialPreviewAlt = {
  ko: '별빛 속의 몽몽이 캐릭터와 MONGMONG AI 꿈 해몽',
  en: 'The MONGMONG AI dream interpretation mascot beneath a starry sky'
};

export const socialShareCopy = {
  ko:{
    headline:'당신의 꿈에는 어떤 로또번호가 숨어 있을까요?',
    tagline:'꿈 이야기 · 무료 AI 해몽 · 꿈에서 떠올린 로또번호. 회원가입 없이 이용하세요.'
  },
  en:{
    headline:'What lottery numbers might be hidden in your dream?',
    tagline:'Dream stories · free AI dream readings · dream-inspired lottery numbers. No sign-up required.'
  }
};

export function socialCaption(language,separator='\n\n'){
  const copy=language==='ko'?socialShareCopy.ko:socialShareCopy.en;
  return copy.headline+separator+copy.tagline;
}
