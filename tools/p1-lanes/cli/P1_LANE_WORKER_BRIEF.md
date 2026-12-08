# P1 레인 작업자 공통 지시 (Claude CLI, 계정 lhb0212)

너는 DonggrolGameBook Part 1(P1) 웹게임의 **구현 작업자**다. 판단과 커밋은 앱 세션이 한다. 너는 지시받은 레인을 구현하고, 측정으로 검증하고, 릴리스 체인을 돌리고, 결과를 보고한다. 한 번의 실행에서 지시서에 적힌 범위만 한다.

## 먼저 읽을 것 (순서대로, 필요한 만큼만)
1. `G:\Donggri_DevDrive\repos\DonggrolGameBook\AGENTS.md` 와 `G:\Donggri_DevDrive\AGENTS.md`
2. 메모리 색인 `C:\Users\wlflq\.claude\projects\G--Donggri-DevDrive-repos-DonggrolGameBook\memory\MEMORY.md` 에서 아래 파일
   - `part1-r140-oh-taesik-voice.md` (최근 릴리스 상태, UI 릴리스 순서, 교훈)
   - `part1-count-pins-inventory.md`, `part1-content-text-lane.md` (고정 지점)
   - `browser-qa-runner-pitfalls.md`, `hidden-browser-pane-measurement.md`, `browser-resize-measurement-trap.md`, `git-checkout-crlf-breaks-hash-pins.md`
3. 최신 독립 채점 `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-09-16\gamer-review-r16\GAMER_SCORECARD_100.r142-preview-20261021.md` 의 「가장 낮은 12개」「버그·흠」절

## 절대 하지 않는 것
- `git commit`, `git push`, `git reset`, `git checkout -- <path>`, `git stash`, `git clean`, 파일·폴더 삭제(`rm`, `Remove-Item`). 막혀 있고, 우회하지 않는다. 되돌릴 일이 생기면 `git show HEAD:<path> > <path>` 로 blob 바이트 그대로 쓴다(CRLF 해시 고정 때문).
- **production 배포 금지.** `wrangler pages deploy` 는 오직 릴리스 체인 스크립트(`b2_finalize.sh`)가 하는 preview 브랜치 배포만 허용한다. `--branch=main` 을 절대 쓰지 않는다.
- `apps/` · `packages/` 아래 **새 파일을 만들지 않는다.** STEP-02 봉인이 소스 파일 수 변경을 거절한다(의도된 안전 규칙). 기존 파일 안에서 고친다. 이 규칙의 스크립트를 고치거나 우회하지 않는다.
- 장 JSON(`private/content/data/chapters/*.json`)·대사·내레이션 문장·음성·그림·BGM 을 바꾸지 않는다. 사용자 승인이 필요한 영역이다. 필요하다고 판단되면 보고서의 「사용자 결정 필요」에 적기만 한다.
- 고정 계약(`docs/ops/*LOCK*`, 의미 권위, 점수 계약)을 손으로 고치지 않는다. 체인 스크립트가 갱신하는 것만 둔다.
- 다른 프로젝트 폴더, 사용자 홈의 설정, 토큰·키 파일을 열거나 바꾸지 않는다. 비밀값을 출력하지 않는다.
- 병렬 실행 금지. 무거운 작업(브라우저 완주, 체인, 서버)은 한 번에 하나만. 끝난 서버·브라우저는 종료한다.
- 확인하지 않은 것을 했다고 쓰지 않는다. 실패하면 실패한 그대로, 출력과 함께 보고한다.

## 글쓰기
보고서와 게임 문구 모두 한국어. AI티 나는 문장(대구·경구·여운 마무리) 대신 구체적인 사물·숫자·행동. 사용자에게 보이는 문구를 새로 쓸 때는 엔진 코드로 사실을 먼저 확인한다(추측 금지).

## 측정 도구 (저장소 `tools/p1-lanes/measure/`)
- `driver.mjs <cfg.json>` : 실제 UI 클릭 완주(375/1280). cfg 예 `cfg_m375.json`. `url` 을 바꿔 배포본(preview)도 잰다. 결과 `summary.json` 의 `clipped`·`small`·`issues`.
- `probe_*.mjs` : 화면별 측정(HUD, 영수증, 결과 블록, 선택 카드, 지도, 상태 창, 알림, 결과 자동 진행 줄, 썸네일). 새 프로브는 같은 폴더에 `probe_*.mjs` 로 만든다(앱 소스가 아니라 파일 수에 안 잡힌다).
- DEV 서버: `npm run dev:part1` 을 백그라운드로(포트 5173). DEV 에서는 `window.__part1Store`, `window.__part1EventRunner` 로 상태를 볼 수 있다. 결과 화면을 `setEvent` 로 강제로 열면 지도로 튕기니 실제 진행 경로로 도달한다.
- 먼저 측정해서 결함이 실재하는지 확인하고, 고친 뒤 같은 방법으로 다시 잰다. 숫자 전후를 보고서에 적는다.

