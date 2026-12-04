# 명예의 전당 운영

명예의 전당은 Cloudflare Pages Functions, D1, 별도의 정기 실행 Worker를 사용한다. 먼저 [익명 세션과 운영 한도 설정](security.md)을 적용한다. 정적 프리뷰에서도 공식 조회 화면, 0건 통계와 라벨이 있는 가상 예시를 확인할 수 있다. 활성화된 D1에서 검증이 끝난 기록은 공식 조회가 일시적으로 지연되어도 계속 조회할 수 있다.

## 저장과 집계

- 광고 서버가 검증한 이벤트 1개와 서버가 서명한 꿈 세션 1개당 번호 공개 1회만 인정한다. 서명은 꿈 내용을 해시에 묶는다. 서버가 결과를 공개하기 전에 조합, 회차, 생성·공개 시각과 버전을 D1에 기록한다. 생성 기록은 업데이트할 수 없고, 삭제 후에도 보상 재사용을 막는 익명 소진 기록을 유지한다.
- 한국 Lotto 6/45는 동행복권의 정규 일정과 한국시간 토요일 20:00 판매 마감을 사용한다. 마감 이후에는 다음 회차에 배정한다. 동기화는 동행복권의 공식 결과를 가져와 서버에서 1~5등을 판정한다. 이미 처리한 조합의 결과는 재실행 시 중복 생성되지 않는다. 공식 조회 실패 시 기존 확인 기록을 유지하고 다음 정기 실행에서 다시 시도한다.
- 공식 결과 확인 시각은 동행복권 원본의 게시 시각이 아니라 동기화 Worker가 최초로 확인한 시각이다. 번호 조합이 동일한 별도 세션은 총 제공 건수에 각각 포함되고 고유 조합 건수에는 한 번만 포함된다.
- 공식 결과와 일치하면 이용자 등록 없이 번호·회차·등수와 통계를 공개한다. 정확한 생성·공개 시각과 세션 식별자는 공개 API에서 제외한다.
- 꿈 공개 범위를 선택한 경우에만 검토용 꿈과 해몽을 저장한다. 일치하지 않으면 삭제한다. 익명 요약만 승인하면 검토용 원문·전체 해몽·번호 설명을 폐기한다. 공개 철회 시 이야기를 삭제하며, 개인정보 삭제 시 공개용 이야기를 삭제하고 검증 기록에서 기존 관리 코드와 번호 복구를 분리한다. 번호·회차·등수와 집계는 유지한다.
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
3. `workers/wrangler.hall-sync.example.jsonc`를 같은 디렉터리의 `wrangler.hall-sync.jsonc`로 복사하고 같은 D1의 ID를 넣는다. `npx wrangler deploy --config workers/wrangler.hall-sync.jsonc`로 동기화 Worker를 배포한다. 예약은 UTC 매시 10분과 40분이다. 로그에서 동행복권 요청 성공과 최신 회차 저장을 확인한다.
4. Pages 환경에 `HALL_ENABLED=true`, `HALL_SESSION_SECRET`, `HALL_REWARD_SECRET`, `HALL_REVIEW_SECRET`을 구성한다. 세 Secret에는 각각 독립적인 고엔트로피 값을 사용한다. 공식 조회 UI는 기존 `LOTTERY_LIVE=true` 및 `LOTTERY_KR_LIVE=true` 설정을 사용한다. AI는 기존 `DREAM_AI_ENABLED`와 `OPENAI_API_KEY`를 사용한다.
5. 광고 정책 적합성 및 공급사의 서버측 검증을 확인한 뒤에만 광고 어댑터와 `DREAM_LUCKY_ENABLED=true`를 활성화한다. 동기화가 성공한 적이 없거나 마지막 성공 후 48시간이 지나면 신규 보상 처리가 중단된다. 이미 검증한 기록은 조회할 수 있다. 무료 해몽은 계속 가능하다.

## 광고 어댑터 연결

공급사 SDK의 보상형 광고를 표시하는 후속 배포 코드에서 `window.mongmongReward.show({sessionId, receipt, permitId})`를 제공한다. 함수는 사용자가 선택한 행운 번호 버튼에서만 호출된다. 세션 ID와 서버가 발급한 15분 유효 광고 허가 ID `permitId`를 광고 공급사의 검증 가능한 메타데이터와 연결한다. 공급사 서버의 공식 검증을 완료한 후 신뢰된 서버 어댑터가 다음 내용을 전송한다.

- `POST /api/hall/reward`
- 헤더 `X-Hall-Reward`에 `sign(HALL_REWARD_SECRET,{kind:'reward',receipt,eventId,permitId})`의 반환값을 설정한다. 서명 규격은 `server/hall.js`에 있으며 `eventId`에는 공급사가 발행한 고유 이벤트 ID를 사용한다.
- 어댑터는 제공된 보상 메타데이터의 세션 ID와 광고 허가 ID를 모두 대조한다. 브라우저의 완료 이벤트나 사용자가 제공한 주장만으로 콜백에 서명하지 않는다. Secret은 서버 어댑터에서만 사용한다.
- `show`는 보상 확인 이후 resolve 하거나, 완료 이벤트가 먼저 “대기” 상태에 도달한 경우 사용자가 검증 완료 후 재시도할 수 있게 한다. 최초 광고가 취소되면 reject 한다. 보상 확인 전에는 API가 번호를 생성하지 않는다.

## 검토 및 익명 공개

운영자는 `Authorization: Bearer <HALL_REVIEW_SECRET>`으로 `GET /api/hall/manage`에 접근해 일치한 미검토 이야기와 이용자가 선택한 `publication_scope`를 확인한다. 이름, 연락처, 장소, 사건과 민감한 내용을 대조해 익명화한 뒤 `PUT /api/hall/manage`에 `{id,action:"approve",summary:{title,question,content,interpretation}}`를 보낸다. `question`은 실제로 담긴 질문을 익명화할 수 있을 때만 넣는다. 공개할 수 없으면 `{id,action:"reject"}`를 보낸다.

`full` 범위에 별도 동의한 경우에만 승인 요청에 공개할 `dream`, `report`, `reasons`를 함께 보낸다. 기존 동의는 익명 요약 범위로 분류되며 이전 승인 기록의 전체 공개는 새 정책에서 중단된다. 기존 승인 건을 요약으로 공개하려면 새 구조에 맞춰 검토한다.

이용자는 결과 화면에서 기록 관리 코드를 복사할 수 있다. **더보기 → 개인정보 관리**에서 이 코드로 공개 동의를 철회하거나 개인정보를 삭제할 수 있다.
