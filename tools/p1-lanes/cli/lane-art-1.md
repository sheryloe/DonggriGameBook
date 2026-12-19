# 레인 지시: 아트 레인 1 (r151~) — 프롤로그 4번째 장면 교체, 흉상 톤 CSS 보정, 노드 그림 재측정, 포스터 글자 점검

먼저 `G:\Donggri_DevDrive\repos\DonggrolGameBook\tools\p1-lanes\cli\P1_LANE_WORKER_BRIEF.md` 를 끝까지 읽고 규칙을 따른다(커밋·푸시·삭제·production 배포 금지, `apps/`·`packages/` 아래 새 `.ts/.tsx/.json` 파일 금지 — STEP-02 가 소스 파일 수 변경을 거절한다, 장 JSON·대사 문장 손대지 않기, 릴리스 체인 순서). 단 **이미지 파일(`public/generated/images/*.webp`)을 같은 경로에 덮어쓰는 것은 이 레인에서 허용**된다(소스 파일 수에 안 잡힌다). 덮어쓰기 전에 원본을 `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-10-21/art-lane-1/` 로 **복사**해 둔다(삭제 아님). 작업 폴더 `G:\Donggri_DevDrive\repos\DonggrolGameBook`, 브랜치 `p1/r129-release`, 최신 커밋 `dc8210e`(릴리스는 r150까지). 시작 전에 이 저장소를 쓰는 다른 작업자가 없는지 확인한다(`Get-CimInstance Win32_Process` 로 `claude_cli_runner` 의 `--cwd` 에 `DonggrolGameBook` 이 든 것, 자기 자신 제외). `tools/p1-lanes/measure/_m.mjs`·`_s.mjs` 는 이전 작업자의 임시 파일이니 건드리지 않는다.

## 사용자 결정 (선택지로 받음, 2026-10-21)
1. 프롤로그 4번째 장면은 **관제실 모니터 불빛** 그림 후보로 교체한다. 후보 파일: `G:\Donggri_DevDrive\storage\codex-control\specs\20260907-donggrolgamebook-p1-quest-redesign-v1\evidence\DonggrolGameBook\2026-10-21\art\prologue_beat4_candidate1.png`(1672×941, codex 생성, 프롬프트 `...prologue_beat4_candidate1.prompt.txt`). 이미 사용자가 보고 승인했다.
2. 지도 노드 그림(CH02 NR-06·NR-07, CH04 MJ-02·MJ-03)은 **먼저 재측정**하고, 같은 원본으로 보이면 그 4장만 새로 생성한다.
3. 흉상(대화창 초상)과 배경의 톤은 **CSS 톤 보정으로 맞추고 이미지 재생성은 하지 않는다.**
4. 포스터·티저 글자는 **먼저 확대해서 오탈자를 점검**한다(생성 없음). 있을 때의 처리는 사용자 결정이라 보고만 한다.

