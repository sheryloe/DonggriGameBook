# 레인 지시: r192 결함 보완 — 12px 미만 글자 남은 화면·지도 캔버스 여유·1280 잠김 문장 가로 잘림 (CSS만, 구현 + 체인 + 검증)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `rm` 쓰지 않기, 프로세스를 이름으로 죽이지 않기). 계정 이름은 그 문서에 lhb0212 라고 적혀 있지만 이번 실행은 wlflaqk12 이고 규칙은 같다. 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `9619956`(소스는 r191 `9e5ef3e`, preview 10dc629b와 같다). 이번 릴리스 번호는 **r192**. 시작 전에 이 저장소를 쓰는 다른 작업자·서버가 없는지 확인한다(`Get-CimInstance Win32_Process`, 명령줄에 `DonggrolGameBook` 이 든 node·python·claude, 자기 자신 제외). 브라우저는 한 번에 하나만 띄운다. `git status` 의 `docs/ops/*AUDIT*` 6개 수정은 generated_at 만 바뀐 것이니 건드리지 않는다. `tools/p1-lanes/measure/_m.mjs`·`_s.mjs`·`probe_restart_chain.mjs`·`probe_thumbs_clean.mjs` 는 옛 임시 파일이다.

## 배경
r191 독립 재채점은 8,798점이다(채점표 `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-09-16\gamer-review-r16\GAMER_SCORECARD_100.r191-absolute-20261031.md`). 「새로 찾은 결함」과 57·49·70행을 먼저 읽는다. 이번에 고칠 것은 아래이고 **전부 CSS 로만** 한다(문장·장 JSON·그림·음성·기한 값은 바꾸지 않는다).

1. **375 설정 창 라벨 7개가 11.52px** — `apps/part1/src/App.tsx` 592행 근처의 `.audio-mixer-row span`(스타일은 CSS 에서 찾는다). 12px 로 올린다. 설정 창이 375×812 에서 넘치거나 잘리지 않는지도 확인한다.
2. **375 실패 화면 「한계 100%」가 11.52px** — `apps/part1/src/styles/result-polish.css` 143행 근처. 12px 로 올린다.
3. **같은 종류의 숨은 곳 전수 확인** — r191 채점이 처음 열어 본 두 화면에서 나온 것이니 더 있을 수 있다. `tools/p1-lanes/measure/probe_small_all_r190.mjs` 를 읽고, 이 프로브가 열지 않는 화면(설정 창, 오디오 창, 내 정보 창, 실패 화면, 이어하기 게이트, 서비스 정보 `public/service-info.html`, 보관함, 엔딩 갤러리)을 375px 에서 열어 12px 미만 글자를 모두 센다(프로브를 새로 만들 때는 새 이름으로, 기존 추적 파일은 덮어쓰지 않는다). 나온 것은 같은 방식으로 12px 로 올린다. 12px 바닥 규칙의 기존 블록은 `apps/part1/src/styles/chrome-polish.css` 맨 끝이다. 서비스 정보처럼 `public/` 의 정적 HTML 은 `docs/ops/PART1_9500_QUALITY_CONTRACT.json` 에 whole-file 해시로 봉인돼 있어 체인이 다시 봉인하지만, 가능하면 CSS 파일에서 해결한다.
4. **지도 캔버스 최대 1,199px(한도 1,200px)로 여유가 1px** — 375px first 전략 완주에서 문장이 한 줄만 늘어도 한도를 넘는다. 여유를 **12px 이상(캔버스 최대 1,188px 이하)** 으로 넓힌다. 노드 카드 그림 띠 34px 은 r191 에서 읽히게 되돌린 값이니 되도록 유지하고(줄여야 하면 32px 아래로는 내리지 않는다), 카드 안 여백·줄 간격에서 먼저 줄인다. `probe_map_r191.mjs`·`probe_map_chapters.mjs` 로 5개 장 저장에서 전/후를 잰다. 지도 페이지는 2,400px 한도 안(r191 2,363px)이어야 한다.
5. **1280 잠김 문장 1곳이 가로로 3px 잘림** — 말줄임은 아니지만 엄격히 읽으면 70행이 83점이다. 1280×800 에서 잠긴 노드 카드의 `map-node-key-why` 가 가로로 잘리는 곳을 찾아(r191 채점표 70·50행 근거와 새 결함 4번 참고) 잘림이 0 이 되게 한다.

고치지 않는 것: 이벤트 본문 시작 y 300px(65행), 기한 밸런스(44행), 「다리 중간쯤」 본문(음성 잠금), 12px 바닥 해제, 문장 내용.

