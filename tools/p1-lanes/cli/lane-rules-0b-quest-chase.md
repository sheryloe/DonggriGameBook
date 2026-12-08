# 레인 지시: 규칙 레인 0b단계 — 의뢰 추적 시뮬레이션 (측정만, 앱 소스 변경 없음)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 읽고 그 규칙을 따른다. 이번 레인은 **측정만** 한다. `apps/`·`packages/`·`private/`·`docs/ops/` 아래 어떤 파일도 고치지 않는다. 만들 수 있는 것은 `tools/p1-lanes/measure/` 의 프로브 파일과 `F:/temp/` 결과물뿐이다. 체인·배포·커밋은 하지 않는다. 시작 전에 이 저장소를 쓰는 다른 작업자가 없는지 확인한다(`Get-CimInstance Win32_Process` 로 `claude_cli_runner` 의 `--cwd` 가 `DonggrolGameBook` 인 것). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 최신 커밋 `7b740c9`.

## 앞 단계 결과 (이미 있음)
`tools/p1-lanes/measure/probe_deadline_sim.mjs`, `probe_deadline_agg.mjs` 와 결과 `F:/temp/p1-deadline-sim/report.md`(복사본 `evidence/.../2026-10-21/P1_DEADLINE_SIM_9RUNS.md`). 9판(첫 선택·둘째 선택·마지막 선택 전략 ×3)의 기한 결과: CH01 6성공/3만료(만료 3판은 기한 9h 전에 노드에 도착하고도 이벤트를 안 함), CH02 두 의뢰 전부 성공, **CH03 유리정원 구조 0성공/9만료(약 14h 모자람, 3판은 노드 미방문)**, CH04 6/3(여유 0~1h), **CH05 아크-P 중계 4/5(약 10h 이상 모자람)**. 이 전략들은 지도 목표를 따라갈 뿐 **의뢰 사슬을 일부러 밟지 않는다.** 그래서 CH03·CH05 만료가 "시간이 모자라서"인지 "사슬을 안 밟아서"인지 구분되지 않는다. 그걸 구분하는 게 이번 일이다.

## 해야 할 일
1. **의뢰 사슬 파악**: `apps/part1/src/utils/survival.ts` 에서 6개 의뢰(questId, completionEventId, label, hoursAfterChapterEntry)를 읽고, 장 JSON(`private/content/data/chapters/ch0N.json`, 읽기만)에서 각 `completionEventId` 에 이르는 사슬을 찾는다: 이벤트 `node_id`, 선택지 `next_event_id`, 조건(`conditions` 플래그·아이템·수치), 지도 노드 연결의 이동 시간(`connections.cost.time`), 이벤트·선택의 시간 비용. 장 입장에서 완료 이벤트까지 **정적 최단 시간**(교전·휴식 제외, 이동+선택 시간 합)을 의뢰마다 계산해 기한과 비교한다(CH03 17h, CH05 14h, CH04 15h, CH01 24h 포함 6개 전부).
2. **추적 프로브** `tools/p1-lanes/measure/probe_quest_chase.mjs`: `probe_deadline_sim.mjs` 의 완주 방식(실제 UI 클릭 + DEV 훅 `window.__part1Store` 로 상태 읽기)을 재사용하되, 각 장에서 **그 장의 의뢰 사슬을 일부러 밟는** 전략이다. 지도에서 다음 이벤트가 있는 노드로 이동 → 사슬을 진행시키는 선택지(1에서 찾은 경로)를 고른다. 의뢰 완료(또는 만료) 뒤에는 장을 평소처럼 끝낸다. 교전은 `battle: first`, 부상 50% 이상이면 치료.
3. **3판** 돌린다(전체 완주 3회, 한 판 약 8분). 한 번에 브라우저 하나. DEV 서버는 이미 떠 있으면 재사용, 없으면 `npm run dev:part1` 백그라운드(포트 5173), 끝나면 이 서버만 종료.
4. **집계**: 의뢰 6개 각각 — 추적했을 때 성공/만료 횟수, 장 입장부터 완료까지 걸린 시간(h), 기한 대비 여유 또는 모자람, 정적 최단 시간과의 차이(교전·휴식·우회가 먹은 시간), 사슬 중 막힌 곳(조건 미충족, 아이템·플래그 부족)이 있으면 그 지점.
5. **결론**: 의뢰마다 "기한이 모자란가(시간 문제) / 경로를 안내받으면 되는가(안내 문제) / 사슬 자체에 막힘이 있는가(데이터 문제)"를 하나로 판정하고 근거를 적는다. 시간 문제인 의뢰에는 기한을 몇 시간 늘려야 사람이 안정적으로(여유 3h 이상) 달성하는지 숫자로 제안한다. 안내 문제면 어떤 정보를 어디(지도 카드·HUD 기한 칩·브리핑)에 보여야 하는지 한 줄씩.

## 멈춤 조건
3판을 마쳤을 때, 같은 이유로 두 판 연속 실패했을 때, 한도에 닿았을 때(그 시점까지로 보고), 소프트락·콘솔 오류는 판별해서 보고.

## 최종 보고(한국어, 450단어 이내)
1. 의뢰 6개 × (정적 최단 시간, 기한, 추적 성공/만료, 실제 완료 시간 중앙값, 판정).
2. 값 제안(시간 문제인 의뢰만, 숫자)과 안내 제안(안내 문제인 의뢰만).
3. 새 파일 목록, 서버·프로세스 정리 여부.
4. 한계.
