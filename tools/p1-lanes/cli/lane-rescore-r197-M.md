# 레인 지시: 측정 r197 — 점수 없이 측정값만 (소스·장 데이터 변경 없음)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `rm` 쓰지 않기, 프로세스를 이름으로 죽이지 않기). 이번 실행 계정은 ksc0 이다(브리프의 계정 이름이 달라도 규칙은 같다). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `{a.commit}`(릴리스 {rev}). 이 레인은 **점수를 매기지 않는다**(점수는 다음 채점 레인 2개가 이 측정표로 매긴다). 어떤 추적 파일도 고치지 않는다(`apps/`·`packages/`·`scripts/`·`docs/`·`private/`·`public/` 읽기만). 만들 수 있는 것은 `tools/p1-lanes/measure/` 의 새 프로브(필요할 때)와 `F:/temp/rescore-r197/` 결과물, 증거 폴더 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-11-01/rescore-r197/` 의 `MEASURE_SUMMARY.md` 뿐이다. 시작 전에 이 저장소를 쓰는 다른 작업자·서버가 없는지 확인한다(`Get-CimInstance Win32_Process`, 명령줄에 `DonggrolGameBook` 이 든 node·python·claude, 자기 자신 제외). 브라우저는 한 번에 하나만 띄운다.

## 목적
기준표 G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-21/P1_ROW_95_CRITERIA.md 의 「95점이 되려면」 조건 중 **에이전트가 기계로 잴 수 있는 것**을 이번 빌드에서 모두 재서, 행 번호별 측정표를 만든다. 채점 레인 2개(행 1~50, 51~100)는 브라우저를 띄우지 않고 이 표와 이전 채점표만 읽는다. 그래서 측정이 빠진 조건은 채점에서 「측정 불가」로 깎인다. 빠뜨리지 않는 것이 이 레인의 일이다.

