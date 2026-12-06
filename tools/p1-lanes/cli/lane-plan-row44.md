# 레인 지시: 기한 밸런스(행 44) 재조정 설계 — 읽기 전용, 보고서만
`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 규칙을 따른다. 추적 파일·`private/` 수정, 브라우저·DEV 서버 금지(다른 작업자가 배포본을 측정할 수 있다). 최신 커밋 559b678. 사용자가 **기한 값 조정을 승인**했다(2026-10-28). 먼저 읽을 것: 기준표 `evidence/DonggrolGameBook/2026-10-21/P1_ROW_95_CRITERIA.md` 행 44·45·46·10·29, 채점표 `evidence/.../2026-09-16/gamer-review-r16/GAMER_SCORECARD_100.r178-absolute-20261028.md` 행 44 상세, 이전 시뮬레이션 `evidence/.../2026-10-21/P1_DEADLINE_SIM_9RUNS.md`·`P1_QUEST_CHASE_3RUNS.md`, `tools/p1-lanes/measure/` 의 기한 시뮬레이터(`quest_chain_solver.mjs`, `probe_guidance.mjs` 등), 장 JSON 의 `deadline`/`deadline_hours` 필드와 `apps/part1/src/utils/deadline*`·`questState`.
## 해야 할 일
1. 행 44 의 95점 조건(예: 5개 장 기한 실패 합계 1건 이하, 필수 목표 회수율 80% 이상)을 원문 그대로 적고, 이전 시뮬레이션(9회)의 장별 기한 실패·회수율 실측을 표로 다시 낸다.
2. 조건을 채우려면 **어느 장의 어느 기한을 몇 시간 늘리거나 줄여야 하는지** 후보 2~3개를 낸다(변경 필드 경로, 현재값→새값). 각 후보를 같은 시뮬레이터로 재현 가능한 방법으로 검증하는 절차를 만든다(DEV 없이 돌릴 수 있는 것은 돌려 보고, 못 돌리면 이유를 적는다). 기한을 늘리면 긴장이 줄고 줄이면 실패가 늘어난다는 균형을 숫자로 적는다.
3. 건드릴 고정 지점(장 JSON → export → closure → 의미 권위 재봉인, `deadline` 고정 계약, 시뮬레이션이 쓰는 핀)과 소요 시간, 위험(밸런스가 깨지는 곳)을 적는다.
## 산출물
`G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-28/lane-row44/ROW44_PLAN.md` 와 최종 메시지(한글, 300단어 이내: 현재 실측, 추천 후보 1개, 위험).
