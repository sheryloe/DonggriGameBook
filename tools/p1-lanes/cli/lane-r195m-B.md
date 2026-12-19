# 레인 지시: r195 측정 전용 B — 행 47·23·15(원자2)·77 (wnfnqma-kakao)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `rm` 쓰지 않기, 프로세스를 이름으로 죽이지 않기). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`. **이 레인은 측정 전용이다.** 앱 소스·CSS·장 JSON·그림·음성·점수표 등 추적 파일을 고치지 않는다. 새로 만드는 것은 `tools/p1-lanes/measure/` 아래 **새 이름** 프로브 파일(`probe_*_r195m.mjs`)과 증거 폴더 파일뿐이다. 같은 저장소에서 다른 작업자(ksc0, r195 UI 레인)가 CSS 를 고치며 QA 서버 포트 5181 을 쓰고 있다. **포트 5181·5173 을 쓰지 말고** 본인 서버는 지정된 포트로만 띄우고(`npx vite --config apps/part1/vite.config.ts --port <포트> --strictPort --host 127.0.0.1`), 끝나면 PID 로 종료한다. 브라우저는 한 번에 하나만. 이 레인은 CSS 와 무관한 논리·데이터 측정만 한다.

배경: r194 재채점(8,794점)에서 아래 조건들이 「이번에 안 잼」으로 미충족 처리됐다. 실제로 재서 충족/미충족을 가려내 근거를 남기는 것이 목적이다. 읽을 것: `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-11-01\rescore-r194\MERGED_r194.md` 와 `MEASURE_REPORT.md`, 조건 문구는 `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-10-21\P1_ROW_95_CRITERIA.md`. 조건을 쉽게 통과시키려고 기준을 바꾸거나 완화하지 않는다. 기준표 문구 그대로 잰다. 통과 못 하면 못 한다고 숫자로 쓴다.

본인 서버 포트는 **5192** 이다.

1. **행 47(탈출 보류/재클릭)**: 「로그 문장에만 있고 HUD·도움말·버튼 라벨에는 없는 규칙 0」. 기준표 47행 문구를 읽고, 로그 문자열 생성부와 화면 노출 문구를 대조하는 정적+DOM 프로브를 만든다(전수 대조표 출력).
2. **행 23(결과문의 선택 반영)**: 「결과 첫 문장이 선택한 라벨을 지명하는 비율 ≥ 90%」. `scripts/audit-part1-outcome-presentation.mjs` 가 있는지 읽어 쓸 수 있으면 읽기 전용으로 실행(파일을 쓰는 모드는 쓰지 말고, 쓰면 출력을 임시 폴더로), 아니면 새 프로브로 이벤트 결과 첫 문장과 선택 라벨 지명률을 센다.
3. **행 15 두 번째 원자(`character_distinction` 27/30)**: 기준표 15행의 해당 계약 문구와, 계약을 계산하는 기존 감사 스크립트(`scripts/audit-part1-*` 계열을 찾아 읽는다)를 확인하고 읽기 전용으로 재측정한다. 화자 블라인드 85%(첫 원자)는 건드리지 않는다.
4. **행 77(믹서)**: `tools/p1-lanes/measure/probe_bgm_voice_render_r194.mjs` 를 읽고, 「BGM 포함 오프라인 렌더에서 음성이 BGM 보다 큰지」의 최저 창이 **말 사이 무음 구간인지** 가리는 복사본 프로브(`probe_bgm_voice_render_r195m.mjs`, 원본 수정 금지)를 만든다: 500ms 창마다 음성 RMS 를 같이 기록해 음성 활성 창(음성 RMS 가 −40dBFS 초과)에서만 판정한 값과 전체 창 값을 둘 다 보고. 음원 파일은 읽기만 한다.

산출: 증거 폴더 `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-11-01\measure-gap-r195\B_REPORT.md`(한국어, 행별로 기준 문구·측정 방법·원시 수치·충족/미충족 판정·한계) 와 원시 JSON. 최종 메시지 250단어 이내. 같은 내용을 REPORT 에도 쓴다.
