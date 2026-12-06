# 레인 지시: r198 회귀 복구 — r196/r197 이 만든 내 정보 창 스크롤·첫 교전 카드 수 감소·360 탐색 칩 (구현 + 체인 + 검증)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `rm` 쓰지 않기, 프로세스를 이름으로 죽이지 않기). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 소스는 r197 커밋 `196d0e3`(preview 88d4dbcc). 이번 릴리스 번호는 **r198**. 시작 전에 이 저장소를 쓰는 다른 작업자·서버가 없는지 확인한다(`Get-CimInstance Win32_Process`, 명령줄에 `DonggrolGameBook` 이 든 node·python·claude, 자기 자신 제외). 브라우저는 한 번에 하나만. `git status` 의 `docs/ops/*AUDIT*` 수정은 generated_at 만 바뀐 것이니 건드리지 않는다.

## 배경
r197 독립 재채점은 8,753점으로 r194(8,794)보다 41점 낮다. r196/r197 에서 화면에 규칙 한 줄들을 더한 것이 아래 회귀를 만들었다. 읽을 것: `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-11-01\rescore-r197\` 의 `MERGED_r197.md`(32·40·41·59·63·30 행), `MEASURE_REPORT.md`, `SCORE_REPORT_AE.md`, `SCORE_REPORT_FJ.md`. 목표는 **새로 얻은 것(교전 코치 1회, 일반 교전 규칙 라벨 26/26, 규칙 3개 노출, 지도 코치 1회, 지도 도움말 규칙)을 유지하면서 회귀만 없애는 것**이다. 음성이 입혀진 문장은 수정 금지, 기준 문구는 완화하지 않는다.

1. **375 내 정보 창이 88px 스크롤됨(59행 94→83)** — r196 이 `StatsModal.tsx` 규칙 블록에 3줄을 더한 것이 원인(규칙 블록 249px, 여섯 수치는 812px 첫 화면에 유지라고 보고됐으나 창 전체가 88px 스크롤). 규칙 문구를 유지하면서 창 안 스크롤 0 이 되게 한다(블록 접기 없이 줄 간격·패딩·폰트 12px 바닥 안에서 압축하거나, 규칙 3줄을 더 짧은 같은 뜻 문구로 줄이거나, 규칙 블록을 `<details>` 처럼 기본 접힘으로 두되 기준표 47행 「화면에 있다」를 만족하는지 먼저 읽고 판단). 14개 화면 중 내 정보 창만 해당.
2. **첫 교전에서 보이는 카드가 3장→2장(63행 94→87, 32행 87→78, 40행 91→89)** — r196 이 `BattleScreen.tsx` 교전 헤더에 규칙 한 줄(`data-part1-kind-rule`)을 넣어 헤더가 커졌다(헤더 최대 164px, r197 의 핵심 교전 규칙 ③ 한 줄 포함). 375×812 첫 교전 화면에서 카드 윗면이 다시 3장 보이게 헤더 높이를 줄인다(규칙 라벨은 유지: 한 줄 클램프 + 정보 칩과 같은 줄에 병합, 여백 축소 등). 기준표 63·32·40행 문구가 요구하는 카드 수/숫자 한도를 먼저 읽는다. 전투 화면 12px·44px 터치 대상 유지.
3. **360 폭에서 탐색 칩이 `display:none`(30행)** — r195 는 375 에서만 복구했다. 360 에서도 보이게 하거나, 불가능하면 이유(줄 넘침)와 대안을 보고한다. 360 에서 HUD 가 넘치면 안 된다.
4. **1280 last 전략 지도에서 노드 겹침 3표본(41행 −5)** — 재현을 시도한다: `F:/temp/rescore-r197/` 의 해당 표본(scan/probe 출력)과 `probe_map_save_overlap.mjs`·`probe_map_r191.mjs` 로 어느 노드 쌍인지 찾아 겹침 0 이 되게 CSS 로 고친다. 재현이 안 되면 고치지 말고 시도한 방법을 보고한다.

고치지 않는 것: 이벤트 본문 시작 y 300px(65행), 기한·교전 길이 밸런스(34행), 53행 열 비율, 23행 정의 문제, 「다리 중간쯤」, 12px 바닥 해제, 음성 대사·내레이션, 그림·음성 파일. 회귀를 고치다가 r195~r197 에서 얻은 것(코치 1/1/1, 일반 교전 26/26, 지도 도움말 규칙, HUD 칩 57×30)을 잃으면 안 된다 — 각 수정 전후로 `probe_kind_rule_r196.mjs`·`probe_key_rule_r197.mjs`·`probe_hud_map_r195.mjs`·배포본 코치 3판으로 유지를 확인한다.

## 할 일 (순서대로, 한 번에 하나)
1. 위 4가지를 CSS 에서 고친다(원인 규칙을 `grep` 으로 찾아 해당 파일 끝에 r198 주석 블록으로 덧붙이는 방식이 안전하다. 줄바꿈 방식(LF/CRLF)은 기존 파일을 따른다). 각 수정은 QA 서버(`npx vite --config apps/part1/vite.config.ts --port 5181 --strictPort --host 127.0.0.1`, 백그라운드)에서 before/after 를 잰다.
2. `npm run -s typecheck:apps:read-only` 통과.
3. 375×812 자연 완주 1회(`driver_r188.mjs`, cfg 는 `F:/temp/r190_cfg.json` 을 복사해 `name`=`r198_m375_dev`, `url`=`http://127.0.0.1:5181/`, `outRoot`=`F:/temp/r198-runs`). 기대: `ended: ending-reached`, issues 0, `smallN` 0, `summary.json` 의 `smallFont` 0, 영수증·잠김 문장 잘림이 `clipped` 에 없어야 한다. `tools/p1-lanes/measure/probe_small_screens_r192.mjs` 의 12px 미만 전수 확인도 0 을 유지해야 한다(r192 수정이 되살아나지 않았는지). 1280×800 자연 완주 1회(`name`=`r198_d1280_dev`)로 잠김 문장 가로 잘림 0 유지를 확인한다. 이벤트 카드 가로 넘침 0(`probe_card_overflow_r193`), `result-stat-delta` 말줄임 0(`probe_result_delta_r193`)도 유지돼야 한다.
4. `node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/` → `output/part1-five-ending-dispatch/*/result.json` 5개 모두 `"pass": true` 이고 수정 시각이 방금인지 확인 → QA 서버 종료.
5. 증거 폴더 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-11-01/lane-ui-r198/` 를 만들고 `dispatch/` 에 결과 5개를 `<ENDING>.result.json` 으로 복사.
6. 체인: `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r198 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261101-P1-R198-UI > F:/temp/r198_chain.log 2>&1` (약 25분, 백그라운드 실행 후 로그 끝을 읽는다). 성공 기준: 로그 끝에 `preview https://....donggrolgamebook.pages.dev`, `readback 19 / 19`, `DONE evidence=`, 증거 폴더 `content-guard.log` 끝이 `exit=0`. Cloudflare 배포가 비대화형 OAuth 오류로 한 번 실패하면 같은 빌드 폴더로 `npx wrangler pages deploy "<build>" --project-name=donggrolgamebook --branch=preview-260914 --commit-dirty=true` 만 손으로 다시 하고 체인 스크립트의 readback `node -e` 블록을 같은 코드로 실행한다. 다른 이유의 실패는 고치지 말고 출력 그대로 보고한다.
7. 체인 뒤 `git status --short` 에서 `docs/ops/*AUDIT*.json|md` 와 `PART1_CHAPTER_QUALITY.json` 중 **generated_at 만 바뀐 파일**은 `git show HEAD:<경로> > <경로>`(Bash, 바이트 그대로)로 되돌린다. `runtimeClosure.json`, `PART1_STEP02_TOOLCHAIN_LOCK.json`, `part1ImmutableMediaIndex.json` 의 변경은 봉인이니 둔다.
8. 배포본(체인이 만든 preview URL)에서 `driver_r188.mjs` 375 자연 완주 1회(`name`=`r198_m375_prev`)와 `probe_small_screens_r192.mjs` 재실행(가능한 범위)과 완주 `smallFont` 로 12px 미만 0 유지를 확인한다. 1~3번 수정은 배포본 375/1280 완주와 가능한 프로브로 확인한다. 배포본에는 DEV 훅(`window.__part1Store`)이 없으니 훅이 필요한 프로브는 대신 완주 `clipped`·`smallFont` 로 확인한다.

