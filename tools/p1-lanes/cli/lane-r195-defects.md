# 레인 지시: r195 결함 보완 — 375 HUD 탐색 칩 폭 0, 1280 이벤트 2단 비율, 제3장 지도 배경 표시 높이, 선택 카드 높이 (UI·CSS 위주, 구현 + 체인 + 검증)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `rm` 쓰지 않기, 프로세스를 이름으로 죽이지 않기). 이번 실행은 ksc0 이다. 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 소스는 r194 `0726855`(preview 0cb3d147). 이번 릴리스 번호는 **r195**. 시작 전에 이 저장소를 쓰는 다른 작업자·서버가 없는지 확인한다(`Get-CimInstance Win32_Process`, 명령줄에 `DonggrolGameBook` 이 든 node·python·claude, 자기 자신 제외). 브라우저는 한 번에 하나만 띄운다. `git status` 의 `docs/ops/*AUDIT*` 6개 수정은 generated_at 만 바뀐 것이니 건드리지 않는다.

## 배경
r194 독립 재채점은 8,794점이다. 읽을 것: `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-11-01\rescore-r194\` 의 `MERGED_r194.md`(30·53·90·22 행)와 `MEASURE_REPORT.md`, 그리고 계획 `...\2026-11-01\plan\AGY_ARGON_PLAN_9500.md` 의 r196 항목(참고용 — 그 문서의 증분 추정은 검증되지 않았으니 그대로 믿지 말고 직접 잰 값으로 판단한다). **전부 CSS 로만** 하고, CSS 로 안 풀리는 한 곳만 TSX 최소 변경을 허용한다(그 경우 사유와 변경 줄을 보고서에 적는다). 문장·장 JSON·그림 파일·음성·기한 값은 바꾸지 않는다. 음성이 입혀진 문장은 어떤 경우에도 수정 금지.

1. **375 HUD 「탐색 N/M」 칩이 DOM 에는 있으나 폭 0 으로 안 보임(30행, 34/34 표본)** — 원인 규칙을 찾아(r190~r194 의 12px 바닥·nowrap·`flex`/`min-width` 충돌이 의심됨, 미검증) 화면에 읽히게(너비>0, 12px 이상, 잘림 없음) 고친다. 다른 HUD 칩이 밀려 잘리지 않는지 확인한다.
2. **1280 이벤트 2단 레이아웃 비율이 56:44 로 실측됨(기준은 44:56, 53행)** — `event-polish.css` 의 그리드 열 비율을 확인하고, 기준표(`...\2026-10-21\P1_ROW_95_CRITERIA.md` 의 53행 문구)가 어느 쪽 열을 어느 값으로 요구하는지 **먼저 읽고 확인한 뒤** 맞춘다. 문구가 모호하면 고치지 말고 보고한다. 375/768 레이아웃은 변하면 안 된다.
3. **375 제3장 지도 배경이 원본 높이 941px 보다 큰 1,014px 로 표시됨(90행)** — 배경 이미지 파일은 바꾸지 않고 표시 크기(CSS)만 원본 높이 이내로 맞춘다. 노드 카드와 캔버스가 겹치지 않는지 `probe_map_save_overlap.mjs`·`probe_map_r191.mjs`·`probe_map_chapters.mjs` 로 5개 장 전/후를 잰다(캔버스 724/906/814/651 높이가 바뀌면 이유를 적는다). 노드 그림 34px 유지.
4. **375 선택지 카드 높이 160px 초과 81장(22행)** — r194 에서 148→81장으로 줄었다. 글자 크기(12px 바닥)와 터치 대상(44px)을 해치지 않는 범위에서 더 줄인다. `probe_card_widths`(공식 프로브)로 전/후 장수·최대 높이를 잰다. 모든 장이 안 되면 최선과 남은 장의 공통 원인을 보고한다. 선택지 라벨 문장은 바꾸지 않는다.

고치지 않는 것: 이벤트 본문 시작 y 300px(65행), 기한 밸런스(44행), 「다리 중간쯤」 본문, 12px 바닥 해제, 문장 내용, 음성·BGM·그림 파일, 서비스 정보 연락처(작성할 연락처 정보가 없다 — 사용자 결정), 프롤로그/첫 허브 대기 시간.

## 할 일 (순서대로, 한 번에 하나)
1. 위 4가지를 CSS 에서 고친다(원인 규칙을 `grep` 으로 찾아 해당 파일 끝에 r195 주석 블록으로 덧붙이는 방식이 안전하다. 줄바꿈 방식(LF/CRLF)은 기존 파일을 따른다). 각 수정은 QA 서버(`npx vite --config apps/part1/vite.config.ts --port 5181 --strictPort --host 127.0.0.1`, 백그라운드)에서 before/after 를 잰다.
2. `npm run -s typecheck:apps:read-only` 통과.
3. 375×812 자연 완주 1회(`driver_r188.mjs`, cfg 는 `F:/temp/r190_cfg.json` 을 복사해 `name`=`r195_m375_dev`, `url`=`http://127.0.0.1:5181/`, `outRoot`=`F:/temp/r195-runs`). 기대: `ended: ending-reached`, issues 0, `smallN` 0, `summary.json` 의 `smallFont` 0, 영수증·잠김 문장 잘림이 `clipped` 에 없어야 한다. `tools/p1-lanes/measure/probe_small_screens_r192.mjs` 의 12px 미만 전수 확인도 0 을 유지해야 한다(r192 수정이 되살아나지 않았는지). 1280×800 자연 완주 1회(`name`=`r195_d1280_dev`)로 잠김 문장 가로 잘림 0 유지를 확인한다. 이벤트 카드 가로 넘침 0(`probe_card_overflow_r193`), `result-stat-delta` 말줄임 0(`probe_result_delta_r193`)도 유지돼야 한다.
4. `node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/` → `output/part1-five-ending-dispatch/*/result.json` 5개 모두 `"pass": true` 이고 수정 시각이 방금인지 확인 → QA 서버 종료.
5. 증거 폴더 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-11-01/lane-ui-r195/` 를 만들고 `dispatch/` 에 결과 5개를 `<ENDING>.result.json` 으로 복사.
6. 체인: `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r195 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261101-P1-R195-UI > F:/temp/r195_chain.log 2>&1` (약 25분, 백그라운드 실행 후 로그 끝을 읽는다). 성공 기준: 로그 끝에 `preview https://....donggrolgamebook.pages.dev`, `readback 19 / 19`, `DONE evidence=`, 증거 폴더 `content-guard.log` 끝이 `exit=0`. Cloudflare 배포가 비대화형 OAuth 오류로 한 번 실패하면 같은 빌드 폴더로 `npx wrangler pages deploy "<build>" --project-name=donggrolgamebook --branch=preview-260914 --commit-dirty=true` 만 손으로 다시 하고 체인 스크립트의 readback `node -e` 블록을 같은 코드로 실행한다. 다른 이유의 실패는 고치지 말고 출력 그대로 보고한다.
7. 체인 뒤 `git status --short` 에서 `docs/ops/*AUDIT*.json|md` 와 `PART1_CHAPTER_QUALITY.json` 중 **generated_at 만 바뀐 파일**은 `git show HEAD:<경로> > <경로>`(Bash, 바이트 그대로)로 되돌린다. `runtimeClosure.json`, `PART1_STEP02_TOOLCHAIN_LOCK.json`, `part1ImmutableMediaIndex.json` 의 변경은 봉인이니 둔다.
8. 배포본(체인이 만든 preview URL)에서 `driver_r188.mjs` 375 자연 완주 1회(`name`=`r195_m375_prev`)와 `probe_small_screens_r192.mjs` 재실행(가능한 범위)과 완주 `smallFont` 로 12px 미만 0 유지를 확인한다. 1~3번 수정은 배포본 375/1280 완주와 가능한 프로브로 확인한다. 배포본에는 DEV 훅(`window.__part1Store`)이 없으니 훅이 필요한 프로브는 대신 완주 `clipped`·`smallFont` 로 확인한다.

