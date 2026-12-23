# 레인 지시: 대사 자연스러움·인물 구분(행 13·15) 수정 범위 설계 — 읽기 전용, 보고서만
`tools/p1-lanes/cli/P1_LANE_WORKER_BRIEF.md` 규칙을 따른다. 추적 파일·`private/` 수정, 브라우저·DEV 서버 금지. 최신 커밋 559b678. 사용자가 **「대사 본문 수정 허용」**(2026-10-28)을 줬다. 그러나 사용자가 이미 정한 것: **새 녹음은 하지 않는다**(승인된 음성 755줄은 그대로). 따라서 음성이 있는 줄을 고치면 글과 소리가 어긋난다(행 78 음성-자막 일치 악화). 이 충돌을 풀 수 있는 범위를 찾는 것이 일이다. 읽을 것: 기준표 행 13·15·78, 채점표 행 13·15 상세, 메모리 `no-ai-sounding-sentences.md`·`part1-content-text-lane.md`·`part1-tts-line-lock-renumbering.md`, `docs/ops/PART1_TTS_TEXT_LOCK.json`·`PART1_TTS_DIALOGUE_LINE_LOCK.json`(어느 줄이 음성에 묶였는지), 장 JSON `scene_blocks`(lines, emphasis 등 필드).
## 해야 할 일
1. 행 13(「직전 대사를 되풀이하는 강조줄 0」, 「대사 20줄 사람 독해」)·행 15(「이름 가린 20줄 화자 맞히기 85%」, 「character_distinction 27/30」)의 조건을 원문으로 적고, 채점표가 센 미충족 항목을 재현한다.
2. 조건에 걸리는 줄을 코드로 뽑는다: (a) 직전 대사를 되풀이하는 강조줄(어느 필드, 몇 개, 음성이 있는 줄인지 잠금 파일로 판정), (b) 화자 구분이 약한 줄(말투 표지 없이 중립적인 줄)의 후보.
3. **음성이 없는 줄만으로** 조건을 얼마나 채울 수 있는지 계산한다(강조줄이 음성 없는 필드이면 그 줄 수정/삭제로 0이 되는지). 음성이 있는 줄을 고쳐야만 채워지는 몫은 따로 표시한다(그 몫은 재녹음 없이는 하지 않는다고 적는다).
4. 안 1: 음성 없는 줄만 수정(문구 예시 5개, AI 티 없이). 안 2: 음성 있는 줄까지(재녹음 필요, 비용·위험, 점수 이득). 추천과 근거.
## 산출물
`G:/Donggri_DevDrive/storage/codex-control/specs/20260907-donggrolgamebook-p1-quest-redesign-v1/evidence/DonggrolGameBook/2026-10-28/lane-row13-15/ROW13_15_PLAN.md` 와 최종 메시지(한글, 300단어 이내).
