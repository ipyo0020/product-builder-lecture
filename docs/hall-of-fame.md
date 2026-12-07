# 명예의 전당 운영

명예의 전당은 Cloudflare Pages Functions, D1, 별도의 정기 실행 Worker를 사용한다. 먼저 [익명 세션과 운영 한도 설정](security.md)을 적용한다. 정적 프리뷰에서도 공식 조회 화면, 0건 통계와 라벨이 있는 가상 예시를 확인할 수 있다. 활성화된 D1에서 검증이 끝난 기록은 공식 조회가 일시적으로 지연되어도 계속 조회할 수 있다.

## 저장과 집계

- 광고 서버가 검증한 이벤트 1개와 서버가 서명한 꿈 세션 1개당 번호 공개 1회만 인정한다. 서명은 꿈 내용을 해시에 묶는다. 서버가 결과를 공개하기 전에 조합, 회차, 생성·공개 시각과 버전을 D1에 기록한다. 생성 기록은 업데이트할 수 없고, 삭제 후에도 보상 재사용을 막는 익명 소진 기록을 유지한다.
- 한국 Lotto 6/45는 동행복권의 정규 일정과 한국시간 토요일 20:00 판매 마감을 사용한다. 마감 이후에는 다음 회차에 배정한다. 동기화는 동행복권의 공식 결과를 가져와 서버에서 1~5등을 판정한다. 이미 처리한 조합의 결과는 재실행 시 중복 생성되지 않는다. 공식 조회 실패 시 기존 확인 기록을 유지하고 다음 정기 실행에서 다시 시도한다.
- 공식 결과 확인 시각은 동행복권 원본의 게시 시각이 아니라 동기화 Worker가 최초로 확인한 시각이다. 번호 조합이 동일한 별도 세션은 총 제공 건수에 각각 포함되고 고유 조합 건수에는 한 번만 포함된다.
- 공식 결과와 일치하면 이용자 등록 없이 번호·회차·등수와 통계를 공개한다. 정확한 생성·공개 시각과 세션 식별자는 공개 API에서 제외한다.
- 꿈 공개 범위를 선택한 경우에만 검토용 꿈과 해몽을 저장한다. 일치하지 않은 꿈 자료는 비교 완료 7일 후 정리한다. 익명 요약만 승인하면 검토용 원문·전체 해몽·번호 설명을 폐기한다. 공개 철회 시 이야기를 삭제하며, 개인정보 삭제 시 공개용 이야기를 삭제하고 검증 기록에서 기존 관리 코드와 번호 복구를 분리한다. 번호·회차·등수와 집계는 유지한다.
- 실제 기록 집계와 공개 동의는 한국 Lotto 6/45부터 적용한다. 미국 두 게임의 공식 추첨 조회와 기존 게임별 번호 규칙은 유지한다. 검증된 광고 보상 어댑터를 연결하면 미국 게임도 번호를 제공할 수 있으며 명예의 전당 통계에는 포함하지 않는다.

## D1 및 Worker 설정

1. Cloudflare에서 D1 데이터베이스를 만든다. 기존 Pages의 `wrangler.jsonc`에 아래 항목을 추가한다. 데이터베이스 ID는 배포 환경별 실제 값으로 교체한다.

   ```json
   "d1_databases": [
     {
       "binding": "HALL_DB",
       "database_name": "mongmong-hall",
       "database_id": "<D1 database ID>",
       "migrations_dir": "migrations"
     }
   ]
   ```

2. 프로젝트 루트에서 `npx wrangler d1 migrations apply mongmong-hall --remote`를 실행한다. 로컬 검증에는 `--local`을 사용한다. 개발용 또는 미리보기 환경의 DB와 비밀값은 운영과 분리한다.
3. `workers/wrangler.hall-sync.example.jsonc`를 같은 디렉터리의 `wrangler.hall-sync.jsonc`로 복사하고 같은 D1의 ID를 넣는다. `npx wrangler deploy --config workers/wrangler.hall-sync.jsonc`로 동기화 Worker를 배포한다. 예약은 UTC 5분 간격(`*/5 * * * *`)이다. 기존 Worker를 갱신할 때는 동일한 이름과 D1 바인딩을 사용한다. 로그에서 동행복권 요청 성공과 최신 회차 저장을 확인한다.
4. Pages 환경에 `HALL_ENABLED=true`, `HALL_SESSION_SECRET`, `HALL_REWARD_SECRET`, `HALL_REVIEW_SECRET`을 구성한다. 세 Secret에는 각각 독립적인 고엔트로피 값을 사용한다. 공식 조회 UI는 기존 `LOTTERY_LIVE=true` 및 `LOTTERY_KR_LIVE=true` 설정을 사용한다. AI는 기존 `DREAM_AI_ENABLED`와 `OPENAI_API_KEY`를 사용한다.
5. 광고 정책 적합성 및 공급사의 서버측 검증을 확인한 뒤에만 광고 어댑터를 연결하고 `HALL_REWARDED_ADS_ENABLED=true`와 `DREAM_LUCKY_ENABLED=true`를 모두 활성화한다. 검증 전에는 두 설정을 활성화하지 않는다. 일반 AdSense 배너와 보상 승인 경로는 별개다. 동기화가 성공한 적이 없거나 마지막 성공 후 48시간이 지나면 신규 보상 처리가 중단된다. 이미 검증한 기록은 조회할 수 있다. 무료 해몽은 계속 가능하다.

