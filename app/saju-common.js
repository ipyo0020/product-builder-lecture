export const isEnglish=()=>document.documentElement.lang==='en';
export const localePath=(lang,path='')=>'/'+lang+'/saju/'+path;
export function readingTabs(lang,current='saju'){
 const en=lang==='en';
 return `<nav class="reading-tabs" aria-label="${en?'Choose a reading':'풀이 종류 선택'}"><a href="/${lang}/saju/"${current==='saju'?' aria-current="page"':''}>${en?'Four Pillars':'나의 사주'}</a><a href="/${lang}/saju/compatibility/"${current==='compatibility'?' aria-current="page"':''}>${en?'Compatibility':'궁합 보기'}</a></nav>`;
}
export function loadingMarkup(lang,compat=false,id='saju-loader'){
 const en=lang==='en';
 return `<div id="${id}" class="saju-loader" role="status" aria-live="polite" hidden><div class="saju-loader-mascot"><img src="/mongmongi-mascot.webp" width="116" height="133" alt=""></div><strong>${en?(compat?'Mongmong is reading your connection':'Mongmong is reading your Four Pillars'):(compat?'몽몽이가 두 사람의 궁합을 살펴보고 있어요':'몽몽이가 사주를 살펴보고 있어요')}</strong><p>${en?(compat?'Comparing the two birth charts and relationship themes.':'Preparing your birth chart and life story.'):(compat?'두 사람의 만세력과 관계의 흐름을 살피고 있어요.':'만세력과 평생의 흐름을 정리하는 중이에요.')}</p><div class="saju-loader-dots" aria-hidden="true"><i></i><i></i><i></i></div></div>`;
}
export const localizedError=(error,lang='ko')=>{
 const message=String(error?.message??error??'');
 if(lang==='ko')return message||'정보를 다시 확인해 주세요.';
 const messages={
  '지원하는 생년월일 범위는 1900~2049년입니다.':'Use a birth date between 1900 and 2049.',
  '존재하지 않는 음력 날짜 또는 윤달입니다.':'That Korean lunar date or leap month is not valid.',
  '존재하지 않는 양력 날짜입니다.':'That Gregorian date is not valid.',
  '생년월일은 오늘보다 미래일 수 없습니다.':'A birth date cannot be in the future.',
  '태어난 시간을 확인해 주세요.':'Check the birth time.',
  '생년월일을 8자리로 입력해 주세요.':'Enter the birth date as YYYY-MM-DD or eight digits.',
  '출생 지역의 시간대를 확인해 주세요.':'Select the time zone of the birthplace.',
  '서머타임 또는 시간대 변경으로 존재하지 않는 출생시각입니다. 시간을 확인해 주세요.':'That local clock time did not occur because of a daylight-saving or time-zone change. Check the birth time.',
  '이 브라우저의 세션 저장소를 사용할 수 없어요. 브라우저 설정을 확인해 주세요.':'This browser cannot store this session. Check your browser settings.',
  '절기 계산에 실패했습니다.':'The solar-term calculation could not be completed.'
 };
 return messages[message]??'Check the information and try again.';
};
