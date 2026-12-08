# 비회원 보안 및 OpenAI 운영 한도

## 배포 설정

1. Pages Production은 루트 `wrangler.jsonc`의 `env.production.d1_databases`로 `mongmong-production`을 `HALL_DB`에 연결한다. Live Preview는 `config/live-preview/wrangler.jsonc`의 별도 로컬 DB와 별도 Secret을 사용한다. 운영 바인딩을 배포하기 전에 아래 명령으로 운영 D1에 `0001`부터 `0003`까지 적용한다.
2. 운영 Turnstile 위젯에 `mongmongai.com`을 허용하고 Pages Production에 `TURNSTILE_SITE_KEY`와 `TURNSTILE_SECRET_KEY`를 설정한다. Siteverify는 요청 호스트명과 작업 종류를 검사한다. 기존 `TURNSTILE_HOSTNAME`이 설정돼 있다면 운영 주소와 일치하는지 확인한다.
3. Pages 프로젝트 이름은 `product-builder-lecture`이며, 운영 해몽 플래그는 루트 `wrangler.jsonc`의 `env.production.vars.DREAM_AI_ENABLED`에서 관리한다. 이전에 같은 이름을 Pages Secret으로 등록했다면 일반 변수와 중복 등록하지 않도록 해당 플래그의 Secret 항목만 제거한 뒤 배포한다. `OPENAI_API_KEY`와 `MONGMONG_SESSION_SECRET`은 Pages Secret으로 관리한다. `SECURITY_ADMIN_SECRET`은 관리자 화면을 사용할 때만 필요하다. 환경별 Secret은 서버 로그, 브라우저 저장소, Git에 기록하지 않는다.
4. 운영에서 `LOTTERY_LIVE`, `LOTTERY_KR_LIVE`, `DREAM_LUCKY_ENABLED`는 미설정 또는 `false`로 유지하고, 보상 콜백을 활성화하는 `HALL_REWARD_SECRET`은 설정하지 않는다. 별도 [명예의 전당 Worker](hall-of-fame.md)를 보안 정리용으로 운영할 경우 동일한 운영 D1에 연결하고 `HALL_SYNC_ENABLED=false`를 사용한다.

```sh
npx wrangler d1 migrations apply mongmong-production --env production --remote
npx wrangler d1 migrations list mongmong-production --env production --remote
```

운영 배포 후 `https://mongmongai.com/api/context`에서 `dreamReports: true`, `liveLottery: false`, `dreamLucky: false`를 확인한다. 이 응답은 구성 유무만 알려준다. `dreamReports: false`이면 운영 Functions 로그의 `Mongmong dream readiness` 항목에서 플래그, OpenAI 키, D1, 세션 Secret과 Turnstile 키의 존재 여부를 불리언으로 확인할 수 있다. 실제 검증을 위해 공식 홈페이지에서 개인정보가 없는 짧은 예시 꿈을 브라우저로 한 번 제출해 Turnstile과 OpenAI 응답까지 확인한다.

세션 쿠키는 최초 앱 접속 시 `/api/context`에서 발급되며 `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/` 속성과 24시간 만료를 사용한다. 실제 보안 흐름은 HTTPS Pages 또는 HTTPS 개발 주소에서 검증한다. `npm run preview`는 정적 화면과 예시 데이터용이다.

## 운영 한도 변경

홈페이지 URL의 `#admin`에서 **서버 요청 및 비용 한도**를 열고 관리자 키로 현재 설정을 불러온다. 이 화면에서는 현재 UTC 일자의 호출 수, 추정 비용과 예약액, 광고 보호 신호 수를 확인하고 서버 한도를 변경할 수 있다. 기존 개발용 UI의 예시 설정은 서버 예산에 영향을 주지 않는다.

| 기본값 | 한도 |
| --- | --- |
| 일일 OpenAI 호출 | 1,000건 |
| 일일 OpenAI 비용 | USD 5 |
| 해몽 시도 | 세션당 분당 6회, IP당 분당 30회 |
| 광고 시도 | 세션당 10분에 6회, IP당 10분에 15회 |

하루는 UTC 자정에 바뀐다. 0으로 설정하면 대응하는 요청을 차단한다. 요청 시작 전에 D1이 호출 건수와 최대 출력 토큰을 포함한 비용 추정치를 한 번에 예약한다. 성공한 응답에서 사용량이 확인되면 보수적으로 계산해 정산한다. 시간 초과 등 사용량을 확인할 수 없는 요청은 예약액을 유지한다. 추정치는 GPT-6 Luna 표준 텍스트 요율과 캐시 쓰기 상한을 바탕으로 하며 청구서에는 계정별 설정 차이가 있을 수 있다. 한도를 낮추면 이후 호출에 적용된다.

호출 전에 브라우저 확인 토큰의 사용자 지정 동작, 호스트, 성공 여부를 검사하고 D1에서도 한 번만 받아들인다. 동일 익명 세션은 해몽을 한 번에 하나만 실행할 수 있다. 완료된 동일 요청은 세션이 만료될 때까지 재호출하지 않는다. 국가나 호스팅 경로에 따라 대량 트래픽이 들어오는 운영 환경에서는 Pages 앞단의 Cloudflare Rate Limiting도 적용해 서버에 도달하는 전체 요청 수를 제한할 수 있다. Turnstile·OpenAI·광고 콜백의 요청 본문이나 인증 헤더를 애플리케이션 로그로 수집하지 않는다.

