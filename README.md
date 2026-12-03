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
