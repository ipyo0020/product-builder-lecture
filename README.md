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

1. **Pages와 DNS** — Workers & Pages → `product-builder-lecture` → Custom domains → Set up a custom domain에서 `mongmongai.com`을 추가합니다. 루트 도메인의 DNS 존이 같은 Cloudflare 계정에 있어야 합니다. 외부 등록기관을 이용했다면 Cloudflare가 할당한 네임서버를 등록기관에 설정합니다. Custom domains에서 Active 상태와 HTTPS 응답을 확인합니다. [Cloudflare Pages 도메인 설정](https://developers.cloudflare.com/pages/configuration/custom-domains/)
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
5. **Google AdSense** — Sites에 `mongmongai.com`을 추가합니다. 운영 빌드는 저장소의 `ads.txt`를 게시하고 같은 게시자 ID로 한국어·영어 페이지에 소유 확인 메타 태그를 넣습니다. AdSense에서 메타 태그 또는 `ads.txt` 방식으로 소유 확인과 심사를 진행합니다. 기존 선택적 분석 동의는 광고 동의에 사용하지 않습니다. 광고 스크립트와 광고 슬롯은 사이트 승인 및 대상 지역의 동의 설정을 마친 뒤 연결합니다. [AdSense 사이트 연결](https://support.google.com/adsense/answer/7584263)

   승인 심사 중에는 `ADSENSE_DISPLAY_APPROVED`를 비활성 상태로 둡니다. 승인 후에도 광고를 켜기 전에 Google의 **Privacy & messaging** 또는 인증된 CMP에서 유럽경제지역·영국·스위스 동의 메시지와 사용자 선택을 설정하고 실제 지역별 동작을 확인합니다. 디스플레이 슬롯은 편집 검토된 정적 사전 상세에만 삽입됩니다. AdSense 계정에서 사이트 전체 자동 광고를 켜면 이 코드의 배치 범위와 별개로 광고가 노출될 수 있으므로 계정 설정도 확인합니다. [Google CMP 요건](https://support.google.com/adsense/answer/13554116)

   AdSense 관리자는 **Privacy & messaging → European regulations → Create message**에서 `mongmongai.com`을 선택합니다. 사이트 개인정보처리방침 URL을 등록하고, 계정에서 제공되는 언어와 사용자 선택 옵션을 검토한 뒤 게시합니다. 실제 적용 검증에는 해당 메시지를 불러오는 Google 태그와 광고 동의 선택을 다시 열 수 있는 링크가 필요합니다. 게시 후 `?fc=alwaysshow&fctype=gdpr`로 메시지를 확인하고, 해당 지역에서 동의·거부·철회와 광고 노출 조건을 검증합니다. [AdSense 유럽 규정 메시지](https://support.google.com/adsense/answer/10960768) · [Google 메시지 테스트 및 디버깅](https://support.google.com/adsense/answer/10924669) · [광고 동의 철회 API](https://developers.google.com/funding-choices/fc-api-docs)

배포 후 Android Chrome과 iPhone Safari에서 설치 메뉴, 홈 화면 아이콘, 단독 실행, 언어 전환을 확인합니다. 브라우저에서 `/api/context`가 현재 호스트로 요청되는지와 새 `__Host-mongmong` 쿠키가 발급되는지 확인합니다. 쿠키는 `Secure`, `HttpOnly`, `SameSite=Lax`이며 접속 호스트에만 적용되므로 공식 도메인에서 새 세션이 발급됩니다. 이전 호스트에서 설치한 홈 화면 앱의 주소는 공식 도메인에서 다시 설치하면 갱신할 수 있습니다.

## 공유 카드 릴리스 롤백

공유 카드와 카카오톡 연동의 배포 직전 Git `main` 기준은 `a6b924e57b1cf92b5c4288bab54129a711194cde`입니다. 이 버전에는 루트의 AdSense `ads.txt`와 Google·네이버 SEO 설정이 포함되어 있습니다.

- Cloudflare Pages → `product-builder-lecture` → **Deployments**에서 릴리스 직전 성공한 Production 배포의 ID와 커밋을 확인합니다. 즉시 되돌릴 때는 해당 배포의 메뉴에서 **Rollback to this deployment**를 선택합니다. [Cloudflare Pages 롤백](https://developers.cloudflare.com/pages/configuration/rollbacks/)
- Git에서도 릴리스를 되돌려야 하면 공유 카드 병합 커밋을 `git revert -m 1 <병합-커밋-SHA>`로 되돌리고 `main`에 반영합니다. 이 롤백에는 D1 마이그레이션이나 Turnstile, Secret 설정 변경이 필요하지 않습니다.

## Google·네이버 검색 등록

홈페이지와 한국어·영어 꿈 사전은 JavaScript 실행 전의 HTML에서 제목, 설명, 카테고리와 개별 문서 링크를 제공합니다. 공식 주소는 `https://mongmongai.com`입니다. `/ko/dictionary/`와 `/en/dictionary/`는 주제별 목차이고, 기존 홈페이지의 검색창에서도 상징을 찾아볼 수 있습니다.

1. **Google Search Console** — 기존 도메인 속성에서 `https://mongmongai.com/sitemap.xml`을 제출합니다. URL 검사로 루트, 한·영 사전 목차, 대표 항목의 접속과 Google이 선택한 canonical을 확인합니다. [Google SEO 기본 가이드](https://developers.google.com/search/docs/fundamentals/seo-starter-guide?hl=ko)
2. **네이버 서치어드바이저** — `https://mongmongai.com`을 사이트로 등록합니다. 운영 빌드에는 네이버에서 발급한 소유 확인 메타태그가 루트와 한국어·영어 홈페이지의 `<head>`에 포함됩니다. 인증값을 갱신할 때는 `scripts/build.mjs`의 `naverMeta`를 수정해 다시 배포합니다. 배포 후 소유 확인을 완료하고 **요청 → 사이트맵 제출**에 `https://mongmongai.com/sitemap.xml`을 등록합니다. `robots.txt`의 접근 허용과 Yeti 수집 결과도 확인합니다. [네이버 SEO 가이드](https://searchadvisor.naver.com/guide/seo-basic-intro)
3. **배포 후 확인** — 루트와 주요 사전 문서는 HTTPS 200으로, 존재하지 않는 일반 페이지는 404로 응답하는지 확인합니다. Preview는 검색 색인 대상에서 제외합니다. 공식 주소가 공개되면 PageSpeed Insights의 모바일 결과와 Search Console의 실제 사용자 지표를 확인합니다. [Cloudflare Pages 페이지 제공 규칙](https://developers.cloudflare.com/pages/configuration/serving-pages/)

사전은 주제별 참고 콘텐츠입니다. 최신글 발행 날짜가 관리되는 별도 피드를 만들기 전에는 RSS를 제출하지 않습니다. 문의 페이지는 실제 지원 이메일을 안내합니다.

### 사전 공개·검색 및 광고 검토 기준

- 대표 원고(개별 상세 편집을 진행한 원고, 주요 상징 및 제한된 영어 사전)는 검색 가능한 상태로 유지합니다. 대량 추가된 한국어 참고 원고는 개별 검토와 보완을 진행할 때까지 `noindex`로 제공하고 사이트맵에서는 제외합니다. 원문과 기존 URL은 보존하며 사전과 검색에서 그대로 열 수 있습니다. 이는 검색 품질 관리이며 AdSense 승인 또는 사람의 편집 검토를 대체하지 않습니다.
- 광고 허용 목록 `editorial/ad-reviewed.json`은 실제 운영자의 수동 검토를 마친 원고만 업데이트합니다. 승인 상태·동의 설정·광고 위치 조건은 별도로 유지합니다.
- 한·영 `/guide/` 꿈 기록 워크시트는 AI 호출 없이 사용하며, 입력 내용은 서버/저장소/분석에 보내지 않습니다.

## SNS 공유 설정 및 검증

이 작업의 운영 기준은 Git 커밋 `fea8ad97249292d005dc1a545a172f23e52e693a`입니다. 해몽 카드는 브라우저에서 PNG로 만들며 기본 카드에는 공용 문구만 들어갑니다. 결과 제목·유형·요약은 사용자가 불러오기를 선택한 뒤 개별 수정·삭제할 수 있습니다. 결과 화면의 SNS 링크는 개인 결과가 담기지 않은 언어별 공식 서비스 URL을 공유합니다. 사전 상세에서는 해당 공개 문서 URL을 공유합니다.

### 카카오톡

1. Kakao Developers에서 운영 앱을 준비하고 **앱 → 플랫폼 키 → JavaScript 키 → JavaScript SDK 도메인**에 `https://mongmongai.com`을 등록합니다. **앱 → 제품 링크 → 웹 도메인**에도 공식 도메인을 등록합니다.
2. 운영 빌드는 등록된 몽몽이 앱의 공개 JavaScript 키를 기본으로 사용합니다. 키를 교체할 때는 Cloudflare Pages의 Production **빌드 환경 변수** `KAKAO_JAVASCRIPT_KEY`를 설정할 수 있습니다. REST API 키, 관리자 키, 클라이언트 Secret은 사용하지 않습니다.
3. 공식 SDK는 카카오톡 버튼을 처음 누를 때 로드됩니다. 키가 없거나 SDK 호출에 실패하면 링크를 복사하며, 복사가 제한된 브라우저에서는 직접 복사할 수 있도록 주소를 표시합니다. [Kakao JavaScript SDK 설정](https://developers.kakao.com/docs/en/app-setting/app) · [KakaoTalk Sharing](https://developers.kakao.com/docs/en/kakaotalk-share/js-link)

### 기존 분석 도구

분석에 동의한 공식 사이트 방문자에 한해 기존 GTM의 `dataLayer`로 이벤트를 전달합니다. GTM에서 실제 집계를 활성화하려면 아래 두 이름에 Custom Event 트리거를 만들고 기존 분석 태그와 연결합니다.

| 이벤트 | 전달 필드 |
| --- | --- |
| `mongmong_share` | `share_action`(클릭, 이미지 저장·공유, 링크 복사), `share_platform`, `share_surface`, 이미지 작업일 때 `share_format` |
| `mongmong_share_referral` | `share_platform`. 몽몽이 공유 캠페인 링크를 통한 세션 유입이며 세션당 첫 공유 유입을 한 번 기록합니다. |

공유 이벤트에 원문, 해몽, 쿠키나 개인정보를 전달하지 않습니다. 기존 Clarity가 개인 화면의 텍스트를 기록하지 않도록 꿈 입력·결과·카드 편집 화면에 마스킹을 적용합니다. 공유 클릭은 실제 게시 완료를 의미하지 않습니다.

### 운영 배포 전 브라우저 확인

- PC Chrome에서 한·영 푸터 레이아웃, 공유 링크 복사, Threads·Facebook·X 작성 화면, 세 규격의 PNG 저장을 확인합니다.
- Android Chrome과 iPhone Safari에서 Instagram 버튼으로 카드 편집기를 열고, 이미지 공유 버튼이 표시되는 환경에서는 파일이 공유 메뉴에 전달되는지 확인합니다. 파일 공유가 없는 환경에서는 PNG 저장 경로를 확인합니다.
- 홈 화면에 설치한 PWA에서도 공유 메뉴와 이미지 저장을 확인합니다. 홈페이지 공유 URL과 꿈 해몽 사전 상세 URL이 서로 올바르게 연결되는지 확인합니다.
- 개인 정보가 없는 예시 꿈으로 실제 AI 해몽을 확인하고 카드에 원문이 자동으로 채워지지 않는지 확인합니다. 검증에는 운영과 분리된 환경을 사용합니다.

## Codespaces 프리뷰

Node.js와 Python 3가 설치된 터미널에서 `npm run preview`를 실행하세요. Codespaces의 **포트** 탭에서 **3000**을 브라우저로 열면 한국어(`/ko/`)와 영어(`/en/`) 화면을 테스트할 수 있습니다. 같은 컴퓨터에서 접속할 때는 `http://localhost:3000`을 사용하세요.

프리뷰에서는 꿈 해석과 후속 질문, 복권 화면에 예시 데이터를 사용합니다. 소스를 수정한 뒤에는 서버를 재시작하면 빌드가 갱신됩니다.

### 공유 카드 Cloudflare Preview

`preview-share-card` 브랜치에는 별도의 Pages Preview 배포를 사용합니다. Deployments에서 이 브랜치의 Preview 주소를 열고 PC와 휴대폰에서 같은 HTTPS 주소에 접속합니다. 이 브랜치의 빌드는 `dist`에 Preview 페이지를 생성하고 검색 색인, 운영 소유 확인 파일과 광고 판매자 파일을 제외합니다.

실제 해몽 테스트에는 Preview 전용 `HALL_DB`와 적용된 마이그레이션, `DREAM_AI_ENABLED=true`, `OPENAI_API_KEY`, 별도 `MONGMONG_SESSION_SECRET`, Preview용 `TURNSTILE_SITE_KEY` 및 `TURNSTILE_SECRET_KEY`가 필요합니다. 위젯에서 실제 Preview 호스트를 허용하고, `TURNSTILE_HOSTNAME`을 따로 지정했다면 Preview 호스트와 일치하는지 확인합니다. `/api/context`의 `dreamReports: true`를 확인한 뒤 예시 꿈을 제출해 결과 하단의 **공유 카드 만들기**를 선택합니다. PC와 휴대폰에서 테마 6종, 이미지 비율 3종, PNG 저장과 공유 메뉴를 확인합니다.

카카오톡 공유를 확인하려면 Pages의 **Preview 빌드 변수**에 공개 `KAKAO_JAVASCRIPT_KEY`를 설정하고, Kakao Developers의 JavaScript SDK 도메인에 실제 Preview HTTPS 주소를 등록한 뒤 Preview를 다시 빌드합니다. 빌드 로그에서는 키가 전달됐는지만 `true` 또는 `false`로 표시합니다. 카드의 SNS 링크 대상은 공식 주소이므로 제품 링크에는 `https://mongmongai.com`이 필요합니다.

카드 요약과 발급받은 행운번호는 기본 포함되며 각각 제외할 수 있습니다. 결과의 Instagram·Threads·카카오톡 버튼에서 카드를 연 뒤 공유 버튼을 누르면, 지원하는 기기의 공유 메뉴에 저장용과 동일한 PNG를 전달합니다. 앱이 메뉴에 없거나 파일 공유가 실패하면 이미지를 저장한 뒤 해당 앱에서 업로드하거나 전송합니다. 카카오톡 미리보기를 별도로 준비하면 PNG가 카카오 서버로 전송될 수 있으며, 전송 버튼을 다시 눌러 대화를 선택합니다. 링크 복사는 카드의 **더보기**에서 사용할 수 있습니다.

### 실제 해몽 API Preview

Wrangler가 설치된 환경에서는 `npm run preview:live`로 새 디자인과 Pages Functions를 함께 실행할 수 있습니다. 이 명령은 Preview 전용 프로젝트에서 표준 `wrangler.jsonc`를 사용하고, 기존 로컬 D1에 필요한 마이그레이션만 적용한 뒤 `https://localhost:3001/ko/`를 제공합니다. 운영용 루트 `wrangler.jsonc`와 Preview용 [설정](config/live-preview/wrangler.jsonc)은 별도로 관리합니다.

저장소에 커밋하지 않는 `.dev.vars`에 기존 `OPENAI_API_KEY`, `DREAM_AI_ENABLED=true`, Preview 전용 `MONGMONG_SESSION_SECRET`, 실제 위젯의 `TURNSTILE_SITE_KEY`와 `TURNSTILE_SECRET_KEY`가 필요합니다. 위젯에 Preview 호스트를 허용하세요. `/api/context`에서 `dreamReports: true`를 확인한 뒤, 무료 해몽을 제출해 실제 응답을 확인할 수 있습니다.

## 명예의 전당

명예의 전당은 해몽과 함께 무료로 발급한 번호를 공식 추첨 결과와 비교해 집계합니다. D1 연결, 정기 동기화 Worker, 일반 디스플레이 광고 설정은 [명예의 전당 운영 문서](docs/hall-of-fame.md)를 참고하세요.

## 실제 API의 보안 및 한도

실제 해몽은 D1, 익명 세션 Secret 및 Cloudflare Turnstile을 연결해야 활성화됩니다. 관리자 화면과 보안 Worker 설정은 [비회원 보안 운영 문서](docs/security.md)를 참고하세요.

### 몽몽이 사주 (한국어)

- `/ko/saju/`: 비회원 출생정보 입력, 만세력 읽는 법과 출처. 현재는 무료 체험입니다.
- `/ko/saju/result/`: 브라우저에서 계산하는 개인 결과 전용 경로. 검색 색인 제외, 별도 통계·광고 스크립트 없음. 출생정보는 서버/URL로 보내지 않으며 같은 탭의 세션 저장소에 최대 1시간 유효한 형태로 저장합니다. 삭제 버튼, 다른 사주 보기, 만료된 결과 접근 시 제거됩니다.
- 한국 음력 변환과 절기 계산은 고정 버전 MIT 라이브러리를 빌드 시 동일 출처에 복사합니다. 한국 표준시(UTC+9)·자정 기준이며 과거 시간대 변경과 진태양시는 적용하지 않습니다. 일간·십성·표면 오행·대운·세운·월운은 전통 관점의 참고 자료입니다.
- 광고 수익화는 운영자 승인 후 별도로 진행합니다. 지금은 광고 보상 또는 시청 완료를 흉내 내지 않습니다. AdSense Offerwall의 실제 보상형 광고를 사용한다면 승인·인벤토리·동의 요건을 확인한 후 결과 경로만 대상으로 하고, 실제 광고 제공/접근 권한과 미제공 상태를 테스트해야 합니다. Offerwall은 설정에 따른 접근 권한을 부여하는 방식이므로 매 사주마다 반드시 광고 한 편을 보게 하는 구현과는 다를 수 있습니다. 기존 해몽·행운번호에는 광고 시청 조건을 추가하지 않습니다.
