# 레인 지시: r193 결함 보완 — 결과 화면 수치 말줄임·지도 최종 목표 줄·가로 넘침 3곳·클릭 시험 (CSS만, 구현 + 체인 + 검증)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `rm` 쓰지 않기, 프로세스를 이름으로 죽이지 않기). 계정 이름은 그 문서에 lhb0212 라고 적혀 있지만 이번 실행은 wlflaqk12 이고 규칙은 같다. 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `9fc21fb`(소스는 r193 `28965f0`, preview 8fa65b7f와 같다). 이번 릴리스 번호는 **r193**. 시작 전에 이 저장소를 쓰는 다른 작업자·서버가 없는지 확인한다(`Get-CimInstance Win32_Process`, 명령줄에 `DonggrolGameBook` 이 든 node·python·claude, 자기 자신 제외). 브라우저는 한 번에 하나만 띄운다. `git status` 의 `docs/ops/*AUDIT*` 6개 수정은 generated_at 만 바뀐 것이니 건드리지 않는다. `tools/p1-lanes/measure/_m.mjs`·`_s.mjs`·`probe_restart_chain.mjs`·`probe_thumbs_clean.mjs` 는 옛 임시 파일이다.

## 배경
r192 재채점(분리 방식, 합산 8,773점)과 측정표가 남긴 결함을 고친다. 읽을 것: `G:\Donggri_DevDrive\storage\codex-control\specs60907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook6-10-31escore-r193\` 의 `MEASURE_REPORT.md`, `SCORE_REPORT_AE.md`, `SCORE_REPORT_FJ.md`(66·70·42·54행 근거). 전부 CSS(필요하면 지도 줄의 조건부 렌더 한 곳)로만 한다. 문장·장 JSON·그림·음성·기한 값은 바꾸지 않는다.

1. **375 제5장 결과 `result-stat-delta` 말줄임(74→68px, 6판 중 3판)** — `apps/part1/src/styles/result-polish.css` 11행의 `white-space: nowrap; overflow: hidden; text-overflow: ellipsis` 와 268행 근처 규칙, r191/r193 의 12px 바닥(`chrome-polish.css`)이 글자를 키워 폭이 모자란 것으로 보인다(미검증). 말줄임 없이 전문이 보이게(줄바꿈 허용) 한다. 66·70행(각 −12·−7)의 원인이다. 결과 화면 높이가 375에서 1,800px 한도(r191 1,355~1,522px) 안인지 확인한다.
2. **지도 「최종 목표」 줄이 일부 표본에서 빠짐(375 38표본 중 1, 768 20표본 중 2)** — `apps/part1/src/screens/ChapterMapScreen.tsx` 712행 근처(`travelTarget` 조건). 빠지는 표본의 저장·상태를 `F:/temp/rescore-r192/` 의 scan375·scan768 에서 찾아 **줄이 CSS 로 가려진 것인지(r193 지도 CSS 때문), 상태 때문에 처음부터 렌더되지 않은 것인지** 먼저 가른다. 가려진 것이면 CSS 로 고치고, 렌더 조건이 원인이면 원인을 보고서에 적고 설계 변경 없이 보이는 쪽으로만 고친다(애매하면 고치지 말고 보고). 42행(92→87)의 원인이다.
3. **375 ROOFTOP_SIGNAL(`EV_CH01_ROOFTOP_SIGNAL`) 선택지 카드 가로 넘침** — 원인 요소를 찾아 넘침 0 으로.
4. **1280 「선착장의 거래」 가로 잘림 14px(2판)** 과 **1280 잠김 문장 2px 잘림(3판 중 1판)** — r193 가 해소했다는 곳과 다른 판이다. 해당 요소를 찾아 0 으로. 잠김 문장은 한 문장 수정으로 끝내지 말고 CH01~CH05 잠김 문장 전체를 1280 에서 스캔해 가로 잘림 0 을 확인한다.
5. **54행 정정에 쓸 측정만 추가(코드 변경 없음)** — 「건너뛰기」 버튼(프롤로그·이벤트·엔딩 등 모든 곳)이 375×812 에서 44px 이상이고 다른 요소와 겹치지 않으며 `elementFromPoint` 가 그 버튼 자신을 돌려주는지(실제 클릭을 받는지) 확인하는 프로브를 새 이름으로 만들어 돌리고 결과를 보고서에 표로 적는다. 겹쳐서 클릭을 못 받는 곳이 있으면 그것도 CSS 로 고친다.

고치지 않는 것: 이벤트 본문 시작 y 300px(65행), 기한 밸런스(44행), 「다리 중간쯤」 본문(음성 잠금), 12px 바닥 해제, 문장 내용.

## 할 일 (순서대로, 한 번에 하나)
1. 위 5가지를 CSS 에서 고친다(5번은 프로브)(원인 규칙을 `grep` 으로 찾아 해당 파일 끝에 r193 주석 블록으로 덧붙이는 방식이 안전하다. 줄바꿈 방식(LF/CRLF)은 기존 파일을 따른다). 각 수정은 QA 서버(`npx vite --config apps/part1/vite.config.ts --port 5181 --strictPort --host 127.0.0.1`, 백그라운드)에서 before/after 를 잰다.
2. `npm run -s typecheck:apps:read-only` 통과.
3. 375×812 자연 완주 1회(`driver_r188.mjs`, cfg 는 `F:/temp/r190_cfg.json` 을 복사해 `name`=`r193_m375_dev`, `url`=`http://127.0.0.1:5181/`, `outRoot`=`F:/temp/r193-runs`). 기대: `ended: ending-reached`, issues 0, `smallN` 0, `summary.json` 의 `smallFont` 0, 영수증·잠김 문장 잘림이 `clipped` 에 없어야 한다. `tools/p1-lanes/measure/probe_small_screens_r192.mjs` 의 12px 미만 전수 확인도 0 을 유지해야 한다(r192 수정이 되살아나지 않았는지). 1280×800 자연 완주 1회(`name`=`r193_d1280_dev`)로 잠김 문장 가로 잘림 0 을 확인한다.
4. `node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/` → `output/part1-five-ending-dispatch/*/result.json` 5개 모두 `"pass": true` 이고 수정 시각이 방금인지 확인 → QA 서버 종료.
5. 증거 폴더 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-31/lane-ui-r193/` 를 만들고 `dispatch/` 에 결과 5개를 `<ENDING>.result.json` 으로 복사.
6. 체인: `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r193 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261031-P1-R192-UI > F:/temp/r193_chain.log 2>&1` (약 25분, 백그라운드 실행 후 로그 끝을 읽는다). 성공 기준: 로그 끝에 `preview https://....donggrolgamebook.pages.dev`, `readback 19 / 19`, `DONE evidence=`, 증거 폴더 `content-guard.log` 끝이 `exit=0`. Cloudflare 배포가 비대화형 OAuth 오류로 한 번 실패하면 같은 빌드 폴더로 `npx wrangler pages deploy "<build>" --project-name=donggrolgamebook --branch=preview-260914 --commit-dirty=true` 만 손으로 다시 하고 체인 스크립트의 readback `node -e` 블록을 같은 코드로 실행한다. 다른 이유의 실패는 고치지 말고 출력 그대로 보고한다.
7. 체인 뒤 `git status --short` 에서 `docs/ops/*AUDIT*.json|md` 와 `PART1_CHAPTER_QUALITY.json` 중 **generated_at 만 바뀐 파일**은 `git show HEAD:<경로> > <경로>`(Bash, 바이트 그대로)로 되돌린다. `runtimeClosure.json`, `PART1_STEP02_TOOLCHAIN_LOCK.json`, `part1ImmutableMediaIndex.json` 의 변경은 봉인이니 둔다.
8. 배포본(체인이 만든 preview URL)에서 `driver_r188.mjs` 375 자연 완주 1회(`name`=`r193_m375_prev`)와 `probe_small_screens_r192.mjs` 재실행(가능한 범위)과 완주 `smallFont` 로 12px 미만 0 유지를 확인한다. 2·3·4번 수정은 배포본 1280/375 완주의 `clipped` 로, 5번 프로브는 배포본에서도 돌려 확인한다. 배포본에는 DEV 훅(`window.__part1Store`)이 없으니 훅이 필요한 프로브는 대신 완주 `clipped`·`smallFont` 로 확인한다.

