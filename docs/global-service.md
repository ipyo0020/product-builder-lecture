# MONGMONG AI 글로벌 프런트엔드

## 기존 사이트와 이번 변경

기존 사이트는 단일 HTML, CSS, 브라우저 JavaScript, WebP 캐릭터와 배경, 초성별 JavaScript 사전 데이터로 동작했다. 꿈 예시 입력, 감정 선택, 음성 입력, 사전 검색과 초성 탐색, 결과 및 공유를 제공했다. 캐릭터와 화면 스타일, 기존 사전 데이터, 검색 및 브라우저 입력 흐름을 재사용했다. 작업 전 HTML은 임시 위치에 복사했다. 이 작업공간에는 사용할 수 있는 로컬 Git 메타데이터가 없다.

- `index.html`은 기존 화면과 새 UI의 진입점이다. `app/global.js`는 복권 결과, 명예의 전당, 보상형 질문, 개인정보 선택, 개발 설정을 렌더링한다.
- `app/mock.js`는 해몽과 광고 시뮬레이션만 제공한다. 꿈과 메시지, 공개 검토 선택은 탭 메모리에서 관리한다. 언어, 복권 종류, 분석 도구 선택만 브라우저에 보관한다.
- `app/locales/`에 한국어·영어 화면 문구, 예시 해몽과 사전 콘텐츠를 관리한다. 추가 언어를 등록할 때 로케일 목록, 언어별 콘텐츠 변형, 언어 설정과 정적 페이지 빌드를 함께 확장한다.
- `app/config.js`의 플래그로 UI를 제어한다. 개발 도구와 광고 보상은 로컬 루프백 및 전용 Cloudflare Pages `demo` 브랜치 별칭에서 작동한다. Pages 미리보기 브랜치가 활성화되면 `https://demo.product-builder-lecture-5sa.pages.dev/ko/#demo`에서 기능 체험을 열 수 있다. 운영은 사전과 안내를 제공한다. 기존 GTM과 Clarity는 선택적 분석에 동의한 운영 브라우저에서만 실행한다. GTM 컨테이너 안의 실제 태그도 운영 출시 전 별도로 점검해야 한다.
- 복권 결과 응답은 모의 데이터를 포함하지 않는다. 모의 통계, 번호와 사례는 개발 화면의 예시 데이터 선택에서만 표시한다.

## Pages 빌드와 데이터 공급처

`npm test`와 `npm run build`를 실행한다. Pages 프로젝트의 루트는 저장소 루트이며 빌드 명령은 `npm run build`, 출력은 `dist`다. Pages가 루트의 `functions/`를 빌드한다. 공개 정적 출력에 서버 코드, 문서 또는 Git 메타데이터를 복사하지 않는다. 로컬에 Wrangler가 설치되어 있으면 `npm run dev -- --binding LOTTERY_LIVE=true`로 API와 시뮬레이션 UI를 실행할 수 있다. 배포 환경의 `LOTTERY_LIVE`는 검토가 끝날 때까지 설정하지 않는다. 첫 방문의 복권 기본값은 한국 Lotto 6/45, 미국 Powerball이다. 사용자가 저장한 선택을 우선한다. Cloudflare 국가 정보가 제공되지 않으면 브라우저 언어와 수동 복권 선택을 사용한다.

