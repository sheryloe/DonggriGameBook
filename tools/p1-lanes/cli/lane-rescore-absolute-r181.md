# 레인 지시: 독립 재채점 r181 — 95점 기준표를 절대 기준으로 (측정·채점만, 소스·장 데이터 변경 없음)

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지 등). 이번 레인은 **어떤 추적 파일도 고치지 않는다**(`apps/`·`packages/`·`scripts/`·`docs/`·`private/`·`public/` 읽기만). 만들 수 있는 것은 채점표 파일 하나, `tools/p1-lanes/measure/` 의 새 프로브(필요할 때), `F:/temp/` 결과물이다. 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `deac865`(릴리스는 r181까지). 시작 전에 이 저장소를 쓰는 다른 작업자·서버가 없는지 확인한다(`Get-CimInstance Win32_Process` 로 명령줄에 `DonggrolGameBook` 이 든 node·python·claude, 자기 자신 제외). 브라우저는 한 번에 하나만 띄운다. `tools/p1-lanes/measure/_m.mjs`·`_s.mjs` 는 옛 임시 파일이니 건드리지 않는다.

## 목적
점수는 「바뀐 것만 올리는 델타」가 아니라 95점 기준표를 절대 기준으로 매긴다(사용자 결정). 직전 절대 채점은 **r178 = 8,581점**(채점표 `GAMER_SCORECARD_100.r178-absolute-20261028.md`, r177 8,568)이다. 그 뒤 r164~r181 이 들어갔고, 사용자가 **이미지·음성 자산을 승인**했다(아래 「사용자 승인」). 지금 점수와 행별로 어디가 모자라는지를 숫자로 확정하고, r178 대비 오른 행·내려간 행을 적는 것이 이 레인의 일이다.

## r179~r181 에서 바뀐 것 (측정 대상 힌트 — 믿지 말고 직접 측정할 것)
- r179(CSS): 선택 카드 위험 칩의 「주의」 머리표가 375에서 「주 / 의」로 쪼개지던 것(r178 결함 1)을 한 줄 유지로 수정.
- r180: **행 100** 타이틀 화면에 「처음 끝까지 약 1시간 40분, 한 장에 15~25분입니다.」 한 줄(`data-part1-run-length`; 사람 실측이 아니라 읽기시간 추정치), **행 13** 대사 뒤 강조줄 4개(CH03 `EV_CH03_ENTRY_ryu_reply`, CH05 `EV_CH05_EXTRACTION` han_reaction·kim_reaction·kim_close)를 대사 되풀이 없는 장면 묘사로 교체(음성 잠금 밖의 글자 전용 필드).
- r181: **행 44** 기한 값 `survival.ts`: CH03 구조 17→33h, CH04 거래선 15→19h(CH05 중계 14h 는 설계된 손실이라 유지), `MAX_SLACK` 12→20. 이전 시뮬레이션(10-21) 원자료 추정으로 기한 실패 17→약 10건.
- 점검 포인트: **행 44·45·46·10·29(기한 안내·실패)**, 행 100(타이틀 줄이 375·360·1280 에서 버튼을 밀어내지 않는지, 문구 정확성), 행 13(강조줄 겹침 재측정), 행 15(변화 없음 확인), 새 회귀(주의 머리표 줄바꿈 0 확인, 카드 높이). 기한 시뮬레이션은 가능하면 정적 해석기(`audit-part1-deadline-reach.mjs`, `quest_chain_solver.mjs`)로 새 값을 재현해 보고, 자연 완주 3판 이상(전략 first/second 섞기)에서 제3·제4장 기한 실패가 실제로 줄었는지 센다(결말·표본 한계를 적는다). 다른 행은 r178 값을 확인만 하고 바뀐 증거가 없으면 유지한다. 한계에 소리·실기기·사람 독해를 하지 않았음을 적는다.

## 사용자 승인 (이번 채점부터 적용)
`G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-28/USER_ASSET_SIGNOFF.md` 를 읽는다. 사용자(2026-10-27 채팅)가 이미지 asset·음성을 「다 되었다」고 승인했다. 기준표 원자 중 **판정 근거가 오직 사용자의 청취·시청·선택·승인인 이미지·음성 자산 원자**(음성 연기·분위기·목소리 선택, 그림 취향·화풍·포스터·흉상·노드 그림 승인 등)는 **충족(Y)** 으로 세고 근거에 이 파일을 적는다. 기계로 측정되는 원자(받아쓰기 CER, 줄 안 무음, 피크·음량, 밝기, 해상도, 중복 그림, 높이·잘림)는 이 승인이 풀지 않으니 그대로 측정한다. UI·문장·규칙·시스템 행의 U 원자(사람 독해, 낭독기, 블라인드, 실기기 WebKit)도 풀지 않는다. 소리를 에이전트가 들은 것으로 쓰지 않는다. 승인으로 Y 처리한 원자는 채점표에 별도 표(행·원자·근거)로 모아서 사용자가 검토할 수 있게 한다.

