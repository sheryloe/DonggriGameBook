# 레인 지시: r196 결함 보완 — 조작 코치 정확히 1회, 일반 교전 한 줄 규칙 라벨, 로그에만 있던 규칙 3개 화면 노출 (TSX 문구·표시 + CSS, 구현 + 체인 + 검증)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `rm` 쓰지 않기, 프로세스를 이름으로 죽이지 않기). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 소스는 r195 `dfa2048`(preview 5646aa3c). 이번 릴리스 번호는 **r196**. 시작 전에 이 저장소를 쓰는 다른 작업자·서버가 없는지 확인한다(`Get-CimInstance Win32_Process`, 명령줄에 `DonggrolGameBook` 이 든 node·python·claude, 자기 자신 제외). 브라우저는 한 번에 하나만 띄운다. `git status` 의 `docs/ops/*AUDIT*` 수정은 generated_at 만 바뀐 것이니 건드리지 않는다.

## 배경
r194 재채점 8,794점 이후 측정 전용 레인이 「이번에 안 잼」으로 미충족 처리되던 조건을 실제로 쟀고, 아래 셋이 **진짜 미충족**으로 확인됐다. 읽을 것: `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-11-01\measure-gap-r195\` 의 `A_REPORT.md`(행 5·31), `B_REPORT.md`(행 47), 조건 문구는 `...\2026-10-21\P1_ROW_95_CRITERIA.md` 의 5·31·47행. **기준 문구를 완화하지 말고 그대로 충족시킨다.** 음성이 입혀진 문장·장 JSON 대사는 어떤 경우에도 수정 금지. 새로 쓰는 문구는 음성 없는 UI 표시 문구뿐이며, 세계관·인물·수치를 새로 지어내지 않는다(이미 데이터에 있는 필드/규칙을 짧게 보여 주는 것만).

1. **행 5 조작 학습 — 교전·지도 코치가 정확히 1회** — 배포본 375 자연 완주에서 교전 2/1/2회, 지도 2/2/2회 노출. 원인은 `useFirstVisitsNote(…, 2)` (`BattleScreen.tsx:338`, `ChapterMapScreen.tsx:313`) 로 처음 두 번 방문에 뜨게 한 것. 기준표 5행 문구를 읽고 정확히 1회가 되게 한다(선택 코치는 이미 1/1/1). 이 훅이 다른 곳에서 쓰이는지, 감사 스크립트(`scripts/audit-part1-*`)나 테스트가 「2」를 요구하는지 `grep` 으로 먼저 확인하고, 요구하면 그 근거와 함께 보고한다(그 경우 소유자 승인 사항이면 고치지 말고 보고). **DEV 서버는 StrictMode 로 1회만 떠서 DEV 로 재면 충족으로 잘못 나온다. 반드시 배포본(체인이 만든 preview) 또는 프로덕션 빌드에서 재라.**
2. **행 31 컨셉 — 일반 교전의 한 줄 규칙 라벨** — 보스 5곳은 규칙 라벨이 5/5 화면에 있으나 일반 교전은 적 이름·장소 문장·동일 칩 「감염체 접근」뿐이고 규칙 라벨이 0. 기준표 31행 문구가 요구하는 「교전 5종」이 무엇인지 먼저 읽고, 일반 교전 카드/전투 화면에 그 교전의 규칙이 한 줄로 보이게 한다. 라벨은 교전 데이터의 기존 필드(적 특성·약점·행동 패턴 등)에서 만들어 내고, 데이터에 없으면 지어내지 말고 보고한다. 카드 높이 160px 초과(22행, 현재 41장)와 지도 문서 높이 한도(2,400px)가 나빠지면 안 된다.
3. **행 47 탈출 보류/재클릭 — 로그 문장에만 있던 규칙 3개를 화면에** — ① 이동 목표가 걸리면 처음 들른 경유 노드의 사건이 안 열린다(로그 140 근처), ② 선택 목표가 걸린 채 다른 길을 누르면 자동 보류된다(로그 616 근처), ③ 핵심 교전에서 져도 다시 도전할 수 있다(로그 329 근처). 기준표 47행 문구를 읽고, 각 규칙이 칩·버튼 라벨·도움말 중 어디에 한 줄로 있어야 하는지 정해 넣는다. 로그 문장 자체는 바꾸지 않는다.

고치지 않는 것: 이벤트 본문 시작 y 300px(65행), 기한 밸런스(44행)·교전 길이(34행) 밸런스, 「다리 중간쯤」 본문, 12px 바닥 해제, 53행 열 비율, 음성 대사·내레이션, 그림·음성 파일, 서비스 정보 연락처.

주의: `apps/part1/src/store/gameStore.ts` 등 의미 권위 고정 소스를 고치면 `source_drift` 가 나고 재봉인이 필요할 수 있다. 가능하면 컴포넌트(`BattleScreen.tsx`, `ChapterMapScreen.tsx`, `EventScreen.tsx` 등)와 CSS 만 고치고, 체인이 봉인 오류로 실패하면 고치려 하지 말고 출력 그대로 보고한다.

## 할 일 (순서대로, 한 번에 하나)
1. 위 4가지를 CSS 에서 고친다(원인 규칙을 `grep` 으로 찾아 해당 파일 끝에 r196 주석 블록으로 덧붙이는 방식이 안전하다. 줄바꿈 방식(LF/CRLF)은 기존 파일을 따른다). 각 수정은 QA 서버(`npx vite --config apps/part1/vite.config.ts --port 5181 --strictPort --host 127.0.0.1`, 백그라운드)에서 before/after 를 잰다.
2. `npm run -s typecheck:apps:read-only` 통과.
3. 375×812 자연 완주 1회(`driver_r188.mjs`, cfg 는 `F:/temp/r190_cfg.json` 을 복사해 `name`=`r196_m375_dev`, `url`=`http://127.0.0.1:5181/`, `outRoot`=`F:/temp/r196-runs`). 기대: `ended: ending-reached`, issues 0, `smallN` 0, `summary.json` 의 `smallFont` 0, 영수증·잠김 문장 잘림이 `clipped` 에 없어야 한다. `tools/p1-lanes/measure/probe_small_screens_r192.mjs` 의 12px 미만 전수 확인도 0 을 유지해야 한다(r192 수정이 되살아나지 않았는지). 1280×800 자연 완주 1회(`name`=`r196_d1280_dev`)로 잠김 문장 가로 잘림 0 유지를 확인한다. 이벤트 카드 가로 넘침 0(`probe_card_overflow_r193`), `result-stat-delta` 말줄임 0(`probe_result_delta_r193`)도 유지돼야 한다.
4. `node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/` → `output/part1-five-ending-dispatch/*/result.json` 5개 모두 `"pass": true` 이고 수정 시각이 방금인지 확인 → QA 서버 종료.
5. 증거 폴더 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-11-01/lane-ui-r196/` 를 만들고 `dispatch/` 에 결과 5개를 `<ENDING>.result.json` 으로 복사.
6. 체인: `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r196 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261101-P1-R196-UI > F:/temp/r196_chain.log 2>&1` (약 25분, 백그라운드 실행 후 로그 끝을 읽는다). 성공 기준: 로그 끝에 `preview https://....donggrolgamebook.pages.dev`, `readback 19 / 19`, `DONE evidence=`, 증거 폴더 `content-guard.log` 끝이 `exit=0`. Cloudflare 배포가 비대화형 OAuth 오류로 한 번 실패하면 같은 빌드 폴더로 `npx wrangler pages deploy "<build>" --project-name=donggrolgamebook --branch=preview-260914 --commit-dirty=true` 만 손으로 다시 하고 체인 스크립트의 readback `node -e` 블록을 같은 코드로 실행한다. 다른 이유의 실패는 고치지 말고 출력 그대로 보고한다.
7. 체인 뒤 `git status --short` 에서 `docs/ops/*AUDIT*.json|md` 와 `PART1_CHAPTER_QUALITY.json` 중 **generated_at 만 바뀐 파일**은 `git show HEAD:<경로> > <경로>`(Bash, 바이트 그대로)로 되돌린다. `runtimeClosure.json`, `PART1_STEP02_TOOLCHAIN_LOCK.json`, `part1ImmutableMediaIndex.json` 의 변경은 봉인이니 둔다.
8. 배포본(체인이 만든 preview URL)에서 `driver_r188.mjs` 375 자연 완주 1회(`name`=`r196_m375_prev`)와 `probe_small_screens_r192.mjs` 재실행(가능한 범위)과 완주 `smallFont` 로 12px 미만 0 유지를 확인한다. 1~3번 수정은 배포본 375/1280 완주와 가능한 프로브로 확인한다. 배포본에는 DEV 훅(`window.__part1Store`)이 없으니 훅이 필요한 프로브는 대신 완주 `clipped`·`smallFont` 로 확인한다.

