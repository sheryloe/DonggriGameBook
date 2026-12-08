# 레인 지시: r177 릴리스 — 1장 그림 7장의 375폭 축소판 (구현 + 체인 + 검증)

먼저 `tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `apps/`·`packages/` 아래 새 파일 금지). 이번 실행은 wlflaqk12(Sonnet 5.5). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 최신 커밋 `1252b76`(r176, preview eff7c40d; 이 커밋 뒤 `lane-rescore-absolute-r176.md` 가 추가됨). 다른 작업자·서버가 저장소를 쓰고 있지 않은지 시작 전에 확인한다. 브라우저는 한 번에 하나만.
## 목표와 근거
r176 으로 375 첫 로드는 1,500KB 가 됐지만 **1280 첫 로드는 2,374KB(디코드)** 그대로다(행 94 는 두 폭으로 읽으면 ≤2,000KB 조건 미충족). 사용자가 승인한 비파괴 후처리(같은 그림을 작게 변환, 원본 파일 그대로) 범위에서, **600px 초과 화면**이 첫 로드에서 받는 같은 7장(1장 포스터·티저 3·흉상·배경 2; 원본은 1024px 폭이라 확대가 아니라 **재압축 사본**)의 가벼운 사본을 쓰게 한다. 줄여야 하는 양은 약 −374KB 이상(7장 합계 1,142KB 의 약 33%).
## 설계 제약
- 사본 이름은 `<원본이름>_d1024.webp`(폭 유지, 품질만 낮춤; 필요하면 폭 900~1024). 포스터·흉상·배경을 1280 폭 화면에서 원본과 나란히 보고 구별되는 손실이 없을 때만 채택한다. 7장 중 손실이 보이는 것은 사본을 만들지 않고 보고한다(그림별 품질 값 허용).
- `contentLoader.ts` 의 r176 구조를 확장한다: 현재 `PART1_SMALL_ART` 표·`preferSmallArt`·폴백 가드를 일반화해 ≤600px 면 `_m750`, 그 외에는 `_d1024`(없거나 실패하면 원본)를 쓴다. 기존 375 동작(750px 사본)은 바뀌면 안 된다.
## 읽을 것
설계 보고서 `evidence/DonggrolGameBook/2026-10-28/lane-firstload/FIRSTLOAD_PLAN.md`(안 2, 구현 순서 4번), 메모리 `part1-art-overrides-derivative.md`·`part1-media-two-public-roots.md`·`part1-art-api-window-dropin.md`·`part1-production-state.md`·`cloudflare-wrangler-account-cache.md`(`C:\Users\wlflq\.claude\projects\G--Donggri-DevDrive-repos-DonggrolGameBook\memory\`), `tools/p1-lanes/art_media_refresh.sh`·`art_index_rebind.mjs`·`art_replace_image.py`(그림 바인딩 레인 도구; Git Bash 에서 `/generated/..` 인자는 `MSYS_NO_PATHCONV=1`).
## 할 일 (순서대로, 한 번에 하나)
1. **대상 7장 확정**: r176 배포본(`https://eff7c40d.donggrolgamebook.pages.dev/`) 1280 로드(`https://b7eb3563.donggrolgamebook.pages.dev/`)에서 첫 로드에 받는 그림 7장(포스터 `poster_ch01_yeouido_ash.webp`, 티저 `teaser_ch01_preclimax`·`teaser_ch01_pressure`·`teaser_ch01_entry`, 흉상 `portrait_npc_yoon_haein_ch01_anchor`, 배경 `bg_ch01_yeouido_ash_primary_v02`·`bg_ch01_yeouido_ash_primary`)이 맞는지 `performance.getEntriesByType("resource")` 로 확인하고, 코드에서 누가 언제 이 그림을 요청하는지(`contentLoader.preloadEventMedia`, 프롤로그 예열, 브리핑)를 추적해 표로 적는다.
2. **변환**: 원본을 읽기만 해 750px 폭(비율 유지) webp(품질 70~80, 장면 포스터 글자가 읽히는 값)로 `public/generated/images/<원본이름>_m750.webp` 에 만든다(/generated 의 실제 루트는 작업공간 루트 `public/`). 원본과 변환본의 바이트·크기를 표로 적고, 변환본을 눈으로 확인한다(포스터 글자·흉상 얼굴이 뭉개지지 않았는지; 스크린샷). 합계 절감량이 −356KB 이상 나오는지 본다. 모자라면 품질 값을 낮추되 글자가 깨지면 멈추고 보고한다.
3. **등록**: 새 파일 7개를 미디어 인덱스(`packages/app-runtime/src/assets/part1ImmutableMediaIndex.json`)·미디어 closure·R2 업로드 목록에 올리는 절차는 기존 그림 레인 도구와 메모리 문서의 절차를 따른다. 체인이 갱신하는 봉인 파일만 손대고 손으로 계약을 고치지 않는다. 체인의 readback 개수(19/19)가 바뀌면 이유를 적는다.
4. **사용 코드**: `apps/part1/src/loaders/contentLoader.ts` 의 `resolveImageUrl`(및 `resolvePart1RuntimeArtUrl` 호출 경로)에서 화면 너비가 600px 이하(`matchMedia`)이고 해당 그림의 변환본이 있으면 `_m750` 경로를 쓰고, 없으면 원본으로 폴백한다. 폴백이 반드시 있어야 한다(변환본 하나를 404 로 만들어 원본이 뜨는지 확인). 새 파일을 `apps/`·`packages/` 아래 만들지 않는다. 데스크톱(1280) 경로는 바뀌지 않아야 한다(원본 그대로).
5. 타입 검사 `npm run -s typecheck:apps:read-only`, DEV 서버 375 자연 완주 1회(`tools/p1-lanes/measure/driver.mjs`, cfg 는 `F:/temp/rescore-r153/cfg_m375.json` 복사, outRoot `F:/temp/r177-runs`): `ended: ending-reached`, 오류 0.
6. 릴리스 체인(브리프 3~7번): QA 서버 5181 → 엔딩 5개 디스패치(수정 시각 확인) → 증거 폴더 `.../2026-10-28/lane-ui-r177/` → `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r177 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261028-P1-R176-UI`. 그림 파일이 새로 R2/배포 폴더에 들어가는지는 체인 로그와 배포본에서 확인한다. 체인 뒤 generated_at 만 바뀐 `docs/ops/*AUDIT*`·`PART1_CHAPTER_QUALITY.json` 은 `git show HEAD:<경로> > <경로>`(Bash)로 되돌린다(봉인 파일 `runtimeClosure.json`·STEP02 락·미디어 인덱스·C04/C12/의미 권위 변경은 둔다).
7. **배포본 검증**: preview URL 을 1280 폭으로 열어 `performance.getEntriesByType("resource")` 의 디코드 바이트 합(1장 브리핑 도달 시점, 이전 r169·r174 측정과 같은 창)과 LCP 중앙값(8회)을 적는다. 목표 1280 합계 ≤2,000KB(지금 2,374KB). 375 는 1,500KB 그대로여야 하고(회귀 확인), `driver.mjs` 375·1280 배포본 자연 완주가 오류 0 이어야 한다. LCP 는 부하에 흔들리니 8회 중앙값을 보고만 한다.
## 하지 않는 것
원본 그림 변경·삭제, 새 그림 생성, 장 JSON·음성·점수표 변경, 커밋·푸시·production 배포. 확인하지 않은 수치를 쓰지 않는다.
## 산출물
최종 메시지(한글, 400단어 이내): 변환 표(원본 KB→변환본 KB), 첫 로드 합계 전후, LCP 전후, 체인 결과(preview URL, readback, content-guard), 폴백 확인, 이상한 점과 돌려놓은 파일 목록. 사용량은 러너가 찍는다.
## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 두 번 실패했을 때(출력 그대로 보고), 한도에 닿았을 때(어디까지 했는지 적는다).
