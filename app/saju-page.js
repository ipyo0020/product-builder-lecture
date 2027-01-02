import {readingTabs,loadingMarkup} from './saju-common.js';
import {timezoneOptions} from './saju-timezones.js';
// Static, useful editorial content is available even without JavaScript.
// The personalized result route is not indexed and does not load analytics.
const loaderMarkup=`<div id="saju-loader" class="saju-loader" role="status" aria-live="polite" hidden>
    <div class="saju-loader-mascot"><img src="/mongmongi-mascot.webp" width="116" height="133" alt=""></div>
    <strong>몽몽이가 사주를 살펴보고 있어요</strong>
    <p>만세력과 평생의 흐름을 정리하는 중이에요.</p>
    <div class="saju-loader-dots" aria-hidden="true"><i></i><i></i><i></i></div>
  </div>`;
export const sajuPage={
  title:'무료 사주팔자 · 만세력과 올해 운세 | 몽몽이',
  description:'회원가입 없이 양력·음력 생년월일과 태어난 시간으로 사주팔자, 오행, 십성, 평생 사주, 대운과 월별 운세를 살펴보세요.',
  html:`${readingTabs("ko")}<header class="saju-hero"><img src="/mongmongi-mascot.webp" width="100" height="115" alt=""><span>몽몽이 사주</span><h1>나의 사주팔자</h1><p>태어난 날에 담긴 여덟 글자를 읽고<br>나의 성격과 취향의 이야기, 평생의 흐름과 올해 운세를 살펴보세요.</p></header>
  ${loaderMarkup}
  <article class="saju-form-card"><h2>태어난 정보를 알려 주세요</h2>
  <form id="saju-form" autocomplete="off">
    <label for="saju-name">이름 또는 별명 <small>(선택)</small></label><input id="saju-name" maxlength="24" placeholder="몽몽이" autocomplete="off">
    <fieldset><legend>생년월일</legend><div class="saju-options"><label><input type="radio" name="calendar" value="solar" checked> 양력</label><label><input type="radio" name="calendar" value="lunar"> 음력</label></div>
      <label for="saju-date" class="sr-only">생년월일 (년-월-일)</label><input id="saju-date" type="text" required inputmode="numeric" maxlength="10" placeholder="1990-01-01" aria-describedby="saju-date-help">
      <small id="saju-date-help">1900년 이후 · 8자리 숫자 또는 YYYY-MM-DD</small>
      <label class="saju-check" id="saju-leap-label" hidden><input type="checkbox" id="saju-leap"> 윤달에 태어났어요</label>
    </fieldset>
    <fieldset><legend>태어난 시간</legend><div class="saju-time"><input id="saju-time" type="time" aria-label="태어난 시간" required><label class="saju-check"><input id="saju-unknown" type="checkbox"> 시간 모름</label></div><label for="saju-zone">출생 지역 시간대</label><select id="saju-zone">${timezoneOptions("ko")}</select><small>태어난 지역의 현지 시각으로 입력해 주세요. 한국은 UTC+9, 그 외 지역은 시간대와 서머타임을 반영하며 일주는 자정 기준입니다.</small></fieldset>
    <fieldset><legend>대운 방향 계산 <small>(선택)</small></legend><div class="saju-options"><label><input type="radio" name="direction" value="" checked> 선택 안 함</label><label><input type="radio" name="direction" value="male"> 남성</label><label><input type="radio" name="direction" value="female"> 여성</label></div><small>전통 대운의 순행·역행 계산에만 사용해요. 선택하면 평생운의 시기별 대운까지 확인할 수 있어요. 선택하지 않아도 기본 사주와 평생·올해 운세는 볼 수 있어요.</small></fieldset>
    <p class="saju-note">회원가입이 필요 없어요. 입력값은 서버로 보내지 않고 이 브라우저에서만 계산합니다. 사주 기록은 최근 10건까지 자동 저장되어 내 기록에서 다시 보거나 삭제할 수 있어요. 공용 기기에서는 이용 후 기록을 삭제해 주세요.</p>
    <button type="submit" class="saju-primary" disabled>내 만세력과 운세 보기</button><p class="saju-state" role="status">현재 무료 체험 · 광고 시청은 적용 전이에요.</p><p id="saju-error" role="alert" class="saju-error" hidden></p>
  </form><noscript><p>만세력 계산에는 JavaScript가 필요해요. 아래의 계산 방법은 계속 읽을 수 있습니다.</p></noscript></article>
  <article class="saju-editorial"><h2>사주팔자는 어떻게 읽나요?</h2>
    <p>사주팔자는 출생 연·월·일·시를 네 기둥으로 표현하는 동아시아의 전통 문화입니다. 각 기둥은 하늘의 글자(천간)와 땅의 글자(지지)로 구성되므로 모두 여덟 글자가 됩니다. 사주에서 말하는 일간은 태어난 날의 천간으로, 오행과 십성을 설명하는 기준점입니다.</p>
    <h3>만세력 계산 기준</h3><p>양력은 그레고리력, 음력은 한국 음력 변환표를 사용합니다. 연주는 새해 첫날이나 설날이 아니라 입춘, 월주는 각 절입 시각을 기준으로 정합니다. 태어난 지역의 현지 시간을 적용합니다. 한국은 기존 UTC+9 기준, 그 외 지역은 IANA 시간대의 역사적 표준시와 서머타임을 반영합니다. 일주는 현지 자정에 바뀌고 진태양시는 반영하지 않습니다. 자시를 밤 11시부터 다음 날로 처리하는 학파와 결과가 다를 수 있어요.</p>
    <p>음력 변환은 <a href="https://github.com/usingsky/korean_lunar_calendar_js">Korean Lunar Calendar</a>, 절기는 태양의 겉보기 황경을 계산하는 <a href="https://github.com/cosinekitty/astronomy">Astronomy Engine</a>을 사용합니다. 절기 경계의 시각은 <a href="https://astro.kasi.re.kr/kor/life/post/calendarData">한국천문연구원 월력요항</a>과 비교할 수 있습니다. 출생시각을 모르면 시주는 표시하지 않으며, 절입일에는 연·월주가 달라질 수 있음을 안내합니다.</p>
    <h3>내 오행을 보는 방법</h3><p>목·화·토·금·수는 전통 명리학에서 성장, 표현, 안정, 정리, 탐색 등 서로 다른 상징으로 사용됩니다. 몽몽이는 표면 여덟 글자의 분포를 보여 주며, 계절과 지장간까지 가중치를 주는 신강·신약 또는 용신 판단과는 구분합니다. 특정 오행이 많거나 없다고 좋은 운이나 나쁜 운이 결정되지는 않습니다.</p>
    <h3>평생 사주는 어떻게 보나요?</h3><p>유년기, 소년기, 청년기, 중년기, 장년기, 노년기로 나누되, 생년월일로 계산한 현재 만 나이부터 앞으로의 흐름을 보여 줍니다. 이 연령 구간은 몽몽이의 보기 편한 구분입니다. 계산 가능한 대운은 오늘 이후 해당 연령대에 겹치는 구간만 함께 보여 줍니다.</p><h3>운세를 활용하는 방법</h3><p>십성은 일간과 다른 천간의 관계를 나타내는 전통 명칭입니다. 대운은 선택한 전통 방향에 따라 약 10년 단위의 흐름으로, 세운과 월운은 절기를 기준으로 나타냅니다. 아래 결과는 전통적 상징을 일상 속 질문으로 풀어낸 참고용 해석이며, 미래를 과학적으로 예측하지 않습니다. 건강·재물·관계에 관한 중요한 결정을 대신할 수 없습니다.</p>
  </article>`
};
export const sajuResultPage={
  title:'나의 사주 결과 | 몽몽이',
  description:'입력한 생년월일과 출생 시각으로 계산한 개인 만세력과 성향·취향·성장기의 이야기 및 전통 사주 풀이.',
  html:`<header class="saju-hero result-hero"><span>몽몽이 사주</span><h1 id="saju-result-title">나의 사주 결과</h1><p id="saju-result-subtitle">만세력을 계산하고 있어요.</p></header>
  ${loaderMarkup}
  <div id="saju-result" aria-live="polite" aria-busy="false"></div>
  <noscript><p>결과를 보려면 JavaScript를 활성화해 주세요.</p></noscript>
  <p class="saju-note" id="saju-save-status" role="status"></p><div class="saju-actions" id="saju-actions"><a class="saju-primary" href="/ko/saju/" id="saju-restart">다른 사주 보기</a><a class="saju-primary secondary-style" href="/ko/saju/compatibility/">궁합 보기</a><button type="button" id="saju-delete">이 사주 기록 삭제</button></div>
  <p class="saju-note">운세는 전통 문화에 기반한 오락·자기 성찰용 참고 자료입니다. 미래를 보장하지 않으며 건강, 투자, 중요한 의사결정의 근거로 사용하지 마세요.</p>`
};

