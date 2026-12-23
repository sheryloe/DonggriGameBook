# 레인 지시: r194 결함 보완 — 제5장 결과 타일 높이·이벤트 카드 높이 복원·지도 문서 여유 (CSS만, 구현 + 체인 + 검증)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `rm` 쓰지 않기, 프로세스를 이름으로 죽이지 않기). 이번 실행은 ksc0 이다. 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 소스는 r193 `d31c571`(preview 37baf65e). 이번 릴리스 번호는 **r194**. 시작 전에 이 저장소를 쓰는 다른 작업자·서버가 없는지 확인한다(`Get-CimInstance Win32_Process`, 명령줄에 `DonggrolGameBook` 이 든 node·python·claude, 자기 자신 제외). 브라우저는 한 번에 하나만 띄운다. `git status` 의 `docs/ops/*AUDIT*` 6개 수정은 generated_at 만 바뀐 것이니 건드리지 않는다.

## 배경
r193 재채점은 8,787점이다. 읽을 것: `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-10-31\rescore-r193\` 의 `MERGED_r193.md`(66·22·42 행)와 `MEASURE_REPORT.md`. **전부 CSS 로만** 한다(문장·장 JSON·그림·음성·기한 값은 바꾸지 않는다).

1. **375 제5장 결과 첫 줄 타일 높이 102px(한도 90px), 360 「이 장 그대로」 116px** — r193 이 `result-stat-delta` 에 줄바꿈을 허용해 생긴 부작용이다(`result-polish.css` 끝 r193 블록). 말줄임 없이 **한 줄로 들어가고 타일 높이 90px 이하**가 되게 한다(안쪽 패딩·글자 간격·열 비율 등. 12px 바닥은 유지). 제1~4장 타일(88/73)이 나빠지면 안 된다. 66행 목표 83→95.
2. **375 이벤트 카드 최대 높이 254→268px** — `EV_CH01_ARCHIVE_DECISION` 라벨이 두 줄이 된 것(r193 ROOFTOP 수정 부작용, `event-polish.css`). ROOFTOP 칩이 다시 넘치지 않으면서(가로 넘침 0 유지) 카드 최대를 254px 이하로 되돌린다. 안 되면 가능한 최선과 이유를 보고한다. 22행.
3. **375 지도 문서 최대 2,376px(한도 2,400, 여유 24px)** — `map-polish.css` 에서 여유를 60px 이상(2,340px 이하)으로 넓힌다. 노드 그림 34px 은 유지(줄여야 하면 32px 아래 금지). `probe_map_r191.mjs`·`probe_map_chapters.mjs` 로 5개 장 전/후를 잰다.
4. **지도 「최종 목표」 줄 빠짐(768 18/19·882 19/20·1280 20/21)과 375 「이동 없이 이유만」 3표본** — 먼저 원인을 가른다(CSS 가림 / `ChapterMapScreen.tsx:712` 의 `travelTarget` 렌더 조건 / 상태). CSS 가림이면 고치고, 렌더 조건이면 고치지 말고 근거만 보고한다(설계 결정은 사용자 몫).

고치지 않는 것: 이벤트 본문 시작 y 300px(65행), 기한 밸런스(44행), 「다리 중간쯤」 본문(음성 잠금), 12px 바닥 해제, 문장 내용, 음성·BGM.

## 할 일 (순서대로, 한 번에 하나)
1. 위 4가지를 CSS 에서 고친다(원인 규칙을 `grep` 으로 찾아 해당 파일 끝에 r194 주석 블록으로 덧붙이는 방식이 안전하다. 줄바꿈 방식(LF/CRLF)은 기존 파일을 따른다). 각 수정은 QA 서버(`npx vite --config apps/part1/vite.config.ts --port 5181 --strictPort --host 127.0.0.1`, 백그라운드)에서 before/after 를 잰다.
2. `npm run -s typecheck:apps:read-only` 통과.
3. 375×812 자연 완주 1회(`driver_r188.mjs`, cfg 는 `F:/temp/r190_cfg.json` 을 복사해 `name`=`r194_m375_dev`, `url`=`http://127.0.0.1:5181/`, `outRoot`=`F:/temp/r194-runs`). 기대: `ended: ending-reached`, issues 0, `smallN` 0, `summary.json` 의 `smallFont` 0, 영수증·잠김 문장 잘림이 `clipped` 에 없어야 한다. `tools/p1-lanes/measure/probe_small_screens_r192.mjs` 의 12px 미만 전수 확인도 0 을 유지해야 한다(r192 수정이 되살아나지 않았는지). 1280×800 자연 완주 1회(`name`=`r194_d1280_dev`)로 잠김 문장 가로 잘림 0 유지를 확인한다. 이벤트 카드 가로 넘침 0(`probe_card_overflow_r193`), `result-stat-delta` 말줄임 0(`probe_result_delta_r193`)도 유지돼야 한다.
4. `node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/` → `output/part1-five-ending-dispatch/*/result.json` 5개 모두 `"pass": true` 이고 수정 시각이 방금인지 확인 → QA 서버 종료.
5. 증거 폴더 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-31/lane-ui-r194/` 를 만들고 `dispatch/` 에 결과 5개를 `<ENDING>.result.json` 으로 복사.
6. 체인: `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r194 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261031-P1-R194-UI > F:/temp/r194_chain.log 2>&1` (약 25분, 백그라운드 실행 후 로그 끝을 읽는다). 성공 기준: 로그 끝에 `preview https://....donggrolgamebook.pages.dev`, `readback 19 / 19`, `DONE evidence=`, 증거 폴더 `content-guard.log` 끝이 `exit=0`. Cloudflare 배포가 비대화형 OAuth 오류로 한 번 실패하면 같은 빌드 폴더로 `npx wrangler pages deploy "<build>" --project-name=donggrolgamebook --branch=preview-260914 --commit-dirty=true` 만 손으로 다시 하고 체인 스크립트의 readback `node -e` 블록을 같은 코드로 실행한다. 다른 이유의 실패는 고치지 말고 출력 그대로 보고한다.
7. 체인 뒤 `git status --short` 에서 `docs/ops/*AUDIT*.json|md` 와 `PART1_CHAPTER_QUALITY.json` 중 **generated_at 만 바뀐 파일**은 `git show HEAD:<경로> > <경로>`(Bash, 바이트 그대로)로 되돌린다. `runtimeClosure.json`, `PART1_STEP02_TOOLCHAIN_LOCK.json`, `part1ImmutableMediaIndex.json` 의 변경은 봉인이니 둔다.
8. 배포본(체인이 만든 preview URL)에서 `driver_r188.mjs` 375 자연 완주 1회(`name`=`r194_m375_prev`)와 `probe_small_screens_r192.mjs` 재실행(가능한 범위)과 완주 `smallFont` 로 12px 미만 0 유지를 확인한다. 1~3번 수정은 배포본 375/1280 완주와 가능한 프로브로 확인한다. 배포본에는 DEV 훅(`window.__part1Store`)이 없으니 훅이 필요한 프로브는 대신 완주 `clipped`·`smallFont` 로 확인한다.

