# 레인 지시: r191 결함 보완 — 전투 영수증 말줄임·지도 노드 그림 띠·잠김 문장 잘림 (CSS만, 구현 + 체인 + 검증)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, 프로세스를 이름으로 죽이지 않기, `rm` 쓰지 않기). 계정 이름은 그 문서에 lhb0212 라고 적혀 있지만 이번 실행은 ksc0 이고 규칙은 같다. 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `3c93147`(r190, preview 7f6995e8). 이번 릴리스 번호는 **r191**. 시작 전에 이 저장소를 쓰는 다른 작업자·서버가 없는지 확인한다(`Get-CimInstance Win32_Process`, 명령줄에 `DonggrolGameBook` 이 든 node·python·claude, 자기 자신 제외). 브라우저는 한 번에 하나만 띄운다. `git status` 의 `docs/ops/*AUDIT*` 6개 수정은 generated_at 만 바뀐 것이니 건드리지 않는다. `tools/p1-lanes/measure/_m.mjs`·`_s.mjs`·`probe_restart_chain.mjs`·`probe_thumbs_clean.mjs` 는 옛 임시 파일이다.

## 배경
r190 독립 재채점은 8,795점이다(채점표 `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-09-16\gamer-review-r16\GAMER_SCORECARD_100.r190-absolute-20261030.md`). 그 표의 70·50·89행과 「새 결함」을 먼저 읽는다. 이번에 고칠 것은 아래 네 가지이고 **전부 CSS 로만** 한다(문장·장 JSON·그림·음성·기한 값은 바꾸지 않는다).

1. **전투 보상 영수증 머리 `<strong>` 「서비스 계단 매복」 말줄임(r190 회귀)** — 375px 에서 123→118px 로 잘린다(6판 중 5판). r189 에는 없었다. 원인은 r190 의 12px 바닥(`apps/part1/src/styles/chrome-polish.css` 맨 끝 블록)이 이 머리 글자를 키운 것으로 추정(미검증). 재현·측정은 `tools/p1-lanes/measure/probe_clip_battle_r190.mjs` 와 채점표 70행·「새 결함」 1번의 절차를 쓴다. 고친 뒤 말줄임이 0 이어야 한다(줄바꿈을 허용하거나 패딩·자간을 줄이는 방식. 글자 12px 바닥은 유지).
2. **전투 영수증 요약 `receipt-axis-summary` 한 줄 말줄임(70행, r183 설계)** — 375 에서 296~538px 문장이 229px 에서 잘린다. 2줄까지 줄바꿈하도록 바꿔(말줄임 없이 전문 노출) 70행의 「말줄임 잘림 0」 조건을 채운다. 전투 결과/영수증 화면의 375 문서 높이가 r190 값(전투 화면, 장 결과 1,355~1,522px)을 기준(장 결과 1,800px)보다 넘지 않는지 확인한다.
3. **지도 노드 카드 그림 띠가 126×30px 로 너무 얇다(사용자 결정 전 임시 완화)** — r190 이 `apps/part1/src/styles/map-polish.css` 맨 끝에서 30px 로 줄였다. 지도 캔버스 최대가 1,200px(r190 실측 1,171px, first 전략) 안, 지도 페이지 2,400px(r190 2,335px) 안에 드는 선에서 그림 높이를 되돌린다(34~36px 를 시도하고, 캔버스 1,200px 를 넘으면 그 아래 최대값을 고른다). 숫자는 `probe_map_chapters.mjs` 로 5개 장 저장에서 잰 뒤 보고한다.
4. **잠긴 노드 카드 문장 4px 잘림(50행)** — `map-node-key-why` 130→126px 로 한 줄이 잘리는 사례가 판당 1건(scan375b 잠긴 카드). 채점표 50행 근거 참고. `-webkit-line-clamp`/높이 계산을 손봐 전문이 보이게 하되, 3번의 높이 한도를 지킨다.

고치지 않는 것: 이벤트 본문 시작 y 300px(65행), 기한 밸런스(44행), 「다리 중간쯤」 본문(음성 잠금), 12px 바닥 해제.