## 하지 않는 것
추적 파일은 CSS(`apps/part1/src/styles/*.css`)와 체인이 갱신하는 봉인 파일 외에는 고치지 않는다(`ChapterMapScreen.tsx` 는 건드리지 않는다). 장 JSON·대사·그림·음성·점수표·기한 값은 건드리지 않는다. 커밋·푸시·삭제·production 배포 금지. 측정 프로세스나 다른 프로젝트의 프로세스를 이름으로 죽이지 않는다.

## 산출물
최종 메시지(한국어, 350단어 이내) 와 **같은 내용을 증거 폴더 `REPORT.md` 에도 쓴다**(마지막 메시지가 사라질 수 있다): ① 바꾼 파일과 규칙(전/후 수치: 12px 미만 글자 수(화면별), 지도 캔버스 최대·페이지 최대, 1280 잠김 문장 가로 잘림 건수), ② 타입 검사·자연 완주 결과(smallFont, clipped), ③ 엔딩 5/5·체인 결과(preview URL, readback, content-guard), ④ 배포본 완주 확인, ⑤ 이상한 점·실패(출력 그대로), ⑥ 되돌린 파일 목록, ⑦ 1~3번 각각의 원인 규칙과 전/후 수치(코치 노출 횟수는 배포본 기준 3판, 일반 교전 규칙 라벨 수, 규칙 3개가 보이는 위치), 카드 160px 초과 장수·지도 문서 최대 회귀 여부

## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 측정·체인이 두 번 실패했을 때, 한도에 닿았을 때(어디까지 했는지 적는다), 메모리 부족(`ArrayMemoryError`, 커밋 메모리 60GB 이상)이면 5분 쉬고 한 번만 다시 하고 그래도 안 되면 멈추고 보고한다.