## 하지 않는 것
추적 파일은 CSS(`apps/part1/src/styles/*.css`)와 체인이 갱신하는 봉인 파일 외에는 고치지 않는다(`ChapterMapScreen.tsx` 는 건드리지 않는다). 장 JSON·대사·그림·음성·점수표·기한 값은 건드리지 않는다. 커밋·푸시·삭제·production 배포 금지. 측정 프로세스나 다른 프로젝트의 프로세스를 이름으로 죽이지 않는다.

## 산출물
최종 메시지(한국어, 350단어 이내) 와 **같은 내용을 증거 폴더 `REPORT.md` 에도 쓴다**(마지막 메시지가 사라질 수 있다): ① 바꾼 파일과 규칙(전/후 수치: 12px 미만 글자 수(화면별), 지도 캔버스 최대·페이지 최대, 1280 잠김 문장 가로 잘림 건수), ② 타입 검사·자연 완주 결과(smallFont, clipped), ③ 엔딩 5/5·체인 결과(preview URL, readback, content-guard), ④ 배포본 완주 확인, ⑤ 이상한 점·실패(출력 그대로), ⑥ 되돌린 파일 목록, ⑦ 1~4번 각각의 원인과 전/후 수치(내 정보 창 스크롤 px, 첫 교전 카드 수, 360 칩 폭, 노드 겹침 표본) 그리고 유지 확인 결과

## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 측정·체인이 두 번 실패했을 때, 한도에 닿았을 때(어디까지 했는지 적는다), 메모리 부족(`ArrayMemoryError`, 커밋 메모리 60GB 이상)이면 5분 쉬고 한 번만 다시 하고 그래도 안 되면 멈추고 보고한다.