## 하지 않는 것
추적 파일은 CSS(`apps/part1/src/styles/*.css`)와 체인이 갱신하는 봉인 파일 외에는 고치지 않는다(`ChapterMapScreen.tsx` 는 건드리지 않는다). 장 JSON·대사·그림·음성·점수표·기한 값은 건드리지 않는다. 커밋·푸시·삭제·production 배포 금지. 측정 프로세스나 다른 프로젝트의 프로세스를 이름으로 죽이지 않는다.

## 산출물
최종 메시지(한국어, 350단어 이내) 와 **같은 내용을 증거 폴더 `REPORT.md` 에도 쓴다**(마지막 메시지가 사라질 수 있다): ① 바꾼 파일과 규칙(전/후 수치: 12px 미만 글자 수(화면별), 지도 캔버스 최대·페이지 최대, 1280 잠김 문장 가로 잘림 건수), ② 타입 검사·자연 완주 결과(smallFont, clipped), ③ 엔딩 5/5·체인 결과(preview URL, readback, content-guard), ④ 배포본 완주 확인, ⑤ 이상한 점·실패(출력 그대로), ⑥ 되돌린 파일 목록, ⑦ 1~4번 각각의 원인 규칙과 전/후 수치(30행 칩 폭, 53행 열 비율, 90행 배경 높이, 22행 160px 초과 장수·최대 높이)

## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 측정·체인이 두 번 실패했을 때, 한도에 닿았을 때(어디까지 했는지 적는다), 메모리 부족(`ArrayMemoryError`, 커밋 메모리 60GB 이상)이면 5분 쉬고 한 번만 다시 하고 그래도 안 되면 멈추고 보고한다.

## 이전 작업자가 한도로 멈춘 흔적 (이 실행은 lhb0212 가 이어받는다)
앞선 ksc0 작업자가 5시간 한도로 멈췄고 보고서를 못 썼다. 작업 트리에 **이미 수정이 남아 있다**: `git diff` 로 `apps/part1/src/components/HUD.tsx`(1줄), `chrome-polish.css`, `event-polish.css`, `map-polish.css`(r195 블록)를 확인한다. 이 수정을 버리지 말고 먼저 읽어서 무엇을 의도했는지 파악한 뒤, 1~4번 각각이 실제로 해결됐는지 before/after 로 **다시 잰다**. 해결된 것은 그대로 두고, 모자란 것만 이어서 고친다. 의도가 불분명하거나 해롭다고 판단되는 수정만 되돌린다(그 이유를 보고서에 적는다). `F:/temp/r195*` 에 이전 작업자의 측정 파일이 있을 수 있으니 `summary.json` 이 정상인 판만 재사용한다. QA 서버 포트 5181 을 쓰는 이전 작업자의 node 가 남아 있으면 PID 로 확인해 끝난 뒤 시작한다. 측정 전용 작업자 둘이 5191·5192 포트를 쓰고 있으니 건드리지 않는다. HUD.tsx 를 고쳤다면 보고서에 사유와 변경 줄을 적는다.