## 하지 않는 것
추적 파일은 CSS(`apps/part1/src/styles/*.css`)와 체인이 갱신하는 봉인 파일 외에는 고치지 않는다(`ChapterMapScreen.tsx` 는 건드리지 않는다). 장 JSON·대사·그림·음성·점수표·기한 값은 건드리지 않는다. 커밋·푸시·삭제·production 배포 금지. 측정 프로세스나 다른 프로젝트의 프로세스를 이름으로 죽이지 않는다.

## 산출물
최종 메시지(한국어, 350단어 이내) 와 **같은 내용을 증거 폴더 `REPORT.md` 에도 쓴다**(마지막 메시지가 사라질 수 있다): ① 바꾼 파일과 규칙(전/후 수치: 12px 미만 글자 수(화면별), 지도 캔버스 최대·페이지 최대, 1280 잠김 문장 가로 잘림 건수), ② 타입 검사·자연 완주 결과(smallFont, clipped), ③ 엔딩 5/5·체인 결과(preview URL, readback, content-guard), ④ 배포본 완주 확인, ⑤ 이상한 점·실패(출력 그대로), ⑥ 되돌린 파일 목록, ⑦ 4번 「최종 목표」 줄이 빠진 원인(CSS 가림 / 렌더 조건 / 상태), 66행 타일 높이 전/후(제1~5장, 375·360).

## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 측정·체인이 두 번 실패했을 때, 한도에 닿았을 때(어디까지 했는지 적는다), 메모리 부족(`ArrayMemoryError`, 커밋 메모리 60GB 이상)이면 5분 쉬고 한 번만 다시 하고 그래도 안 되면 멈추고 보고한다.
