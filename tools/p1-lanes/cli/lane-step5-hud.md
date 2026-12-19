# 레인 지시: 플랜 5단계 릴리스 r185 — HUD·내 정보 창 (구현 + 체인 + 검증)

`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제(`rm` 포함; 임시 파일은 `F:/temp` 에 두고 지우지 않는다)·production 배포 금지, `apps/`·`packages/` 새 파일 금지; 이번 실행은 wlflaqk12, Sonnet 5.5). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `99afe0a`(r184). 다른 작업자가 없으니 DEV(5173)·QA(5181) 서버는 네가 쓴다. 릴리스 번호 **r185**. 보고는 한글.
## 읽을 것
`G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-29/lane-plan-460/PLAN_460.md` 2절 (가)표의 HUD·내 정보 창 행(행 51·53·57·61 등)과 3절 5단계, 채점표 `.../2026-09-16/gamer-review-r16/GAMER_SCORECARD_100.r181-absolute-20261028.md` 의 해당 행 원자(HUD 칩 9종→우선순위 6종, 오염 게이지, 최소 글자 9.28px, 내 정보 창 규칙 블록 순서 등), 메모리 `part1-r149-r154-absolute-rescore.md`(HUD 폭 임계는 **측정으로** 잡는다, 오염 별도 카드는 폭 +74px 로 겹침 재발했으니 버렸다, `!important` 먼저 먹는 index.css, 접힘).
## 사용자 결정 (2026-10-29)
플랜 8단계 진행 승인. **행 53 「44:56」은 지금 고정값 56:44 와 같은 뜻으로 읽는 채점 해석을 사용자가 확정**했으니 그 부분은 화면을 바꾸지 말고 채점 근거 메모만 남긴다. 행 98(프롤로그 재생 중 설정·오디오 버튼 숨김 → 보이게)은 사용자가 허용했다: 이전에 「타이틀·게이트에만 두고 재생 중엔 숨긴다」로 정했던 것을 **바꾸는 새 결정**이다. 단 시네마틱 프롤로그 감사(`scripts/audit-part1-cinematic-prologue.mjs`: 소스 문자열로 `!isCinematicPrologue ? (<div className="audio-mixer-shell"` 를 고정)를 깨지 않는 방식으로, 재생 중 이른 셸(`audio-mixer-shell--early`)이 작은 형태로 보이게 하는 방안을 먼저 설계해 측정(375·1280 에서 프롤로그 컷을 가리지 않는지)한 뒤 구현한다. 음성 있는 문장·새 그림·새 녹음 없음.
## 할 일
플랜 5단계 목록을 순서대로 구현한다. 항목마다 **전후 측정값**(375·360·1280)을 적고, 플랜의 기대와 다르면 그렇다고 적는다. HUD 에 요소를 더하거나 폭을 바꾸면 `tools/p1-lanes/measure/probe_hud_overlap.mjs`(P1_HUD_EXTRA_REST=1 4칩)·`probe_hud_stats_tap.mjs` 로 1101·1200·1280·1440 겹침 0 을 확인한다. 타입 검사, DEV 375 자연 완주 1회(`driver.mjs`, outRoot `F:/temp/r185-runs`), 릴리스 체인(브리프 3~7번: QA 서버 5181 → 엔딩 5개 디스패치(수정 시각 확인) → 증거 `.../2026-10-29/lane-ui-r185/dispatch/` → `P1_SKIP_PROMOTE=1 P1_LANE=lane-ui-r185 bash tools/local-tts-orchestrator/v2/b2_finalize.sh USER-20261029-P1-R185-UI` → generated_at 만 바뀐 AUDIT·`PART1_CHAPTER_QUALITY.json` 은 `git show HEAD:<경로> > <경로>` 로 복원, 봉인 파일 변경은 둔다), 배포본 375·1280 자연 완주. 장 JSON 을 바꾸면 안 된다.
## 산출물
최종 메시지(한글 400단어 이내): 변경 파일, 항목별 전후 측정값, 체인 결과(preview URL, readback, content-guard), 배포본 완주, 이상한 점, 돌려놓은 파일.
## 멈춤 조건
산출물을 보고했을 때, 같은 이유로 두 번 실패했을 때(출력 그대로 보고), 한도에 닿았을 때(어디까지 했는지 적는다).
