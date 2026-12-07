export const hallThemes = {
  water: {
    ko:['물의 흐름','물의 흐름이 인상적인 꿈입니다.','꿈에서 느낀 감정에 주목하고 요즘 마음의 흐름을 돌아보세요.'],
    en:['Flowing water','The movement of water stands out in this dream.','Notice how you felt in the dream and reflect on how your emotions have been changing.']
  },
  journey: {
    ko:['길을 걷는 꿈','이동하거나 길을 찾는 장면이 중심인 꿈입니다.','지금의 선택에서 어떤 방향이 편안하게 느껴지는지 생각해 보세요.'],
    en:['Finding a way','Movement or finding a route is central to this dream.','Consider which direction feels comfortable in a choice you are facing.']
  },
  nature: {
    ko:['자연의 풍경','자연의 풍경이 인상적인 꿈입니다.','그 풍경이 편안했는지 낯설었는지 떠올리며 최근의 감정을 살펴보세요.'],
    en:['A natural landscape','A natural landscape stands out in this dream.','Think about whether the landscape felt familiar or strange and what that brings up for you.']
  },
  flight: {
    ko:['하늘을 나는 꿈','떠오르거나 나는 이미지가 중심인 꿈입니다.','자유로움과 불안 중 어떤 감정이 더 강했는지 돌아보세요.'],
    en:['Taking flight','Rising or flying is central to this dream.','Reflect on whether the experience felt more freeing or unsettling.']
  },
  change: {
    ko:['달라지는 장면','장면이 바뀌거나 새로운 상황이 펼쳐지는 꿈입니다.','변화에 어떤 기분으로 반응했는지 살펴보세요.'],
    en:['A changing scene','Scenes shift or a new situation unfolds in this dream.','Notice how you responded to the change.']
  },
  calm: {
    ko:['고요한 순간','차분한 분위기가 인상적인 꿈입니다.','일상에서 비슷한 안정감을 느끼는 순간이 있는지 생각해 보세요.'],
    en:['A quiet moment','A calm atmosphere stands out in this dream.','Think about moments in everyday life that give you a similar sense of calm.']
  }
};

export function anonymousSummary(theme, language) {
  if (!Object.hasOwn(hallThemes,theme)) return null;
  const [title,content,interpretation]=hallThemes[theme][language==='ko'?'ko':'en'];
  return {title,content,interpretation};
}
