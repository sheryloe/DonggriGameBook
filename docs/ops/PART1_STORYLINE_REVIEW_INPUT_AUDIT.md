# Part 1 Storyline Review Input Audit

- 생성 시각: 2026-08-13T00:24:52.124Z
- 통과: true
- 입력: `docs/ops/PART1_STORYLINE_REVIEW_INPUT.md`

| ID | 상태 | 요구사항 | 증거 |
|---|---|---|---|
| STORYLINE-INPUT-001 | pass | 리뷰 입력은 v2 메타데이터와 생성 시각을 포함한다. | schema=donggrol.part1.storyline_review_input.v2, generated_at=2026-08-13T00:24:51.396Z |
| STORYLINE-INPUT-002 | pass | 리뷰 입력의 source_hashes는 현재 CH01~CH05 원본 JSON과 일치한다. | mismatches=none |
| STORYLINE-INPUT-003 | pass | 낡은 pre-polish 반복 문구가 리뷰 입력 본문에 남아 있지 않다. | stale_hits=none |
| STORYLINE-INPUT-004 | pass | CH01~CH05가 모두 리뷰 입력에 포함된다. | chapters=5/5 |
| STORYLINE-INPUT-005 | pass | 선택지 agency 증거가 gain/cost/risk/next 형태로 포함된다. | choiceAgency=true |
| STORYLINE-INPUT-006 | pass | Public GO는 수동 TTS/mobile/audio 증거 전까지 닫혀 있음을 명시한다. | publicGoBoundary=true |
| STORYLINE-INPUT-007 | pass | 스토리 리뷰 입력 안에서 동일 scene 문장이 3회 이상 반복되지 않는다. | repeatedSceneLines=0 |
| STORYLINE-INPUT-008 | pass | 리뷰 입력의 생성 문장에 대표적인 한국어 조사 오류가 남아 있지 않다. | badParticleSamples=none |