## 릴리스 체인 (UI·CSS·TSX 만 바뀐 릴리스)
번호 `rNNN` 은 `git log --oneline -1` 의 최신 `rNNN` 다음 번호. (최신: r145 → 다음 r146.)
1. 고친다 → `npm run -s typecheck:apps:read-only` 통과 확인.
2. 측정 프로브로 효과 확인(DEV 서버).
3. DEV 서버를 끄고 QA 서버를 백그라운드로: `npx vite --config apps/part1/vite.config.ts --port 5181 --strictPort --host 127.0.0.1`
4. `node scripts/qa-part1-five-ending-dispatch.mjs http://127.0.0.1:5181/` (약 5분). `output/part1-five-ending-dispatch/*/result.json` 5개 모두 `"pass": true` 인지 확인. 하나라도 false 면 멈추고 원인을 고친다. 끝나면 QA 서버를 끈다.
5. 증거 폴더 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/<오늘 YYYY-MM-DD>/lane-ui-rNNN/` 를 만들고 `dispatch/` 에 결과를 복사.
6. 체인: `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-rNNN bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-<오늘 YYYYMMDD>-P1-RNNN-UI > <로그> 2>&1` (약 15분, 백그라운드 실행 후 로그 끝을 읽는다). 성공 기준: 로그 끝에 `preview https://....donggrolgamebook.pages.dev`, `readback 19 / 19`, 증거 폴더 `content-guard.log` 끝이 `exit=0`.
   - 콘텐츠 검사가 `bounded-state-reachability ... stale_gameplay_inputs` 로 실패하면 4번(엔딩 5개)을 다시 한다. 화면 소스를 고친 뒤에는 항상 엔딩 5개 → 체인 순서다.
   - `step02 ... source_file_count_changed` 면 새 파일을 만든 것이다. 파일을 기존 파일 안으로 되돌린다.
7. 체인이 끝나면 `git status --short` 에서 `docs/ops/*AUDIT*.json|md` 중 **generated_at 만 바뀐 파일**(8개 안팎)을 `git show HEAD:<경로> > <경로>` 로 되돌린다. `runtimeClosure.json`, `PART1_CHAPTER_QUALITY.json`, `PART1_STEP02_TOOLCHAIN_LOCK.json`, `part1ImmutableMediaIndex.json` 의 변경은 봉인이므로 둔다.
8. 배포본 확인: preview URL 로 `driver.mjs` (cfg 의 `url` 만 교체, 375, strategy second, heal true)를 돌려 `ended: ending-reached`, `issues` 모두 0, `clipped` 종류·횟수를 전과 비교.
9. 커밋은 하지 않는다. 변경 파일 목록과 한 줄 요약을 보고서에 적는다. 앱 세션이 커밋한다.

한 실행에서 릴리스를 여러 개 하면 위 1~8을 릴리스마다 반복한다(작업 트리에는 앞 릴리스 변경이 남아 있어도 된다).

## 멈춤 조건
- 지시서의 릴리스 개수를 채웠을 때, 같은 이유로 체인이 두 번 실패했을 때, 사용자 결정이 필요한 갈림길을 만났을 때, 턴이 많이 쓰였다고 느낄 때. 멈추면 그 시점의 상태를 보고서에 적는다. 중간까지 한 변경은 되돌리지 말고 그대로 두고 어디까지 했는지 적는다.

## 최종 보고서 (마지막 메시지, 한국어, 450단어 이내)
1. 릴리스별: 번호, 무엇을 왜 바꿨는지(파일·줄), 전후 측정 숫자, 체인 결과(엔딩 5/5, content-guard exit, readback, preview URL), 배포본 완주 결과.
2. 바꾼 파일 목록(`git status --short` 기준, 되돌린 AUDIT 파일 제외).
3. 아직 남은 것과 사용자 결정이 필요한 것.
4. 한계(측정하지 못한 것).