export const sajuPageEn={
 title:'Free Korean Four Pillars (Saju) Birth Chart & Life Reading | Mongmong',
 description:'A free English Four Pillars birth chart, five elements, personality and interests, lifetime stages, annual and monthly readings. Use local birth time. No account required.',
 html:`${readingTabs("en")}<header class="saju-hero"><img src="/mongmongi-mascot.webp" width="100" height="115" alt=""><span>Mongmong Four Pillars</span><h1>Your Four Pillars reading</h1><p>Explore the traditional Korean birth chart known as Saju, your symbolic personality story, and the stages of your life.</p></header>
 ${loadingMarkup("en")}<article class="saju-form-card"><h2>Tell us about your birth</h2>
 <form id="saju-form" autocomplete="off">
 <label for="saju-name">Name or nickname <small>(optional)</small></label><input id="saju-name" maxlength="24" placeholder="Your name" autocomplete="off">
 <fieldset><legend>Birth date</legend><div class="saju-options"><label><input type="radio" name="calendar" value="solar" checked> Gregorian</label><label><input type="radio" name="calendar" value="lunar"> Korean lunar</label></div>
 <label for="saju-date" class="sr-only">Birth date (year-month-day)</label><input id="saju-date" type="text" required inputmode="numeric" maxlength="10" placeholder="YYYY-MM-DD" aria-describedby="saju-date-help"><small id="saju-date-help">1900 onward · YYYY-MM-DD or eight digits</small><label class="saju-check" id="saju-leap-label" hidden><input type="checkbox" id="saju-leap"> Leap lunar month</label></fieldset>
 <fieldset><legend>Local birth time</legend><div class="saju-time"><input id="saju-time" type="time" aria-label="Birth time" required><label class="saju-check"><input id="saju-unknown" type="checkbox"> Time unknown</label></div><label for="saju-zone">Birthplace time zone</label><select id="saju-zone">${timezoneOptions("en","America/New_York")}</select><small>Enter local clock time at the place of birth. Outside Korea, historical time zones and daylight saving are included.</small></fieldset>
 <fieldset><legend>Traditional ten-year cycle direction <small>(optional)</small></legend><div class="saju-options"><label><input type="radio" name="direction" value="" checked> Skip</label><label><input type="radio" name="direction" value="male"> Male</label><label><input type="radio" name="direction" value="female"> Female</label></div><small>These traditional choices affect the cycle direction only. You can skip this and still get a birth chart and life reading.</small></fieldset>
 <p class="saju-note">No account is needed. Calculations happen in your browser. Your latest 10 readings are saved under My readings; delete them after using a shared device. Your birth details are not sent to the server.</p>
 <button type="submit" class="saju-primary" disabled>Read my Four Pillars</button><p class="saju-state" role="status">Free to use · rewarded ads are not enabled.</p><p id="saju-error" role="alert" class="saju-error" hidden></p>
 </form><noscript><p>JavaScript is needed to calculate your birth chart. You can still read the explanation below.</p></noscript></article>
 <article class="saju-editorial"><h2>What is Korean Saju?</h2><p>Saju, sometimes written as Four Pillars or BaZi, is a traditional East Asian system that describes the year, month, day and hour of birth using heavenly stems and earthly branches. Each pillar has two characters. The day stem is the reference point for the five elements and traditional relationships between the characters.</p><h3>How Mongmong calculates the chart</h3><p>Gregorian dates and Korean lunar dates are supported. The year and month pillars change at solar-term boundaries. The day pillar changes at local civil midnight; the hour pillar follows two-hour intervals. Korean births use the original fixed UTC+9 convention. Outside Korea, IANA time zones account for historical offsets and daylight saving. This does not include true solar-time corrections or traditions that change the day at 11 p.m.</p><p>Calendar conversions use <a href="https://github.com/usingsky/korean_lunar_calendar_js">Korean Lunar Calendar</a>, and solar terms use <a href="https://github.com/cosinekitty/astronomy">Astronomy Engine</a>. Missing birth hours and uncertain solar-term boundaries are identified instead of guessed.</p><h3>Five elements and life stages</h3><p>Wood, fire, earth, metal and water are symbolic categories. The visible element counts describe the available birth characters; they are not a measure of health or personality. Life stages are convenient age bands chosen by Mongmong. The reading begins with your current age and includes calculated ten-year cycles when the required details are available. Annual and monthly themes use traditional solar terms.</p><h3>How to use a reading</h3><p>Compare the story with your own experiences. This is a cultural self-reflection and entertainment tool, not a scientific prediction or a substitute for important medical, financial or relationship decisions.</p><p><a href="/en/saju/compatibility/">Read compatibility with someone else</a></p></article>`
};
export const sajuResultPageEn={
 title:'Your Four Pillars Reading | Mongmong',
 description:'A private individual Four Pillars chart with personality and interests, life stages, annual and monthly themes.',
 html:`<header class="saju-hero result-hero"><span>Mongmong Four Pillars</span><h1 id="saju-result-title">Your reading</h1><p id="saju-result-subtitle">Calculating your birth chart.</p></header>${loadingMarkup("en")}<div id="saju-result" aria-live="polite" aria-busy="false"></div><noscript><p>Enable JavaScript to see your result.</p></noscript><p class="saju-note" id="saju-save-status" role="status"></p><div class="saju-actions" id="saju-actions"><a class="saju-primary" href="/en/saju/" id="saju-restart">Read another chart</a><a class="saju-primary secondary-style" href="/en/saju/compatibility/">Read compatibility</a><button type="button" id="saju-delete">Delete this reading</button></div><p class="saju-note">Traditional cultural entertainment and self-reflection. Not a prediction or advice for important decisions.</p>`
};