## 데이터 보관과 광고 검증

- 꿈 원문과 일반 해몽은 장기 서버 저장소에 보관하지 않는다. 페이지 메모리에서 사용하며, 필요한 데이터만 `store:false`를 설정한 OpenAI Responses API에 보낸다. OpenAI 기본 정책상 악용 모니터링 로그에는 별도의 보관 기간이 적용될 수 있다.
- IP 제한에는 키를 적용한 날짜별 IP 식별값을 사용한다. 제한 카운터는 1분 또는 10분 구간이 끝나면 만료되고, Turnstile 토큰의 키 적용 해시는 10분 후 만료된다. 동일 요청 해시와 세션 내 번호 복구는 24시간 세션 만료까지 유효하다. 예약 Worker가 만료 항목을 정리하며, 집계된 예산 및 광고 보호 신호는 30일간 보관한다.
- 광고 허가는 익명 세션 및 해당 꿈에 묶이며 최대 15분 유효하다. 서명되지 않은 콜백과 잘못된 세션, 허가 ID, 공급사 이벤트를 차단한다. 제한에 걸린 광고 시도와 서명된 콜백 중 검증에서 거부된 시도는 집계만 남긴다. 게임을 바꿔 같은 꿈의 번호를 다시 요청해도 최초 번호를 반환한다. 브라우저 탭에는 이전 번호 확인용 서명 조회 코드만 저장한다.
- 명예의 전당 번호 기록과 보상 감사 정보는 별도로 관리한다. 실적에 연결되지 않은 오래된 보상 이벤트는 30일 후 삭제한다. 공개 신청한 이야기는 일치 및 익명화 검토 전에는 공개하지 않으며, 기록 관리 코드로 철회하거나 삭제할 수 있다. 번호·회차 등 검증 정보와 검토 대상 꿈의 보관 규칙은 [명예의 전당 운영 문서](hall-of-fame.md)를 참고한다.

[Cloudflare Turnstile 서버 검증](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/) · [OpenAI GPT-6 Luna 요율](https://developers.openai.com/api/docs/models/gpt-6-luna) · [OpenAI API 데이터 정책](https://developers.openai.com/api/docs/guides/your-data)

## 피클 전용 브라우저 인증

모든 피클 비서는 같은 인증키를 사용합니다. 각 브라우저는 IP나 브라우저 종류에
묶이지 않는 독립 세션을 받습니다. 새로 로그인해도 다른 브라우저의 세션은 유지됩니다.
활성 비서 수에는 제한이 없습니다.

피클 전용 브라우저 프로필에서 `https://mongmongai.com/api/pickle/login`을 열고 인증키를
입력합니다. 발급된 HttpOnly 쿠키는 로그인 후 최대 24시간 동안 유지되며, 키가 그 전에
만료되면 함께 만료됩니다. 피클은 해몽과 꿈 카드 생성에 사용할 수 있습니다. 피클로
로그인한 상태에서는 광고 보상 및 행운번호 발급이 차단됩니다. 관리자와 운영 DB에는
별도의 권한이 필요합니다.

피클 해몽 한도는 세션·브라우저·키 교체와 관계없이 UTC 자정(한국 시간 오전 9시)에
초기화되는 하루 총 30회입니다. 검증을 마치고 일일 한도를 예약한 시도를 집계하며,
상위 서비스 호출이 실패해도 예약을 유지합니다. 서비스 전체 비용 한도도 적용됩니다.

### 7일 키를 365일 키로 교체

1. 운영자가 신뢰할 수 있는 터미널에서 아래 명령으로 새 키와 생성 시점부터 365일 후의
   만료 시각을 한 줄로 생성합니다. 출력 전체는 비밀로 취급합니다.

   ```bash
   node -e 'const {randomBytes}=require("node:crypto"); console.log(randomBytes(32).toString("hex")+"."+(Math.floor(Date.now()/1000)+365*86400))'
   ```

2. Cloudflare Workers & Pages → `product-builder-lecture` → Settings → Variables and
   Secrets → Production에서 암호화된 `PICKLE_CREDENTIAL` 값을 출력 전체로 교체합니다.
3. GitHub Actions의 **Cloudflare production** 워크플로에서 최신 `main`을 배포합니다.
   운영에 새 Secret이 반영되는 즉시 기존 쿠키는 이후 요청에서 무효가 됩니다.
4. 비서에는 점 앞의 64자리 키만 비밀 저장소로 전달합니다. 각 비서는 새 키로 로그인합니다.

키를 폐기할 때는 Production에서 `PICKLE_CREDENTIAL`을 삭제하고 재배포합니다. 이전
Secret 값을 다시 사용하면 해당 값으로 서명된 유효기간 내 쿠키가 다시 인정될 수
있으므로 교체할 때마다 새 난수 키를 생성합니다.

### 로그인 403 추적

이전 로그인 페이지의 `Referrer-Policy: no-referrer`는 브라우저 폼 POST의 Origin을
`null`로 바꿀 수 있었습니다. 로그인 페이지는 이제 `same-origin`을 사용하며
서버는 계속 `https://mongmongai.com`만 허용합니다. 로그인 403이 발생하면 해당
응답의 `CF-Ray`로 Functions 로그의 `mongmong_pickle` / `login_denied` 이벤트를
찾습니다. `reason` 값으로 출처 오류, Secret 누락·형식·만료, 키 불일치를 구분합니다.