## 광고 어댑터 연결

공급사 SDK의 보상형 광고를 표시하는 후속 배포 코드에서 `window.mongmongReward.show({sessionId, receipt, permitId, signal})`를 제공한다. 함수는 사용자가 선택한 행운 번호 버튼에서만 호출된다. 세션 ID와 서버가 발급한 15분 유효 광고 허가 ID `permitId`를 광고 공급사의 검증 가능한 메타데이터와 연결한다. 공급사 서버의 공식 검증을 완료한 후 신뢰된 서버 어댑터가 다음 내용을 전송한다.

- `POST /api/hall/reward`
- 헤더 `X-Hall-Reward`에 `sign(HALL_REWARD_SECRET,{kind:'reward',receipt,eventId,permitId})`의 반환값을 설정한다. 서명 규격은 `server/hall.js`에 있으며 `eventId`에는 공급사가 발행한 고유 이벤트 ID를 사용한다.
- 어댑터는 제공된 보상 메타데이터의 세션 ID와 광고 허가 ID를 모두 대조한다. 브라우저의 완료 이벤트나 사용자가 제공한 주장만으로 콜백에 서명하지 않는다. Secret은 서버 어댑터에서만 사용한다.
- 광고가 없으면 `no_ad`, 중도 종료하면 `cancelled` 코드로 reject하며 다른 오류는 다시 시도할 수 있게 표시한다. 신호가 취소되면 표시를 정리한다.
- `show`는 보상 확인 이후 resolve 하거나, 완료 이벤트가 먼저 “대기” 상태에 도달한 경우 사용자가 검증 완료 후 재시도할 수 있게 한다. 최초 광고가 취소되면 reject 한다. 보상 확인 전에는 API가 번호를 생성하지 않는다.

## 검토 및 익명 공개

운영자는 `Authorization: Bearer <HALL_REVIEW_SECRET>`으로 `GET /api/hall/manage`에 접근해 일치한 미검토 이야기와 이용자가 선택한 `publication_scope`를 확인한다. 이름, 연락처, 장소, 사건과 민감한 내용을 대조해 익명화한 뒤 `PUT /api/hall/manage`에 `{id,action:"approve",summary:{title,question,content,interpretation}}`를 보낸다. `question`은 실제로 담긴 질문을 익명화할 수 있을 때만 넣는다. 공개할 수 없으면 `{id,action:"reject"}`를 보낸다.

`full` 범위에 별도 동의한 경우에만 승인 요청에 공개할 `dream`, `report`, `reasons`를 함께 보낸다. 기존 동의는 익명 요약 범위로 분류되며 이전 승인 기록의 전체 공개는 새 정책에서 중단된다. 기존 승인 건을 요약으로 공개하려면 새 구조에 맞춰 검토한다.

이용자는 결과 화면에서 기록 관리 코드를 복사할 수 있다. **더보기 → 개인정보 관리**에서 이 코드로 공개 동의를 철회하거나 개인정보를 삭제할 수 있다.

## 공개 서비스 통계

홈페이지와 명예의 전당은 `/api/stats`의 집계값을 약 1분 간격으로 갱신합니다. 조회가 실패한 항목은 대시로 표시합니다.

- 방문은 공식 도메인에서 선택적 분석에 동의한 브라우저만 집계합니다. 한국 시간 날짜별로 브라우저당 한 건을 반영하며, 누적 방문은 일별 합계입니다. 브라우저에 저장된 무작위 식별자의 날짜별 HMAC만 중복 방지에 사용합니다. 이후 방문 처리 시 이틀 전부터의 중복 방지 키를 정리하고 일별 합계는 보관합니다.
- 해몽은 공식 도메인에서 최초 요청의 OpenAI 응답이 기존 검증을 거쳐 정상 해몽으로 완료된 건을 집계합니다. 과거 성공 건수를 검증할 원장이 없어 적용 시점부터 집계합니다.
- 명예의 전당은 추첨 전 공개된 조합만 집계합니다. 공개·추첨 시각을 검증할 수 있는 기존 로또 6/45 기록을 활용합니다. 추첨 전 공개 여부를 입증할 수 없는 기존 Powerball·Mega Millions 기록은 소급하지 않습니다. 공식 결과가 정정되면 동기화 및 캐시 갱신 후 집계에 반영됩니다.

