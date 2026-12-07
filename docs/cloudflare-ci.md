# Cloudflare 운영 자동 배포

GitHub Actions는 `main` 대상 PR과 `main` 업데이트에서 빌드와 테스트를 실행합니다. 운영 배포는 현재 `main` 커밋의 테스트가 성공한 경우에 실행하며, 같은 운영 환경의 배포는 직렬로 처리합니다. 필요하면 **Actions → Cloudflare production → Run workflow → main**에서 현재 커밋을 다시 배포할 수 있습니다.

## 최초 연결

1. GitHub의 **Settings → Environments → production**에서 배포 브랜치를 `main`으로 제한합니다. **Environment secrets**에 `CLOUDFLARE_API_TOKEN`, **Environment variables**에 `CLOUDFLARE_ACCOUNT_ID`를 등록합니다. 배포 토큰은 운영 Cloudflare 계정 하나로 제한하고 Cloudflare Pages와 Workers Scripts 배포 권한, 기존 D1 배포·스키마 확인에 필요한 권한만 부여합니다. 토큰 갱신 시 환경 Secret만 교체합니다. 기존 D1 스키마 확인에는 D1 Read를 사용합니다. 승인형 마이그레이션 전용 D1 Read/Edit 토큰은 별도 Environment Secret인 `CLOUDFLARE_D1_MIGRATION_TOKEN`에 등록합니다. 카카오 JavaScript 공개 키를 별도로 지정하고 있다면 `KAKAO_JAVASCRIPT_KEY` 환경 변수도 등록합니다.
2. Cloudflare Pages의 `product-builder-lecture`가 기존 운영 프로젝트이고 운영 브랜치가 `main`인지 확인합니다. Git 연동 프로젝트라면 **Settings → Build → Branch control → Enable automatic production branch deployments**를 끕니다. Pages의 자체 배포가 켜져 있으면 GitHub 테스트를 우회할 수 있습니다. 기존 프로젝트, 사용자 도메인, 운영 환경 변수와 Secrets는 계속 사용합니다. Pages 업로드에는 저장소의 개발 설정 파일을 전달하지 않아, Cloudflare에 이미 저장된 운영 설정을 사용합니다.
3. Worker 설정의 이름·Cron·D1이 운영 대시보드와 일치하는지 확인합니다. Actions는 저장소의 Worker 설정에서 Cron을 읽어 기존 `mongmong-hall-sync`에 배포하고, 런타임 변수는 `--keep-vars`로 보존합니다. 익명 게시에 쓰이는 Worker의 모델 API 키 등 런타임 Secret은 기존 Cloudflare 설정에서 관리합니다.

## DB 승인과 배포

자동 배포는 기존 `mongmong-production`의 `d1_migrations`를 읽어 저장소의 마이그레이션 파일이 모두 적용됐는지 확인합니다. 미적용 파일이 있으면 Worker와 Pages 배포 전에 실패합니다. 운영 DB 변경 승인과 복구 지점 확인 후 승인된 마이그레이션을 별도로 적용합니다. 이 릴리스는 **Actions → Approved Cloudflare D1 migrations → Run workflow → main**에서 `APPLY mongmong-production`을 입력해 0007~0010만 적용할 수 있습니다. 작업은 D1 Time Travel 복구 북마크를 먼저 실행 요약에 기록합니다. 이후 **Cloudflare production** 작업을 다시 실행합니다.

자동 배포는 삭제 작업 및 삭제 기능 플래그를 변경하지 않습니다. 자동 삭제는 기존 미리보기와 검증 및 별도 운영 승인을 마친 후 Worker 설정에서만 활성화합니다. [보관 정책과 배포 절차](hall-of-fame.md#보관과-삭제)를 참고하세요.

배포 후 Actions는 한·영 홈, robots.txt, 사이트맵, 공개 컨텍스트 API의 실제 HTTP 응답을 확인합니다. 새 Cron이 실제로 실행되는지와 복권별 공식 결과가 반영됐는지는 Cloudflare Workers 실행 로그와 운영 복권 API에서 확인합니다.
