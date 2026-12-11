export const siteOrigin = 'https://mongmongai.com';
export const supportEmail = 'support@mongmongai.com';
export const socialPreviewAlt = {
  ko: '별빛 속의 몽몽이 캐릭터와 MONGMONG AI 꿈 해몽',
  en: 'The MONGMONG AI dream interpretation mascot beneath a starry sky'
};

export const socialShareCopy = {
  ko:{
    headline:'꿈 이야기를 들려주세요',
    tagline:'무료 AI 해몽과 꿈 사전을 이용해 보세요. 오락용 행운번호는 당첨 확률을 높이지 않아요.'
  },
  en:{
    headline:'Tell us about your dream',
    tagline:'Explore free AI readings and the dream dictionary. Lucky numbers are for fun and do not improve your odds.'
  }
};

export function socialCaption(language,separator='\n\n'){
  const copy=language==='ko'?socialShareCopy.ko:socialShareCopy.en;
  return copy.headline+separator+copy.tagline;
}