## 할 일 (순서대로, 한 번에 하나)
1. 위 4가지를 CSS 에서 고친다(원인 규칙을 `grep` 으로 찾아 같은 파일의 끝에 r191 주석 블록으로 덧붙이는 방식이 안전하다. CRLF/LF 섞이지 않게 기존 파일 방식을 따른다). 각 수정은 DEV 가 아니라 QA 서버(`npx vite --config apps/part1/vite.config.ts --port 5181 --strictPort --host 127.0.0.1`, 백그라운드)에서 375px 로 before/after 를 잰다.
2. `npm run -s typecheck:apps:read-only` 통과.
3. 375×812 자연 완주 1회(`driver_r188.mjs`, cfg 는 `F:/temp/r190_cfg.json` 을 복사해 `name`=`r191_m375_dev`, `url`=`http://127.0.0.1:5181/`, `outRoot`=`F:/temp/r191-runs`). 기대: `ended: ending-reached`, issues 0, `smallN` 0, `summary.json` 의 `smallFont` 0, clipped 에 `receipt-axis-summary`·영수증 머리가 없어야 한다. 이어서 `probe_small_all_r190.mjs` 로 12px 미만 0 유지 확인.
4. `node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/` → `output/part1-five-ending-dispatch/*/result.json` 5개 모두 `"pass": true` 이고 수정 시각이 방금인지 확인 → QA 서버 종료.
5. 증거 폴더 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-30/lane-ui-r191/` 를 만들고 `dispatch/` 에 결과 5개를 `<ENDING>.result.json` 으로 복사.
6. 체인: `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r191 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261030-P1-R191-UI > F:/temp/r191_chain.log 2>&1` (약 25분, 백그라운드 실행 후 로그 끝을 읽는다). 성공 기준: 로그 끝에 `preview https://....donggrolgamebook.pages.dev`, `readback 19 / 19`, `DONE evidence=`, 증거 폴더 `content-guard.log` 끝이 `exit=0`. Cloudflare 배포가 비대화형 OAuth 오류로 한 번 실패하면 같은 빌드 폴더로 `npx wrangler pages deploy "<build>" --project-name=donggrolgamebook --branch=preview-260914 --commit-dirty=true` 만 손으로 다시 하고 체인 스크립트의 readback `node -e` 블록을 같은 코드로 실행한다. 다른 이유의 실패는 고치지 말고 출력 그대로 보고한다.
7. 체인 뒤 `git status --short` 에서 `docs/ops/*AUDIT*.json|md` 와 `PART1_CHAPTER_QUALITY.json` 중 **generated_at 만 바뀐 파일**은 `git show HEAD:<경로> > <경로>`(Bash, 바이트 그대로)로 되돌린다. `runtimeClosure.json`, `PART1_STEP02_TOOLCHAIN_LOCK.json`, `part1ImmutableMediaIndex.json` 의 변경은 봉인이니 둔다.
8. 배포본(체인이 만든 preview URL)에서 `driver_r188.mjs` 375 자연 완주 1회(`name`=`r191_m375_prev`)와 `probe_clip_battle_r190.mjs` 재실행으로 말줄임 0 을 확인한다.

## 하지 않는 것
추적 파일은 CSS(`apps/part1/src/styles/*.css`)와 체인이 갱신하는 봉인 파일 외에는 고치지 않는다. 장 JSON·대사·그림·음성·점수표·기한 값은 건드리지 않는다. 커밋·푸시·삭제·production 배포 금지. 측정 프로세스나 다른 프로젝트의 프로세스를 이름으로 죽이지 않는다.

## 산출물
최종 메시지(한국어, 350단어 이내) 와 **같은 내용을 증거 폴더 `REPORT.md` 에도 쓴다**(마지막 메시지가 사라질 수 있다): ① 바꾼 파일과 규칙(전/후 수치: 영수증 머리 폭, 요약 줄 수, 지도 그림 높이·캔버스 최대·지도 페이지 최대, 잠김 문장 잘림 건수), ② 타입 검사·자연 완주 결과(smallFont, clipped), ③ 엔딩 5/5·체인 결과(preview URL, readback, content-guard), ④ 배포본 완주·말줄임 0 확인, ⑤ 이상한 점·실패(출력 그대로), ⑥ 되돌린 파일 목록.

## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 측정·체인이 두 번 실패했을 때, 한도에 닿았을 때(어디까지 했는지 적는다), 메모리 부족(`ArrayMemoryError`, 커밋 메모리 60GB 이상)이면 5분 쉬고 한 번만 다시 하고 그래도 안 되면 멈추고 보고한다.