- [뉴욕주 Powerball 공개 데이터](https://data.ny.gov/d/d6yy-54nr)와 [뉴욕주 Mega Millions 공개 데이터](https://data.ny.gov/d/5xaw-6ayf)의 SODA JSON API를 사용한다. 식별자는 해당 공급처에서 제공하는 추첨일이다. 검증한 번호 규칙 구간은 Powerball 2015-10-07 이후와 Mega Millions 2017-10-31 이후다. 추첨시간은 [Ohio Lottery 공식 일정](https://www.ohiolottery.com/winning-numbers/drawings/draw-games-schedule)을 기준으로 현지 시간대에서 계산한다.
- 공개 데이터셋과 [OPEN-NY 이용약관 항목](https://data.ny.gov/dataset/OPEN-NY-Terms-Of-Use/77gx-ii52)을 확인했다. 개발 환경에서 약관 원문 PDF를 가져올 수 없어 상업적 이용과 재게시 범위의 최종 확인은 보류한다. 미국 소스의 운영 활성화 전 약관 원문과 데이터셋별 예외를 확인하고 출처를 계속 표시한다.
- Lotto 6/45는 동행복권 홈페이지의 [최신 결과 JSON](https://www.dhlottery.co.kr/lt645/selectPstLt645Info.do)과 회차별 JSON으로 조회한다. 최신 응답을 2026-12-03에 확인했다. 웹사이트 내부 조회 경로이며 공식 공개 API 계약이나 상업적 재게시 허가를 확인하지 못했다. 자동 조회는 기존 `LOTTERY_LIVE=true`와 별도 `LOTTERY_KR_LIVE=true`가 함께 설정된 환경에서만 실행한다. 로컬 확인은 `npm run dev -- --binding LOTTERY_LIVE=true --binding LOTTERY_KR_LIVE=true`로 실행한다. 설정이 꺼져 있거나 응답이 없으면 날짜와 출처를 붙인 최근 개별 확인 결과를 표시하며 최신 자동 결과로 표현하지 않는다.
- `GET /api/context`는 접속 국가와 실제 복권 기능 설정을 반환한다. `GET /api/lottery?game=powerball|mega|lotto645&before=YYYY-MM-DD`는 서버 설정을 먼저 검사한다. 정상 응답은 `kind`, `draws`, `updatedAt`, 다음 추첨 표준 일정, 출처 및 다음 페이지 커서를 포함한다. 공식 피드 데이터는 5분 동안 재사용하며, 일시 실패 시 최대 24시간 보관한 데이터와 상태를 표시한다. 게시 지연과 최초 요청 실패는 구분한다. 캐시는 데이터센터별 캐시이며 영구 기록을 보장하지 않는다. 다음 일정은 정규 일정이므로 특별 변경을 반영하려면 향후 공식 일정 피드가 필요하다.

## 데이터 모델 초안

Supabase/Postgres를 사용할 경우 아래 모델을 기준으로 마이그레이션과 접근 정책을 설계한다. ID는 UUID, 시각은 UTC `timestamptz`를 사용한다. 게임 규칙과 공개 상태에는 별도 버전을 둔다.

| 테이블 | 주요 필드와 관계 |
| --- | --- |
| anonymous_sessions | id, token_hash, created_at, last_seen_at, expires_at. 서명된 HttpOnly 쿠키로 식별하고 IP와 분리 |
| dream_sessions | id, anonymous_session_id, locale, dream_text, created_at, delete_after. 접근 제한된 원문 |
| dream_messages | id, dream_session_id, role, body, locale, created_at, reward_id. 응답에만 보상 FK 연결 |
| lottery_games | id, country, name, public_source, schedule, zone, enabled |
| lottery_rules | id, game_id, effective_from, effective_until, main_pool, special_pool, tiers. 유효기간 중복 금지 |
| lottery_draws | id, game_id, rule_id, provider_draw_id, cutoff_at, draw_at, numbers, special, provenance, verification_state. game_id와 provider_draw_id 조합 고유 |
| lottery_entries | id, dream_session_id nullable, game_id, rule_id, draw_id, generated_at, numbers, special. 꿈별 조합 하나, 서버만 생성 |
| lottery_matches | id, entry_id, draw_id, tier, matched_numbers, matched_special, computed_at. entry_id와 draw_id 조합 고유 |
| ad_rewards | id, dream_session_id, provider_event_id unique, state, expires_at, question_request_id unique, verified_at, consumed_at |
| ai_usage | id, request_id unique, model, input_tokens, output_tokens, estimated_cost, status, created_at. 원문 제외 |
| publication_consents | id, dream_session_id, entry_id, purpose, consent_version, granted_at, revoked_at, review_status, reviewed_by, redacted_snapshot |
| service_settings | key, typed_value, revision, enabled, scope, updated_by, updated_at |

꿈 원문과 답변은 기본적으로 짧게 보관하고 사용자 삭제나 만료 시 삭제한다. 번호 데이터와 연결을 끊고 최소 집계 자료만 보관한다. 공개본은 익명화한 스냅샷만 사용하며 동의 철회 시 즉시 숨긴다. 번호 기록의 생성 시각과 조합은 변경 불가로 제한한다. 회차 수정은 감사 이력과 재집계를 남긴다. 보관 기간의 확정은 출시 전 정책 검토에 따른다.

## 다음 서버 연결

1. Cloudflare Pages Functions를 브라우저와 동일 출처 API로 유지한다. 세션 쿠키와 설정 판정을 이 계층에 두고, Supabase는 저장소 후보로 검토한다. 정시 수집과 재집계는 독립적인 Workers Cron이 적합하다. Supabase Edge Functions는 DB와 가까운 내부 처리에 선택적으로 사용한다.
2. 최초 해몽 요청에 언어, 꿈, 감정 전달. 응답을 제목, 종합, 전통, 심리, 상징, 관련 생활 영역, 메시지, 질문 3개로 구조화한다. 생활 영역은 관련 있는 영역만 포함한다. 추가 답변은 세션 ID, 질문, 보상 식별자와 요청 멱등키를 받는다. 시스템 지침은 꿈과 사용자 질문을 데이터로 취급하고 미래 단정과 진단을 피한다. 번호 정합성은 버전별 서버 로직으로 검증한다.
3. 최초 해몽은 무료로 처리한다. 추가 질문에 대해 공급처가 지원하는 공식 검증을 거쳐 보상을 승인한다. 같은 세션의 검증된 보상과 특정 질문 요청을 원자적으로 예약하고, 답변이 실패하면 해당 요청에 같은 보상을 유지한다. 성공 응답만 보상 소진을 확정하고 동일 요청 재전송에는 저장된 결과를 돌려준다. 일일 개인 무료 해몽 제한 대신 자동화 방지와 전체 비용 제한을 서버에서 적용한다.
4. 번호 생성 시각과 회차를 서버에서 확정하고 공인 마감 전 생성분만 집계한다. 결과 수집에 실패하면 관리자 권한으로 출처와 검증 상태를 갖춘 추첨을 입력하고 해당 회차를 다시 집계한다. 공개 동의와 검토 승인을 모두 충족한 익명 스냅샷만 게시한다.
5. 관리자 인증과 역할 검증, 데이터 접근 정책, 비용 및 요청 제한, 감사 로그와 운영 설정 저장을 붙인다. 계정은 Cloudflare, Supabase, OpenAI API, 승인된 Google AdSense 및 Ad Manager가 별도로 필요하다. 쿠팡 제휴를 실제 사용할 경우 기존 승인 계정과 고지를 확인한다. 한국 복권 데이터 공급처나 계약이 필요할 수 있다. 비밀키는 서버 환경변수 또는 시크릿에만 보관한다.

## 최초 AI 보고서 연동

`POST /api/dream`은 선택 언어와 꿈 내용을 받아 OpenAI Responses API에서 JSON Schema 기반 보고서를 생성한다. 서버는 요청 크기와 출력 형식을 검증하고, 입력·답변·토큰을 로그에 남기지 않는다. OpenAI 호출은 `store:false`를 사용한다. 제공자의 별도 데이터 보관 정책은 운영 개인정보 처리방침에 반영해야 한다.

Cloudflare Pages 프로젝트의 **Settings → Variables and Secrets**에서 다음 값을 해당 환경에 설정하고 재배포한다.

- `OPENAI_API_KEY`는 OpenAI 프로젝트의 API 키를 **Secret**으로 추가한다. 저장소나 브라우저 번들에는 넣지 않는다.
- `DREAM_AI_ENABLED=true`는 처음 해몽 버튼을 활성화한다.
- 해몽과 행운 번호에 `gpt-6-luna`, 추론 노력 `medium`, 출력 장황함 `high`, `store:false`를 적용한다. 시스템 프롬프트는 서버의 `server/dream/MongMong_System_Prompt_V4.1_FINAL.js`에서 읽는다.
- `DREAM_LUCKY_ENABLED=true`는 별도의 `lucky_numbers` 요청을 허용한다. 서버가 복권 규칙과 번호별 근거를 검사한다. 검증된 문헌 데이터가 아직 연결되지 않아 자체 상징 및 보완 번호만 허용한다.

운영에 공개하기 전 `/api/dream`에 Cloudflare 요청 제한과 OpenAI 프로젝트 사용량 모니터링을 설정한다. 동일 출처 검사와 요청 크기 제한은 자동화 방어를 대신하지 않는다. 실제 응답에는 추가 질문이 없다. 서버에서 AI를 활성화한 환경에서는 보안 설정까지 완료하면 실제 요청을 사용하고, 정적 프리뷰는 시뮬레이션을 제공한다. 행운 번호 공개에는 명예의 전당 보상 검증 연결이 필요하다. [명예의 전당 운영 문서](hall-of-fame.md)를 참고한다.