### 운영 반영 순서

1. 개발 또는 Preview 전용 D1에서 `0004_service_visits.sql`, `0005_service_readings.sql`, `0006_service_hall.sql`을 적용하고 검증합니다.
2. 운영 반영을 승인한 뒤 현재 Wrangler 로그인 계정과 운영 바인딩을 확인하고, 아래 명령으로 운영 D1에 남은 마이그레이션만 적용합니다.
3. Pages와 기존 Hall Sync Worker를 배포합니다. Worker는 현재 운영 D1 바인딩과 기존 기능 설정을 그대로 사용합니다. 공식 결과 동기화가 실행되어야 신규 비교와 정정이 집계됩니다.

```sh
npx wrangler d1 migrations list mongmong-production --env production --remote
npx wrangler d1 migrations apply mongmong-production --env production --remote
```

마이그레이션은 기존 운영 데이터나 테이블을 삭제하지 않습니다. Pages 또는 Worker 코드를 롤백할 때도 신규 통계 테이블을 남겨 기존 집계 기록을 보존할 수 있습니다.


## 공식 당첨 결과 자동 갱신

Pages와 예약 Worker에 동일한 운영 `HALL_DB`를 연결하고, Worker 배포 전에 `0007_lottery_sync.sql`을 운영 D1에 적용한다. Pages의 공식 결과 표시에는 기존 `LOTTERY_LIVE=true`, 한국 결과에는 `LOTTERY_KR_LIVE=true`를 사용한다. Cron이 적용된 Worker는 방문 여부와 관계없이 실행된다.

- Lotto 6/45는 서울 시간 토요일 20:45부터 조회한다. Powerball은 뉴욕 시간 월·수·토 22:59 이후 첫 Cron부터, Mega Millions는 화·금 23:00부터 조회한다.
- 예상 회차가 없으면 2시간 동안 5분 간격으로 확인하고 이후 30분 간격으로 다시 확인한다. 인증된 운영자는 기존 보안 관리자 화면에서 최근 조회·갱신 시각을 확인하거나 즉시 조회할 수 있다.
- `lottery_sync`에 저장된 최근 공식 결과는 공급처 오류에도 보존된다. Pages는 최초 조회와 화면이 열린 동안 5분 간격으로 공유 저장소에서 읽고, 기존 기록과 통계는 명예의 전당 집계 경로에서 대조한다.

배포 후 Workers 대시보드에서 예약 실행 및 로그를 확인하고, D1의 `lottery_sync`와 운영 `/api/lottery?game=lotto645`의 최신 날짜·번호를 동행복권 결과와 비교한다. Powerball과 Mega Millions도 각각 `game=powerball`, `game=mega`로 확인한다.

## 보관과 삭제

일반 AI 해몽은 성공 건수만 집계한다. 대상 회차가 생기는 번호 발급에서만 서명된 원본 해몽과 선정 이유를 임시 비공개로 보관한다. 기존 로또 6/45 게시 동의 및 검토 절차는 계속 적용되며, 검토가 끝난 당첨 사례는 선택한 공개 범위로 게시된다. 일반 추가 질문은 운영 API에 저장 경로가 없다.

1. 새 DB를 만들지 않고 기존 운영 D1에 `0008_hall_retention.sql`을 적용한다. 기존 완료 기록의 비교 시각이 없으면 마이그레이션 시각을 사용해 최소 7일을 보장한다.
2. Pages와 기존 Worker를 새 버전으로 올린다. Pages 및 Worker에 `HALL_RETENTION_CAPTURE=true`를 설정하면 발급 전 안내 후 신규 발급 건부터 임시 자료를 저장한다. `HALL_RETENTION_CLEANUP`은 이 단계에서 비워 둔다.
3. 기존 보안 관리자 화면의 **데이터 보관 및 삭제 미리보기** 또는 관리자 인증을 적용한 `GET /api/security/retention`에서 D1 크기, 삭제 예정 및 현재 삭제 가능 건수, 마지막 집계와 삭제 기록을 확인한다. 원문은 응답에 포함되지 않는다. 배포 기록과 Cron 실제 실행 여부는 Workers 대시보드에서 확인한다.
4. 격리 환경 테스트와 운영 삭제 미리보기 확인 후 Worker의 `HALL_RETENTION_CLEANUP=true`를 설정한다. UTC 매시 10분과 40분에 실행되며, 비교가 완료된 시점에서 7일이 지난 자료에 한해 범주별로 최대 50건을 처리한다. 삭제 및 건수 기록은 같은 D1 배치로 확정한다.

