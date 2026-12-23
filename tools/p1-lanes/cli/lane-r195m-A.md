# 레인 지시: r195 측정 전용 A — 행 5·31·38·34 (wlflaqk12)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `rm` 쓰지 않기, 프로세스를 이름으로 죽이지 않기). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`. **이 레인은 측정 전용이다.** 앱 소스·CSS·장 JSON·그림·음성·점수표 등 추적 파일을 고치지 않는다. 새로 만드는 것은 `tools/p1-lanes/measure/` 아래 **새 이름** 프로브 파일(`probe_*_r195m.mjs`)과 증거 폴더 파일뿐이다. 같은 저장소에서 다른 작업자(ksc0, r195 UI 레인)가 CSS 를 고치며 QA 서버 포트 5181 을 쓰고 있다. **포트 5181·5173 을 쓰지 말고** 본인 서버는 지정된 포트로만 띄우고(`npx vite --config apps/part1/vite.config.ts --port <포트> --strictPort --host 127.0.0.1`), 끝나면 PID 로 종료한다. 브라우저는 한 번에 하나만. 이 레인은 CSS 와 무관한 논리·데이터 측정만 한다.

배경: r194 재채점(8,794점)에서 아래 조건들이 「이번에 안 잼」으로 미충족 처리됐다. 실제로 재서 충족/미충족을 가려내 근거를 남기는 것이 목적이다. 읽을 것: `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-11-01\rescore-r194\MERGED_r194.md` 와 `MEASURE_REPORT.md`, 조건 문구는 `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-10-21\P1_ROW_95_CRITERIA.md`. 조건을 쉽게 통과시키려고 기준을 바꾸거나 완화하지 않는다. 기준표 문구 그대로 잰다. 통과 못 하면 못 한다고 숫자로 쓴다.

본인 서버 포트는 **5191** 이다.

1. **행 5(조작 학습)**: 교전 코치·지도 코치가 각각 정확히 1회 나오는지. 기준표 5행 조건 문구를 읽고 `tools/p1-lanes/measure/driver_scan.mjs` 의 `coach.json`/코치 카운터를 재사용하거나 새 프로브로 자연 완주에서 코치 노출 횟수를 센다(최소 3판, 375).
2. **행 31(컨셉)**: 교전 5종·보스 5곳의 한 줄 컨셉이 화면에 있는지. DEV 훅(`window.__part1Store`)으로 순회 마운트해 라벨 텍스트를 JSON 으로 덤프.
3. **행 38(보스 차별성)**: 보스 5곳 각각 전용 카드가 2개 이상인지 덤프.
4. **행 34(전투 길이)**: 기준표 문구의 「최고·최저 성공률 전략의 턴 차 ≥ 2」를 `apps/part1/src` 의 교전 해결 로직(`encounterResolver` 계열)을 Node 에서 반복 실행(교전 종류별 ≥ 500회, 시드 고정)해 재는 프로브. 소스는 읽기만.

산출: 증거 폴더 `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-11-01\measure-gap-r195\A_REPORT.md`(한국어, 행별로 기준 문구·측정 방법·원시 수치·충족/미충족 판정·한계) 와 원시 JSON. 최종 메시지 250단어 이내. 같은 내용을 REPORT 에도 쓴다.
