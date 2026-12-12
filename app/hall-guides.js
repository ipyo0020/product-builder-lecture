// Public editorial copy, independent of the reading, issuance ID and number combination.
// Keep slugs aligned with the bilingual dictionary. A topic is never evidence about a user.
const guides=[
  ['snake',
    ['허물을 벗는 뱀','뱀 · 변화 · 새 출발','뱀이 낡은 허물을 벗는 장면은 익숙한 모습에서 벗어나는 순간을 떠올리게 해요.','변화가 반갑게 느껴졌다면 새 출발에 대한 기대를, 긴장됐다면 낯선 상황에 대한 경계심을 살펴볼 수 있어요.'],
    ['A snake shedding its skin','Snake · Change · Renewal','A snake slipping out of its old skin can bring to mind the moment of leaving a familiar role behind.','A sense of relief may suggest readiness for change. Unease may point to caution about what comes next.']],
  ['호랑이',
    ['호랑이와 눈이 마주치는 꿈','호랑이 · 시선 · 용기','숲길에서 호랑이와 눈이 마주치는 장면을 떠올려 보세요.','강한 존재 앞에 멈춰 서는 모습은 두려움과 용기를 함께 보여줄 수 있어요. 먼저 시선을 돌렸는지 끝까지 바라봤는지에 따라 해석이 달라져요.'],
    ['Meeting a tiger’s gaze','Tiger · Gaze · Courage','Imagine coming face to face with a tiger on a forest path.','Standing still before a powerful animal can evoke both fear and courage. Holding its gaze may feel quite different from looking away.']],
  ['water',
    ['잔잔한 물에 비친 모습','물 · 반영 · 마음','물결이 잦아들자 흐릿하던 풍경이 물 위에 선명해지는 장면이에요.','물에 비친 모습은 마음을 들여다보는 단서가 될 수 있어요. 흐린 물이 맑아지는 변화는 복잡한 감정이 차츰 정리되는 과정과도 닮았어요.'],
    ['Reflections in still water','Water · Reflection · Clarity','As the ripples settle, a blurred reflection comes into focus.','Water can invite a closer look at feelings. A clearing reflection may suggest a tangle of emotions slowly making sense.']],
  ['dragon',
    ['구름 사이로 오르는 용','용 · 구름 · 도약','구름을 가르며 하늘로 솟아오르는 용은 시야가 탁 트이는 장면을 만들어요.','높이 오르는 움직임에서 더 큰 목표를 향한 의욕을 읽을 수 있어요. 구름 너머가 보이지 않는다면 앞날에 대한 궁금증도 함께 떠올려 보세요.'],
    ['A dragon rising through clouds','Dragon · Clouds · Ambition','A dragon climbing through clouds opens up a wide view of the sky.','Its ascent may suggest ambition. If clouds still hide the way ahead, curiosity about an uncertain future may matter just as much.']],
  ['pig',
    ['마당에 들어온 돼지','돼지 · 마당 · 풍요','문이 열리고 돼지가 마당 안으로 걸어 들어오는 장면을 생각해 보세요.','넉넉함을 떠올리게 하는 돼지가 집으로 들어오면 좋은 변화를 맞이하고 싶은 기대를 읽을 수 있어요. 꿈에서 느낀 부담은 새로운 책임을 뜻할 수도 있어요.'],
    ['A pig entering the yard','Pig · Home · Abundance','Picture a gate swinging open as a pig wanders into a yard.','A pig may evoke abundance and the hope of welcoming something good. Feeling overwhelmed may instead suggest the responsibilities that come with it.']],
  ['fire',
    ['어둠을 밝히는 작은 불꽃','불 · 온기 · 시작','캄캄한 곳에서 작은 불꽃 하나가 주변을 환하게 밝혀요.','따뜻한 불빛은 마음을 붙잡아 주는 희망으로 읽을 수 있어요. 불길이 빠르게 커진다면 감정의 세기도 살펴볼 만해요.'],
    ['A small flame in the dark','Fire · Warmth · Beginnings','A single flame lights up a dark space.','Its warmth can suggest a quiet source of hope. If the fire spreads quickly, the intensity of a feeling may be the more important clue.']],
  ['자동차',
    ['갈림길에서 차를 모는 꿈','자동차 · 선택 · 방향','길이 둘로 나뉘고 운전대를 어느 쪽으로 돌릴지 정해야 하는 장면이에요.','운전대는 스스로 방향을 정하는 힘을 상징할 수 있어요. 목적지가 선명한지에 따라 기대감과 망설임을 다르게 해석할 수 있어요.'],
    ['Driving to a fork in the road','Car · Choice · Direction','The road splits and the driver has to choose which way to turn.','The wheel may represent agency. A clear destination can suggest confidence, while an unfamiliar route may bring hesitation into focus.']],
  ['싸움',
    ['누군가와 다투는 꿈','다툼 · 표현 · 거리','서로 다른 말을 주고받다가 목소리가 높아지는 장면을 떠올려 보세요.','꿈속 다툼은 평소 말로 옮기지 못한 감정을 드러낼 수 있어요. 대화가 끝난 뒤 남는 후련함이나 답답함이 중요한 단서예요.'],
    ['An argument in a dream','Conflict · Expression · Boundaries','Imagine a disagreement in which both voices grow louder.','An argument can give shape to feelings that have been hard to express. Relief or frustration after the exchange can offer a clue to what mattered.']],
  ['달',
    ['창가에 머무는 달빛','달 · 창문 · 기다림','창문으로 들어온 달빛이 방 안을 천천히 가로질러요.','달의 모양이 변하듯 마음에도 저마다의 속도가 있어요. 달빛을 바라보는 장면은 잠시 멈춰 기다리고 싶은 마음과 이어질 수 있어요.'],
    ['Moonlight at the window','Moon · Window · Patience','A patch of moonlight moves slowly across a room.','The phases of the moon can bring changing feelings to mind. Watching the light may suggest a wish to pause and let things unfold.']],
  ['나비',
    ['꽃 사이를 날아가는 나비','나비 · 꽃 · 자유','나비가 꽃에 잠시 앉았다가 가볍게 날아올라요.','잠깐의 쉼과 다시 날아오르는 움직임은 새로운 가능성을 탐색하는 모습과 닮았어요. 어디에 내려앉는지 지켜보는 것도 해석의 단서가 돼요.'],
    ['A butterfly among flowers','Butterfly · Flowers · Freedom','A butterfly rests on a flower before lifting off again.','The rhythm of resting and taking flight may suggest trying out new possibilities. Where the butterfly lands can offer another clue.']],
  ['cat',
    ['고양이가 곁에 앉는 꿈','고양이 · 신뢰 · 친밀감','조심스럽게 다가온 고양이가 말없이 곁에 자리를 잡아요.','고양이와 나란히 앉는 모습은 편안한 거리에서 쌓이는 신뢰를 떠올리게 해요. 다가오는 속도에 주목하면 관계에서 바라는 거리도 생각해 볼 수 있어요.'],
    ['A cat settling nearby','Cat · Trust · Closeness','A cautious cat approaches and settles quietly nearby.','Sitting side by side may evoke trust built at a comfortable distance. The pace of the approach can suggest how quickly closeness feels right.']],
  ['열쇠',
    ['꼭 맞는 열쇠를 찾는 꿈','열쇠 · 문 · 발견','여러 열쇠를 하나씩 돌려 보다가 마침내 잠금장치가 열려요.','열쇠는 오래 고민한 문제의 실마리를 뜻할 수 있어요. 문이 열린 뒤 어떤 풍경이 보이는지도 새로운 가능성을 읽는 단서예요.'],
    ['Finding the right key','Key · Door · Discovery','After several attempts, a key finally turns in the lock.','A key may suggest a way through a long-standing problem. The view beyond the door can hint at possibilities that are opening up.']]
];

export function generalGuide(game,round,language,slot=0) {
  const offset={lotto645:0,powerball:4,mega:8}[game]??0;
  const index=((Number.isSafeInteger(round)?round:0)+offset+slot)%guides.length;
  const [slug,ko,en]=guides[index]??guides[0];
  const [title,tags,scene,interpretation]=language==='ko'?ko:en;
  return {kind:'general',slug,title,keywords:tags.split(' · '),scene,interpretation};
}