## 읽을 것
- `P1_ROW_95_CRITERIA.md`(`...\evidence\DonggrolGameBook\2026-10-21\`)의 행 3·81·84·85·87·89·48·49 의 「95점이 되려면」.
- 메모리 `C:\Users\wlflq\.claude\projects\G--Donggri-DevDrive-repos-DonggrolGameBook\memory\` 의 `part1-art-overrides-derivative.md`, `part1-art-api-window-dropin.md`, `part1-media-two-public-roots.md`, `part1-voice-cue-promotion-lane.md`(색인↔폐쇄 순환), `part1-count-pins-inventory.md`, `part1-9500-direction-20261021.md`. 핵심: 그림 바인딩은 `part1RuntimeArtOverrides.json` 파생본·미디어 폐쇄·색인(`part1ImmutableMediaIndex.json` 의 sha/bytes)·권리표(`public/media-rights.json`)가 한 lane 이다. 같은 경로·형식·픽셀 크기로 덮어쓰면 파일 수가 그대로고 폐쇄 해시만 바뀐다. `b2_finalize.sh` 의 미디어 단계는 TTS 색인 행만 고치는 코드가 들어 있으니, **이미지 행(sha·bytes)을 고치는 단계가 필요하면 기존 이미지 교체 선례(`p1-art-lane` 의 `dropin-replace.py`, 영수증 `dropin-replace-receipt.json`; 위치는 작업공간에서 찾는다)를 읽고 같은 방식**으로 한다. 새 스크립트를 만들면 `tools/p1-lanes/` 아래에.
- 같은 화면에서 아트가 어떻게 쓰이는지: `apps/part1/src/content/prologueSequence.ts`(4번째 비트 `cost` 의 `artKey` = `/generated/images/teaser_ch01_preclimax.webp`), `apps/part1/src/screens/PrologueScreen.tsx`.

## 해야 할 일 (순서대로, 카나리 먼저)
### A. 프롤로그 4번째 장면 교체 (카나리, 이 한 장으로 바인딩 체인을 먼저 검증)
1. `public/generated/images/teaser_ch01_preclimax.webp` 의 픽셀 크기·형식·용량·이 경로를 쓰는 모든 곳(`grep -rn teaser_ch01_preclimax apps packages public scripts` 와 오버라이드·색인·권리표)을 확인한다. 이 파일이 프롤로그 4번째 비트 외 다른 화면에도 쓰이는지 적는다.
2. 후보를 **같은 픽셀 크기**(현재 값 그대로)·webp 로 변환한다(품질은 현재 용량의 0.8~1.5배 안). 16:9 후보를 다른 비율 칸에 넣어야 하면 `desktopPosition`·`mobilePosition` 의 중심(`54% 50%`/`57% 50%`)을 고려해 자르되, 모니터 불빛이 있는 오른쪽 가운데가 375 폰 폭에서도 보이게 한다. 변환 결과를 **눈으로 확인**(Read 로 이미지를 열어 본다)하고 평균 밝기를 잰다(현재 beat_4 는 거의 검정). 현재 파일은 백업으로 복사.
3. 덮어쓰고 바인딩·색인·권리표를 갱신한다(위 선례대로). 권리표에 이 그림의 출처(codex 생성, 프롬프트 sha256 은 `...prologue_beat4_candidate1.imagegen.json` 의 `prompt_sha256`)를 기존 AI 생성 그림 행과 같은 형식으로 적는다.
4. 375·1280 에서 프롤로그를 실제로 재생해 4번째 비트가 보이는 순간을 캡처(`driver.mjs` 의 `beat_4.png` 방식)하고, 문장·버튼이 읽히는지(그림 위 글자 대비) 확인한다. 안 읽히면 `PrologueScreen` 의 그림 위 어둡게 하는 막(overlay) 값을 조정한다(CSS, 기존 파일 안에서).

### B. 흉상↔배경 톤 CSS 보정 (행 84)
1. 이벤트 화면에서 흉상(`speakerVisualAuthority.json` 의 인물 흉상, `ch01-active-speaker` 근처)과 장면 배경의 평균 색·명도·채도 차이를 인물 3~4명·장 3개에서 잰다(프로브 `tools/p1-lanes/measure/probe_bust_tone.mjs` 로, DEV 서버 `npm run dev:part1`).
2. 흉상에 CSS 필터(채도·명도·대비·미세 색조)를 주어 배경과의 차이를 줄인다. **이미지 파일은 건드리지 않는다.** 얼굴이 알아볼 수 없게 되거나 인물끼리 구분이 흐려지면(동일인성) 되돌린다. 전후 차이 수치와 스크린샷(375·1280)을 보고서에 넣는다. 10명 배경이 모두 같은 창고인 문제는 CSS 로 못 푸니 그렇게 적는다.

### C. 지도 노드 그림 재측정 (행 48·89)
1. 현재 트리(r150 이후)에서 지도 노드 썸네일의 같은 원본 쌍(CH02 NR-06·NR-07, CH04 MJ-02·MJ-03)과 모든 이웃 쌍의 회색조 상관을 잰다(`probe_map_thumbs.mjs` 를 읽고 필요하면 상관 계산 추가, 새 프로브는 `tools/p1-lanes/measure/`). 지난 채점의 값은 0.72·0.80(r144 이전), 목표는 0.5 이하.
2. 모든 쌍이 0.5 이하면 **생성하지 말고** 그 사실을 보고한다. 하나라도 넘으면 그 노드 그림만 codex 로 새로 생성한다: `python C:\Users\wlflq\.claude\skills\image-gen-cli\scripts\gen_image.py --provider codex --prompt-file <프롬프트.txt> --out <png> --timeout-min 8`(한 장 약 80초, 이미 `F:/temp/art_canary/` 에서 성공함). 프롬프트는 기존 노드 그림의 화풍(회화풍, 글자·로고·인물 없음, 장의 팔레트)에 맞추고, 장소 설명은 장 JSON 의 노드 이름·설명에서 읽는다. 생성물은 한 장씩 눈으로 보고 기존 노드 그림 세트와 나란히 비교해 어울리면 같은 방식으로 바인딩, 아니면 폐기하고 보고. 4장 중 일부만 채택해도 된다.

### D. 포스터·티저 글자 점검 (행 87, 생성 없음)
1. 어떤 화면에 포스터·티저가 나오는지 먼저 확인한다(`part1-art-api-window-dropin.md` 의 「포스터 키가 두 갈래」). 화면에 안 나오는 파일은 점검 대상이 아니다.
2. 나오는 것들을 원본 해상도로 열어(Read) 그림 속 글자(제목·부제·로고·간판 글자)의 오탈자·깨짐·한글 자모 오류를 읽는다. 파일 경로, 글자가 있는 위치, 읽은 내용, 문제 여부를 표로. 문제가 있으면 처리 선택지(재생성 / 글자 없는 그림 + 화면 CSS 글자)를 한 줄씩 제안만 한다.

## 릴리스
최대 2개: ① r151 = A + B (+ D 는 보고만), ② r152 = C 에서 새 그림을 채택한 경우만. 릴리스마다 브리프의 체인 순서(타입 검사 → 측정 → 엔딩 5개 → 체인 → AUDIT 되돌리기 → 배포본 완주 + 프롤로그 캡처)를 밟는다. 이미지가 바뀌는 릴리스라 `b2_finalize.sh` 의 미디어 폐쇄·색인 단계가 실제로 갱신하는지 로그(`media.plan.json`/`media.apply.json`)로 확인하고, 색인의 이미지 행 sha 가 파일과 맞는지 직접 검증한다(`sha256sum` 과 `part1ImmutableMediaIndex.json` 대조).

## 멈춤 조건
릴리스 2개를 마쳤을 때, 같은 이유로 체인이 두 번 실패했을 때, 한도에 닿았을 때(그 시점 상태 보고), 사용자 결정이 필요한 갈림길을 만났을 때.

## 최종 보고(한국어, 450단어 이내)
A~D 각각: 한 일, 전후 수치(밝기, 색 차이, 상관, 글자 점검 표), 스크린샷 경로, 바꾼 파일. 릴리스별 체인 결과(엔딩 5/5, content-guard exit, readback, preview URL), 배포본 완주. 이미지 바인딩에서 막힌 곳과 해결법. 남은 것·사용자 결정. 한계.