## 입력 (읽을 것)
1. **기준표** `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-10-21\P1_ROW_95_CRITERIA.md` — 96행의 「95점이 되려면」(측정 가능한 조건), 측정 방법, 레버, 사용자 결정, 상한. 95점 이상이었던 4행(21·69·91·97)은 이 표에 없으니 r142 채점표의 점수와 메모로 확인만 한다.
2. **r178 절대 채점표(이전 값)** `...\2026-09-16\gamer-review-r16\GAMER_SCORECARD_100.r178-absolute-20261028.md` — 행 이름·번호·이전 점수(8,581)·행별 조건 상세·미충족 조건. 비교용으로만 `GAMER_SCORECARD_100.r142-preview-20261021.md`(r142 델타식 8,490)가 있다.
3. **대상 빌드**: preview `https://45aef4e3.donggrolgamebook.pages.dev/` (r181, 2026-10-28 체인 통과: 엔딩 5/5, content-guard exit 0, readback 19/19). 로컬 작업 트리는 같은 소스(HEAD)다. production(r136, `https://donggrolgamebook.pages.dev/`)은 비교용으로만 쓴다.
4. **음성 기계 지표** `F:/temp/voice_metrics_all.json`(755 cue: 받아쓰기 일치 CER, 줄 안 최장 무음 `gap`, 음량 `rms`, 피크, 음색 밝기 `hot`(3~6.5kHz 대 0.5~1kHz, dB), 유성 비율 `voiced`, f0; 대본 `text`, 들린 말 `heard`). 음성 행 72·73·74~78 의 측정 조건에 쓴다. 다른 앱 소스는 아님.
5. 이번 단계 이전 측정 결과(재사용 가능): `evidence\...\2026-10-21\P1_DEADLINE_SIM_9RUNS.md`, `P1_QUEST_CHASE_3RUNS.md`. 지난 릴리스 증거 폴더 `evidence\...\2026-10-21\lane-ui-r14x\`, `2026-10-27\lane-ui-r153\`.
6. 도구 `tools/p1-lanes/measure/`(`driver.mjs`, `probe_*.mjs`, `quest_chain_solver.mjs`, `probe_bust_tone.mjs` 등). 배포본은 DEV 훅(`window.__part1Store`)이 없으니, 훅이 필요한 프로브는 `npm run dev:part1`(포트 5173, 백그라운드, 끝나면 이 서버만 종료)로 로컬 HEAD 에 돌린다. 둘의 소스가 같다.

## 채점 규칙 (절대 기준)
- 행마다 기준표의 「95점이 되려면」 문장을 **측정 가능한 조건 원자(atom)** 로 쪼갠다(k개). 각 조건을 `충족 / 미충족 / 에이전트 측정 불가` 로 판정하고 **측정값과 임계값, 근거 파일·명령·단계**를 적는다.
- 에이전트가 할 수 없는 것(소리를 듣는 것, 사람 독해, 실기기, 낭독기)은 `측정 불가` 로 두고 **미충족으로 센다.** 소리를 들은 것처럼 쓰지 않는다.
- **행 점수 = 95 − 25 × (미충족+측정불가 수 ÷ k)**, 소수 첫째 자리까지 계산 후 반올림. k=1 인 행은 임계값까지 선형 진척이 측정되면(예: 문서 높이 3,000px→2,400px 기준) 진척 비율로 부분 점수를 주고 그 계산을 적는다.
- 기준표의 「상한」보다 높게 줄 수 없다. 기준이 모호한 행은 해석을 한 줄로 적고 보수적으로 읽는다.
- 이전(r153 절대) 점수와 비교해 **내려가는 행**이 나오면 그대로 적는다(회귀로 보이는 것은 별도 표로 모은다). 이전 채점이 틀렸다고 판단되는 행(측정 방법 문제)은 「이전 채점 정정」 표에 따로 적는다.
- 구간합과 총합을 계산해 검산한다(100행, 95 이상 4행은 이전 점수 유지 후 필요하면 확인해 조정).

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
1. 새 채점표 `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-09-16\gamer-review-r16\GAMER_SCORECARD_100.r181-absolute-20261028.md`: 머리(대상 빌드, 규칙, 측정 도구, 한계), 총점과 구간표(이전 r163 절대 값 8,279과 차), 100행(번호·이름·**점수**·이전·조건 k 중 충족 m·미충족/측정불가 항목·핵심 측정값), 「내려간 행」표, 「95점까지 가장 큰 격차 20행과 그것을 푸는 레버」, 「사용자 청취·결정이 있어야만 오르는 행」, 새로 찾은 결함(재현 절차).
2. 최종 메시지(한국어, 450단어 이내): 총점과 구간별 점수, r178 절대(8,581) 대비 차이, 레버별로 남은 격차 합, 가장 큰 격차 10행, 새 결함, 한계.

## 멈춤 조건
채점표를 완성했을 때, 같은 이유로 측정이 두 번 실패했을 때, 한도에 닿았을 때(그 시점까지로 보고하고 어느 행까지 했는지 적는다), 메모리 부족(`ArrayMemoryError`, 커밋 메모리 60GB 이상)이면 5분 쉬고 한 번만 다시. 컴퓨터에는 다른 프로젝트 작업이 많이 돌고 있으니 브라우저 프로세스를 남기지 않는다.