## 하지 않는 것
추적 파일은 CSS(`apps/part1/src/styles/*.css`)와 체인이 갱신하는 봉인 파일 외에는 고치지 않는다(2번의 `ChapterMapScreen.tsx` 렌더 조건은 CSS 로 안 풀릴 때만, 원인을 보고서에 적고 최소 변경으로). 장 JSON·대사·그림·음성·점수표·기한 값은 건드리지 않는다. 커밋·푸시·삭제·production 배포 금지. 측정 프로세스나 다른 프로젝트의 프로세스를 이름으로 죽이지 않는다.

## 산출물
최종 메시지(한국어, 350단어 이내) 와 **같은 내용을 증거 폴더 `REPORT.md` 에도 쓴다**(마지막 메시지가 사라질 수 있다): ① 바꾼 파일과 규칙(전/후 수치: 12px 미만 글자 수(화면별), 지도 캔버스 최대·페이지 최대, 1280 잠김 문장 가로 잘림 건수), ② 타입 검사·자연 완주 결과(smallFont, clipped), ③ 엔딩 5/5·체인 결과(preview URL, readback, content-guard), ④ 배포본 완주 확인, ⑤ 이상한 점·실패(출력 그대로), ⑥ 되돌린 파일 목록, ⑦ 2번에서 「최종 목표」 줄이 빠진 원인(CSS 가림 / 렌더 조건 / 상태)과 5번 클릭 시험 표.

## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 측정·체인이 두 번 실패했을 때, 한도에 닿았을 때(어디까지 했는지 적는다), 메모리 부족(`ArrayMemoryError`, 커밋 메모리 60GB 이상)이면 5분 쉬고 한 번만 다시 하고 그래도 안 되면 멈추고 보고한다.