회차·발급 번호·추첨 비교 원장과 기존 집계는 정리 대상에 포함되지 않는다. 검증된 당첨 공개 자료에는 기존 철회·삭제 기능이 계속 적용된다. DB 페이지에 남은 데이터 및 Time Travel 복구 범위는 Cloudflare D1의 정책을 따른다.


## 익명 꿈 콘텐츠 게시

- 복권별 공식 결과와 일치한 모든 조합을 기록 및 집계한다. 한국과 미국 복권의 개별 매치 화면에는 회차·번호·등수를 표시한다. 공개 API는 사용자 정보, 발급 시각, 내부 기록 식별자, 꿈 원문, 전체 해몽과 추가 대화를 반환하지 않는다.
- 새 정책 안내를 받은 상태에서 시작한 해몽과 그 번호 발급만 익명 콘텐츠 후보가 된다. 이전 기록에는 익명 게시 후보를 소급 생성하지 않는다. 과거 공개 승인 자료도 공개 API에서는 번호와 통계로 표시한다.
- 기존 OpenAI 연결을 사용해 일반적인 꿈 주제를 분류하고, 별도 요청으로 민감 내용과 재식별 위험을 검증한다. 입력은 저장 옵션을 끄고 전송한다. 모델은 공개 문장을 작성할 수 없으며 검증을 통과한 경우에만 서버가 정해 둔 한·영 주제 문구를 렌더링한다. 응답 오류나 위험이 있으면 번호와 통계만 노출된다. 원문·개인정보 공개 경로는 제공하지 않는다.
- 사용자는 발급 시 받은 관리 코드로 게시를 내리거나 개인 자료를 삭제할 수 있다. 운영자는 보안 관리자 화면에서 공개 참조 번호로 해당 꿈 콘텐츠를 비공개 처리할 수 있다. 두 처리 모두 번호 기록과 통계를 유지한다.

기존 D1에 `0009_hall_anonymous_publication.sql`을 적용한 후 Pages와 Worker를 갱신한다. 안내 및 비공개 보관 경로 배포 후 Pages와 Worker에 `HALL_RETENTION_CAPTURE=true`, `HALL_ANONYMOUS_PUBLICATION=true`를 설정한다. Worker에는 기존 모델에 접근 가능한 `OPENAI_API_KEY`를 Secret으로 연결한다. Worker는 Cron마다 최대 한 건을 분류하며 분류 실패는 공개를 허용하지 않는다. 정리는 기존 삭제 미리보기 절차와 설정을 사용한다.

### 운영 통합 배포 순서

1. 네트워크가 연결된 터미널에서 `npx wrangler login --device`를 실행하고 브라우저에서 승인한다. `npx wrangler whoami`로 운영 계정을 확인한다. 인증 코드나 토큰은 저장소와 채팅에 기록하지 않는다.
2. Cloudflare Pages Production과 기존 `mongmong-hall-sync` Worker의 `HALL_DB`가 같은 `mongmong-production`에 연결되어 있는지 확인한다. 현재 Pages/Worker 배포 버전, Worker Cron, D1 Time Travel 복구 지점을 기록한다.
3. 통합 릴리스 작업본에서 `npx wrangler d1 migrations list mongmong-production --env production --remote`로 적용 이력을 확인하고, 기존 DB에 `0007`부터 `0009`까지 미적용 마이그레이션만 적용한다. 마이그레이션에 기존 발급 내용 삭제나 초기화는 포함되지 않는다.
4. 기존 Worker 이름·운영 D1 바인딩·설정을 유지한 채 Worker와 Cron(`*/5 * * * *`)을 갱신한다. Pages 운영 빌드는 같은 릴리스로 배포한다. 세 복권의 결과를 제공하려면 Production의 `LOTTERY_LIVE`와 `LOTTERY_KR_LIVE`가 `true`여야 한다. 보관과 익명 게시 설정은 안내문이 포함된 릴리스가 배포된 후 활성화한다. `HALL_RETENTION_CLEANUP`은 계속 끈다.
5. Cloudflare 배포 상태와 Worker 예약 실행 로그에서 새 버전이 실제 실행됐는지 확인한다. 운영 D1의 `lottery_sync`에서 복권별 대상 날짜·최근 조회·실제 최신 결과를 비교하고, `hall_sync` 및 명예의 전당 통계를 확인한다. 운영 `/api/lottery`와 `/api/hall`을 세 복권 각각 조회해 공식 제공처와 대조한다. 발급 테스트는 격리된 테스트 DB에서만 실행한다.
6. 인증된 운영 관리자 화면에서 삭제 예정·가능 건수와 최근 삭제 기록을 확인한다. 비교 미완료 자료나 공개 동의 자료가 잘못 포함되지 않았는지 검증이 끝난 후에만 Worker의 `HALL_RETENTION_CLEANUP=true`를 적용하고 다음 실행 로그와 원장 건수를 대조한다.
