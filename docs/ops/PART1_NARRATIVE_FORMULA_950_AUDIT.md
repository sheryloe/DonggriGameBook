# Part 1 Narrative Formula 950 Audit

- 생성 시각: 2026-07-13T06:25:31.973Z
- 통과: true
- 공개 테스트 GO 허용: false
- 범위: Part 1 Wave C/D narrative formula break and CH05 sensory payoff

## Checks

| ID | 상태 | 요구사항 | 증거 |
|---|---|---|---|
| NARR-950-001 | 통과 | CH04는 runtime boss 슬롯과 ID를 보존하되, 플레이어가 읽는 클라이맥스가 분류 라인/대피/의료 상자/생존자 명단의 선택으로 바뀌어야 한다. | eventType=boss, encounter=enc_ch04_boss_picker, formulaHits=분류 라인,의료 상자,생존자,대피,명단,순서, directBossHits=none |
| NARR-950-002 | 통과 | CH04 boss victory는 기존 진행을 깨지 않으면서 formula-break와 escape-ready flag를 직접 남겨야 한다. | victoryTargets=flag:ch04_boss_down,flag:ch04_formula_break,flag:chapter_04_escape_ready,item:itm_route_clearance_pangyo |
| NARR-950-003 | 통과 | CH04 후속 결정은 단일 보스 보상 대신 의료 상자 우선/생존자 우선의 두 agency choice를 제공해야 한다. | choices=2, agency=true, targets=loot:lt_global_basic_office,flag:ch04_medical_crates_first,reserve_lane,route.strain,trust.npc_han_somyeong,flag:ch04_survivors_first,noise,route.compassion_score,reserve_lane,trust.npc_han_somyeong |
| NARR-950-004 | 통과 | CH04 narrative formula break는 exported runtime pack에도 반영되어야 한다. | runtimeFormulaHits=분류 라인,의료 상자,생존자,대피,명단,순서, runtimeBoss=분류 라인 '피커', sourceBoss=분류 라인 '피커' |
| NARR-950-005 | 통과 | CH05 핵심 장면은 server/data/core 추상어보다 냉각수, 열, 손, 숨, 피, 젖은 랙 같은 물리 감각을 충분히 foreground해야 한다. | sensoryHits=냉각수,열,뜨거,젖,랙,탄,절연재,손,장갑,숨,기침,피,물,문,냄새,바닥,유리,파편,이름표,호흡, sensoryCount=173, abstractCount=56 |
| NARR-950-006 | 통과 | CH05 물리 감각 보강은 runtime pack에도 반영되어야 한다. | runtimeSensoryHits=냉각수,열,뜨거,젖,랙,탄,절연재,손,장갑,숨,기침,피,물,문,냄새,바닥,유리,파편,이름표,호흡, runtimeEvents=8/8 |
| NARR-950-007 | 통과 | 김아라 대사는 설명문보다 짧은 스트레스 반응과 생존자 위치/호흡 중심으로 들려야 한다. | shortStressLines=3, dialogueLines=3 |
| NARR-950-008 | 통과 | 보강된 CH05 핵심 장면에는 이전 자동 생성형 반복 문장이 남지 않아야 한다. | staleGenericLines=none |

## Metrics

- CH04 formula hits: 분류 라인, 의료 상자, 생존자, 대피, 명단, 순서
- CH05 sensory hits: 냉각수, 열, 뜨거, 젖, 랙, 탄, 절연재, 손, 장갑, 숨, 기침, 피, 물, 문, 냄새, 바닥, 유리, 파편, 이름표, 호흡
- CH05 sensory/abstract count: 173/56
- Kim Ara short stress lines: 3

## Boundary

- 이 감사는 narrative/app-game writing 950+ 리스크를 줄이는 자동 증거다.
- 실제 공개 GO와 최종 goal completion은 MANUAL-001/002/003, RELEASE-001, GOAL-001이 닫히기 전까지 false로 유지한다.