## 할 일 (순서대로, 한 번에 하나)
1. 위 5가지를 CSS 에서 고친다(원인 규칙을 `grep` 으로 찾아 해당 파일 끝에 r192 주석 블록으로 덧붙이는 방식이 안전하다. 줄바꿈 방식(LF/CRLF)은 기존 파일을 따른다). 각 수정은 QA 서버(`npx vite --config apps/part1/vite.config.ts --port 5181 --strictPort --host 127.0.0.1`, 백그라운드)에서 before/after 를 잰다.
2. `npm run -s typecheck:apps:read-only` 통과.
3. 375×812 자연 완주 1회(`driver_r188.mjs`, cfg 는 `F:/temp/r190_cfg.json` 을 복사해 `name`=`r192_m375_dev`, `url`=`http://127.0.0.1:5181/`, `outRoot`=`F:/temp/r192-runs`). 기대: `ended: ending-reached`, issues 0, `smallN` 0, `summary.json` 의 `smallFont` 0, 영수증·잠김 문장 잘림이 `clipped` 에 없어야 한다. 3번에서 새로 만든 전수 확인 프로브도 0 이어야 한다. 1280×800 자연 완주 1회(`name`=`r192_d1280_dev`)로 잠김 문장 가로 잘림 0 을 확인한다.
4. `node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/` → `output/part1-five-ending-dispatch/*/result.json` 5개 모두 `"pass": true` 이고 수정 시각이 방금인지 확인 → QA 서버 종료.
5. 증거 폴더 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-31/lane-ui-r192/` 를 만들고 `dispatch/` 에 결과 5개를 `<ENDING>.result.json` 으로 복사.
6. 체인: `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r192 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261031-P1-R192-UI > F:/temp/r192_chain.log 2>&1` (약 25분, 백그라운드 실행 후 로그 끝을 읽는다). 성공 기준: 로그 끝에 `preview https://....donggrolgamebook.pages.dev`, `readback 19 / 19`, `DONE evidence=`, 증거 폴더 `content-guard.log` 끝이 `exit=0`. Cloudflare 배포가 비대화형 OAuth 오류로 한 번 실패하면 같은 빌드 폴더로 `npx wrangler pages deploy "<build>" --project-name=donggrolgamebook --branch=preview-260914 --commit-dirty=true` 만 손으로 다시 하고 체인 스크립트의 readback `node -e` 블록을 같은 코드로 실행한다. 다른 이유의 실패는 고치지 말고 출력 그대로 보고한다.
7. 체인 뒤 `git status --short` 에서 `docs/ops/*AUDIT*.json|md` 와 `PART1_CHAPTER_QUALITY.json` 중 **generated_at 만 바뀐 파일**은 `git show HEAD:<경로> > <경로>`(Bash, 바이트 그대로)로 되돌린다. `runtimeClosure.json`, `PART1_STEP02_TOOLCHAIN_LOCK.json`, `part1ImmutableMediaIndex.json` 의 변경은 봉인이니 둔다.
8. 배포본(체인이 만든 preview URL)에서 `driver_r188.mjs` 375 자연 완주 1회(`name`=`r192_m375_prev`)와 3번의 전수 확인 프로브 재실행으로 12px 미만 0 을 확인한다. 배포본에는 DEV 훅(`window.__part1Store`)이 없으니 훅이 필요한 프로브는 대신 완주 `clipped`·`smallFont` 로 확인한다.

## 하지 않는 것
추적 파일은 CSS(`apps/part1/src/styles/*.css`)와 체인이 갱신하는 봉인 파일 외에는 고치지 않는다(3번의 `public/service-info.html` 은 CSS 로 해결이 안 될 때만, 사유를 보고서에 적는다). 장 JSON·대사·그림·음성·점수표·기한 값은 건드리지 않는다. 커밋·푸시·삭제·production 배포 금지. 측정 프로세스나 다른 프로젝트의 프로세스를 이름으로 죽이지 않는다.

## 산출물
최종 메시지(한국어, 350단어 이내) 와 **같은 내용을 증거 폴더 `REPORT.md` 에도 쓴다**(마지막 메시지가 사라질 수 있다): ① 바꾼 파일과 규칙(전/후 수치: 12px 미만 글자 수(화면별), 지도 캔버스 최대·페이지 최대, 1280 잠김 문장 가로 잘림 건수), ② 타입 검사·자연 완주 결과(smallFont, clipped), ③ 엔딩 5/5·체인 결과(preview URL, readback, content-guard), ④ 배포본 완주 확인, ⑤ 이상한 점·실패(출력 그대로), ⑥ 되돌린 파일 목록, ⑦ 3번 전수 확인에서 새로 찾은 곳 목록.

## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 측정·체인이 두 번 실패했을 때, 한도에 닿았을 때(어디까지 했는지 적는다), 메모리 부족(`ArrayMemoryError`, 커밋 메모리 60GB 이상)이면 5분 쉬고 한 번만 다시 하고 그래도 안 되면 멈추고 보고한다.
