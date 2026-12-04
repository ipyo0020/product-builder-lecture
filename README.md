# 몽몽이 HTML 버전

개발 서버에서는 회원가입 없이 예시 해몽을 확인할 수 있습니다. 운영 사이트에서는 한·영 꿈 사전을 이용할 수 있습니다.

## 해몽 사전

- 몽몽이에서 작성한 상징별 예시 해석 333개를 검색하거나 카테고리로 둘러볼 수 있습니다.
- **전체 단어**에는 표제어 1,026,386개가 있습니다. 첫 글자나 초성으로 검색할 수 있고, 동물 표제어 12,708개를 따로 볼 수 있습니다. 표제어를 누르면 꿈속 장면을 떠올리는 질문을 보고 해당 단어를 꿈 입력에 담을 수 있습니다.
- 표제어 자료는 NFC 정규화와 중복 제거를 거쳐 초성별로 나누었습니다. 옛말과 한자 표기도 포함됩니다. 가져온 자료는 표제어이며 상징별 해몽 문구는 몽몽이에서 작성했습니다.

## 표제어 출처

- 국립국어원 우리말샘의 2026년 6월 2일 자료, 2026년 11월 4일 자료 일부를 추가했습니다. 해당 자료에 CC BY-SA 2.0 대한민국이 적용됩니다. [우리말샘](https://opendict.korean.go.kr/) · [저작권 정책](https://opendict.korean.go.kr/service/copyrightPolicy) · [6월 자료](https://github.com/spellcheck-ko/korean-dict-nikl/tree/42c0d01889f34536e9cf94fe57f62bd2055b1bde/opendict) · [11월 자료](https://github.com/dahlia/gukhanmun/blob/main/NOTICE.md)
- 한국어 위키낱말사전 기여자의 2026년 11월 1일 덤프를 Kaikki의 Wiktextract 추출본에서 가져왔습니다. 해당 자료에 CC BY-SA 4.0이 적용됩니다. [한국어 위키낱말사전](https://ko.wiktionary.org/) · [Kaikki 추출본](https://kaikki.org/kowiktionary/rawdata.html) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)

배포한 색인은 `words/index.js`에 출처와 라이선스를 표시합니다. 표제어 색인을 갱신하려면 프로젝트 루트에서 각 자료의 UTF-8 표제어 목록을 한 줄에 한 항목으로 준비한 뒤 아래 명령을 실행하세요.

```sh
node scripts/build-word-index.mjs urimalsaem.txt wiktionary.txt animals.txt
```

`animals.txt`에는 우리말샘의 동물 분야와 위키낱말사전 추출본의 동물 분류 표제어를 넣습니다. 갱신한 `html/words`를 Next.js의 `public/mongmongi/words`에도 복사하세요.

꿈 입력 내용과 결과는 서버나 브라우저 저장소에 기록하지 않습니다. 과거 버전의 기록은 **이전 저장 기록 삭제**에서 지울 수 있습니다.

광고 자리는 첫 화면과 해몽 결과 하단의 `.ad-slot`입니다. 실제 애드센스 광고 코드는 게시자 ID와 광고 단위 ID를 발급받은 뒤 적용할 수 있습니다. 운영용 URL에서는 HTTPS 정적 호스팅을 사용하세요.

## 글로벌 프런트엔드 개발

`npm test`와 `npm run build`를 실행해 검증합니다. 글로벌 버전은 언어별 URL과 JavaScript 모듈을 사용하므로 로컬 HTTP 서버에서 확인하세요. 실제 복권 API까지 테스트하려면 설치된 Wrangler에서 `npm run dev -- --binding LOTTERY_LIVE=true`를 실행하세요. Cloudflare Pages 빌드 및 데이터 모델은 [글로벌 서비스 개발 문서](docs/global-service.md)를 참고하세요.

## 공식 도메인 배포

운영 주소는 **https://mongmongai.com**입니다. 루트는 언어 기본 진입점이고, 한국어와 영어 주소는 각각 `/ko/`와 `/en/`입니다. Cloudflare Pages에서 빌드 명령을 `npm run build`, 출력 디렉터리를 `dist`로 설정합니다.

1. **Pages와 DNS** — Workers & Pages → `product-builder-lecture-5sa` → Custom domains → Set up a custom domain에서 `mongmongai.com`을 추가합니다. 루트 도메인의 DNS 존이 같은 Cloudflare 계정에 있어야 합니다. 외부 등록기관을 이용했다면 Cloudflare가 할당한 네임서버를 등록기관에 설정합니다. Custom domains에서 Active 상태와 HTTPS 응답을 확인합니다. [Cloudflare Pages 도메인 설정](https://developers.cloudflare.com/pages/configuration/custom-domains/)
2. **Turnstile** — 운영 위젯의 Hostname Management에 `mongmongai.com`을 추가하고 Pages Production의 기존 `TURNSTILE_SITE_KEY`와 `TURNSTILE_SECRET_KEY`가 해당 위젯의 한 쌍인지 확인합니다. 기존 `TURNSTILE_HOSTNAME` 변수가 이전 도메인으로 설정되어 있다면 제거해 요청 호스트를 검증하게 하거나, 운영에서만 `mongmongai.com`으로 갱신합니다. Preview에서 실제 API를 쓰는 경우에는 Preview 위젯에 사용 중인 호스트를 허용하고 Preview 환경 변수와 바인딩을 확인합니다. 기존 서버는 Siteverify의 성공 여부, 작업 종류, 호스트명을 모두 검사합니다. [Turnstile 호스트 설정](https://developers.cloudflare.com/turnstile/additional-configuration/hostname-management/)
3. **301 리디렉션** — 공식 HTTPS에서 페이지와 API를 먼저 확인합니다. 그다음 계정의 Bulk Redirects에서 아래 항목을 리스트에 추가하고, 이 리스트를 사용하는 Bulk Redirect Rule을 활성화합니다. [Cloudflare Pages 리디렉션 설정](https://developers.cloudflare.com/pages/how-to/redirect-to-custom-domain/)
   
   | 설정 | 값 |
   | --- | --- |
   | Source URL | `product-builder-lecture-5sa.pages.dev/` |
   | Target URL | `https://mongmongai.com/` |
   | Status | `301` |
   | Preserve query string | 켜기 |
   | Subpath matching | 켜기 |
   | Preserve path suffix | 켜기 |
   | Include subdomains | **끄기** |
   
   예를 들어 기존 호스트의 `/ko/?utm_source=legacy`는 공식 호스트의 같은 경로와 쿼리로 이동합니다. `demo.product-builder-lecture-5sa.pages.dev`와 브랜치·커밋별 Preview 주소는 계속 개발에 사용할 수 있습니다.
4. **Google Search Console** — `mongmongai.com`을 도메인 속성으로 추가합니다. Cloudflare DNS의 루트(`@`)에 Google이 발급한 TXT 값을 추가하고 소유권을 확인한 뒤 `https://mongmongai.com/sitemap.xml`을 제출합니다. [소유권 확인](https://support.google.com/webmasters/answer/9008080) · [사이트맵 제출](https://support.google.com/webmasters/answer/7451001)
5. **Google AdSense** — Sites에 `mongmongai.com`을 추가합니다. ads.txt 인증을 선택했다면 Pages의 Production 빌드 환경 변수 `ADSENSE_PUBLISHER_ID`에 발급된 `pub-…` 값을 입력하고 다시 배포합니다. `https://mongmongai.com/ads.txt`의 항목을 AdSense에서 제공한 값과 비교한 뒤 인증과 심사를 요청합니다. 정식 문의처 및 약관·개인정보 페이지의 초안 문구도 제출 전에 확인합니다. [AdSense 사이트 연결](https://support.google.com/adsense/answer/7584263)

배포 후 Android Chrome과 iPhone Safari에서 설치 메뉴, 홈 화면 아이콘, 단독 실행, 언어 전환을 확인합니다. 브라우저에서 `/api/context`가 현재 호스트로 요청되는지와 새 `__Host-mongmong` 쿠키가 발급되는지 확인합니다. 쿠키는 `Secure`, `HttpOnly`, `SameSite=Lax`이며 접속 호스트에만 적용되므로 공식 도메인에서 새 세션이 발급됩니다. 이전 호스트에서 설치한 홈 화면 앱의 주소는 공식 도메인에서 다시 설치하면 갱신할 수 있습니다.

## Codespaces 프리뷰

Node.js와 Python 3가 설치된 터미널에서 `npm run preview`를 실행하세요. Codespaces의 **포트** 탭에서 **3000**을 브라우저로 열면 한국어(`/ko/`)와 영어(`/en/`) 화면을 테스트할 수 있습니다. 같은 컴퓨터에서 접속할 때는 `http://localhost:3000`을 사용하세요.

프리뷰에서는 꿈 해석과 후속 질문, 복권 화면에 예시 데이터를 사용합니다. 소스를 수정한 뒤에는 서버를 재시작하면 빌드가 갱신됩니다.

### 실제 해몽 API Preview

Wrangler가 설치된 환경에서는 `npm run preview:live`로 새 디자인과 Pages Functions를 함께 실행할 수 있습니다. 이 명령은 Preview 전용 프로젝트에서 표준 `wrangler.jsonc`를 사용하고, 기존 로컬 D1에 필요한 마이그레이션만 적용한 뒤 `https://localhost:3001/ko/`를 제공합니다. 운영용 루트 `wrangler.jsonc`와 Preview용 [설정](config/live-preview/wrangler.jsonc)은 별도로 관리합니다.

저장소에 커밋하지 않는 `.dev.vars`에 기존 `OPENAI_API_KEY`, `DREAM_AI_ENABLED=true`, Preview 전용 `MONGMONG_SESSION_SECRET`, 실제 위젯의 `TURNSTILE_SITE_KEY`와 `TURNSTILE_SECRET_KEY`가 필요합니다. 위젯에 Preview 호스트를 허용하세요. `/api/context`에서 `dreamReports: true`를 확인한 뒤, 무료 해몽을 제출해 실제 응답을 확인할 수 있습니다.

## 명예의 전당

명예의 전당은 기존 공식 추첨 조회와 별도로, 검증된 광고 보상으로 제공한 번호의 일치 기록을 집계합니다. D1 연결, 정기 동기화 Worker, 광고 검증 어댑터 설정은 [명예의 전당 운영 문서](docs/hall-of-fame.md)를 참고하세요.

## 실제 API의 보안 및 한도

실제 해몽은 D1, 익명 세션 Secret 및 Cloudflare Turnstile을 연결해야 활성화됩니다. 관리자 화면과 보안 Worker 설정은 [비회원 보안 운영 문서](docs/security.md)를 참고하세요.