## r197 에서 바뀐 것 (측정 대상 힌트 — 믿지 말고 직접 측정할 것)
- r195(커밋 dfa2048)~r197(커밋 아래 최신, preview 88d4dbcc)까지 한 번에 재채점한다. r194(preview 0cb3d147, 8,794점) 이후 바뀐 것: (r195) 375 HUD 「탐색 N/M」 칩이 폭 0이던 것을 57×30px로 복구(HUD.tsx 1줄+chrome-polish.css, 30행), 제3장 지도 배경 scale(1.12) 제거로 배경 높이 941px 이내(map-polish.css, 90행), 선택 카드 160px 초과 83→41장·최대 254→220px(22행). 53행 2단 비율은 기준표 모호·소유자 승인 충돌로 고치지 않음. (r196) 교전 코치 useFirstVisitsNote 2→1(BattleScreen), 일반 교전 26/26 한 줄 규칙 라벨(적 레지스트리 behavior+weak_points, 5행·31행), 로그에만 있던 규칙 3개를 내 정보 창 규칙 블록에 노출(StatsModal, 47행). (r197) 지도 코치 2→1(ChapterMapScreen:313), 지도 도움말(#map-route-help)에 규칙 ①② 한 줄씩, 핵심 교전 전투 헤더에 규칙 ③ 한 줄. 측정 전용 레인 결과(measure-gap-r195 A/B_REPORT): 행 5·31·34·38·47 은 엄격 판정에서 r194 시점 미충족으로 확인됐고(34 일반 교전 턴 차·38 전용 카드 1장은 미수정), 행 77 은 음성 활성 창 456개에서 BGM 우세 0개(최저 마진 +5.55dB)로 충족, 행 23 은 요약 첫 문장 기준 91.5% 충족이나 정의 의존. 특히 5·30·31·47·22·90·77·23·53·65·42·64·66 행과 지도 문서 최대(한도 2,400), 카드 높이, 12px 미만 글자 0, 전 화면 회귀를 새로 측정할 것. 행 44는 8판 이상(전략 섞기)으로 다시 셀 것. 새 측정은 배포본(코치 횟수는 StrictMode 때문에 DEV로 재면 틀린다)을 우선 쓸 것.

## 대상 빌드
preview `https://88d4dbcc.donggrolgamebook.pages.dev/` (r197, 체인 통과). 로컬 작업 트리는 같은 소스(HEAD)다. production(r136)은 비교용으로만 쓴다. 이전 절대 채점은 **8794점**, 채점표 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-11-01/rescore-r194/MERGED_r194.md`.

## 입력 (읽을 것)
1. **기준표** `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-10-21\P1_ROW_95_CRITERIA.md` — 96행의 「95점이 되려면」(측정 가능한 조건), 측정 방법, 레버, 사용자 결정, 상한. 95점 이상이었던 4행(21·69·91·97)은 이 표에 없으니 r142 채점표의 점수와 메모로 확인만 한다.
4. **음성 기계 지표** `F:/temp/voice_metrics_all.json`(755 cue: 받아쓰기 일치 CER, 줄 안 최장 무음 `gap`, 음량 `rms`, 피크, 음색 밝기 `hot`(3~6.5kHz 대 0.5~1kHz, dB), 유성 비율 `voiced`, f0; 대본 `text`, 들린 말 `heard`). 음성 행 72·73·74~78 의 측정 조건에 쓴다. 다른 앱 소스는 아님.
5. 이번 단계 이전 측정 결과(재사용 가능): `evidence\...\2026-10-21\P1_DEADLINE_SIM_9RUNS.md`, `P1_QUEST_CHASE_3RUNS.md`. 지난 릴리스 증거 폴더 `evidence\...\2026-10-21\lane-ui-r14x\`, `2026-10-27\lane-ui-r153\`.
6. 도구 `tools/p1-lanes/measure/`(`driver.mjs`, `probe_*.mjs`, `quest_chain_solver.mjs`, `probe_bust_tone.mjs` 등). 배포본은 DEV 훅(`window.__part1Store`)이 없으니, 훅이 필요한 프로브는 `npm run dev:part1`(포트 5173, 백그라운드, 끝나면 이 서버만 종료)로 로컬 HEAD 에 돌린다. 둘의 소스가 같다.

## 측정 (한 번에 하나, 필요한 만큼만)
1. 375×812 와 1280×800 각각 배포본 자연 완주 1회(`driver.mjs`, strategy `second`/`first`, 배포 URL 로 cfg 의 `url` 만 교체). `issues`·`clipped`·`small`·문서 높이·`audio.errors` 를 기준표 조건과 대조.
2. 조건별로 필요한 프로브(지도 노드 겹침·밝기·높이, 터치 대상, 영수증, 상태 창, 기한 안내 오탐 `probe_guidance.mjs`, 흉상 톤, 프롤로그 비트 밝기, 결과 화면, 번들 크기·LCP 등). 이미 있는 프로브를 쓰고 없으면 새로 만든다.
3. 결말은 한 번의 완주로는 1곳만 본다. 5곳 확인이 조건인 행은 `qa-part1-five-ending-dispatch` 결과(`output/part1-five-ending-dispatch/*/result.json`, 5/5 pass)와 갤러리 캡처로 판정하되, 화면을 직접 본 곳과 아닌 곳을 구분해 적는다.
4. 기한 의뢰(행 10·29·44·45·46·100)는 앞 단계의 시뮬레이션 결과를 근거로 쓴다(새로 돌리지 않는다).

## 측정 도구 메모 (r159 세션에서 확인한 것)
- `driver.mjs <cfg>` 는 배포 URL 에도 돈다(DEV 훅 불필요). cfg 는 `F:/temp/rescore-r153/cfg_d1280.json`·`cfg_m375.json` 을 복사해 `url`·`name`·`outRoot` 만 바꾼다. 탐색 전략이 랜덤이라 전투에서 400스텝 한도(`step-limit`)에 걸릴 수 있다 — 회귀가 아니니 한 번 더 돌린다.
- driver 의 「말줄임 잘림」 중 2px 는 `.tactical-frame` 모서리 장식이 만든 거짓 양성이었고 r159 에서 정리했다. 남은 것은 진짜 잘림이다. r159 배포본 1280 완주 실측: 잘림 20, 말줄임 0, 작은 대상 0, 오류 0.
- 새 프로브(`tools/p1-lanes/measure/`): `probe_map_save_overlap.mjs`, `probe_hud_overlap.mjs`, `probe_hud_stats_tap.mjs`, `probe_clip_scan.mjs`, `probe_ending_scene_hint.mjs`, `probe_choice_chip.mjs` (DEV 훅이 필요한 것은 `npm run dev:part1` 로컬 HEAD 에서).
- **새 프로브 파일은 쓰기 전에 `git ls-files` 로 이름이 겹치지 않는지 확인한다**(기존 추적 파일을 덮어쓰지 않는다).

## 산출물
1. `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-11-01/rescore-r197/MEASURE_SUMMARY.md` — 행 번호 1~100 순서로, 행마다 아래 열의 표 한 줄 이상: `행 | 조건(기준표 문장 일부) | 측정값 | 임계값 | 판정 힌트(통과/미달/잴 수 없음) | 근거(파일·명령·단계)`. **변경이 없고 이번에 새로 재지 않은 행**은 「이번에 안 잼 — 이전 값 이어받음(어느 채점표 몇 행)」이라고 쓴다. 소리·실기기·낭독기·사람 독해는 「잴 수 없음」으로 적는다(소리를 들은 것처럼 쓰지 않는다).
2. 원시 결과(`summary.json`, 프로브 출력, 캡처)는 `F:/temp/rescore-r197/` 아래에 두고 표에서 경로로 가리킨다.
3. 끝에 「새로 찾은 결함(재현 절차)」, 「한계」, 「측정에 쓴 완주 판 목록(전략·화면 폭·결과)」을 적는다.
4. **최종 메시지(한국어, 250단어 이내)와 같은 내용을 `G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-11-01/rescore-r197/MEASURE_REPORT.md` 에도 쓴다**(마지막 메시지가 사라질 수 있다): 측정한 행 수, 새로 안 잰 행 수, 새 결함, 완주 판 수와 결과.

## 멈춤 조건
측정표를 완성했을 때, 같은 이유로 측정이 두 번 실패했을 때, 한도에 닿았을 때(어느 행까지 했는지 적고 저장), 메모리 부족(`ArrayMemoryError`, 커밋 메모리 60GB 이상)이면 5분 쉬고 한 번만 다시. 브라우저·DEV 서버를 남기지 않는다.
