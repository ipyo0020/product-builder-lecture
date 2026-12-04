# 비회원 보안 및 OpenAI 운영 한도

## 배포 설정

1. Cloudflare Pages와 정기 실행 Worker에 같은 D1을 `HALL_DB`로 연결한다. Preview와 Production 사이에서는 DB와 Secret을 분리한다. `npx wrangler d1 migrations apply mongmong-hall --remote`를 배포 환경별로 실행해 `0003_hall_privacy.sql`까지 적용한다. 로컬 테스트는 `--local`을 사용한다.
2. Cloudflare Turnstile에서 Managed 위젯을 만들고 실제 HTTPS 호스트를 허용 목록에 추가한다. Pages에서 공개 변수 `TURNSTILE_SITE_KEY`와 비밀 변수 `TURNSTILE_SECRET_KEY`를 설정한다. Siteverify는 현재 요청의 호스트명과 해당 요청 유형(`initial` 또는 `lucky_numbers`)을 확인한다. 프록시 때문에 요청 URL과 실제 위젯 호스트명이 다른 단일 호스트 배포에서는 `TURNSTILE_HOSTNAME`을 지정한다.
3. Pages Secret에 별도의 고엔트로피 `MONGMONG_SESSION_SECRET`과 `SECURITY_ADMIN_SECRET`을 설정한다. 관리자 키를 환경별로 분리하고 서버 로그, 브라우저 저장소, Git에 기록하지 않는다. 기존 `OPENAI_API_KEY`와 `DREAM_AI_ENABLED=true`를 사용한다. 필수 설정이 없으면 서버는 실제 OpenAI 호출을 허용하지 않는다.
4. [명예의 전당 Worker](hall-of-fame.md)를 재배포한다. 같은 예약에서 만료 데이터를 정리한다. Hall 공식 결과 연동을 준비 중이라면 Worker에 `HALL_SYNC_ENABLED=false`를 설정해 보안 정리만 실행할 수 있다.
5. 광고를 운영하는 경우 검증 어댑터를 새 허가 ID 계약에 맞춘다. 서버가 발급한 허가 ID와 공급사의 보상 이벤트 모두를 대조한 뒤에만 보상 콜백에 서명한다. 공급사 정책과 배포 환경의 서버측 검증을 확인하기 전에는 실제 보상 공개를 활성화하지 않는다.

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
