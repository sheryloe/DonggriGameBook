# Part 1 Agency Outcome Audit

- 생성 시각: 2026-10-20T11:25:56.822Z
- 통과: true
- 공개 테스트 GO 허용: false
- split choices: 213
- split source events: 96
- outcome events: 213
- same-next readback: 2/2 resolved

## Checks

| ID | 상태 | 요구사항 | 증거 |
|---|---|---|---|
| AGENCY-OUTCOME-001 | 통과 (pass) | CH01~CH05에는 선택지를 짧은 결과 이벤트로 분리한 split choice가 충분해야 한다. | splitChoices=213, splitSourceEvents=96, minimum=50/25 |
| AGENCY-OUTCOME-002 | 통과 (pass) | 각 챕터는 최소 split choice 수를 가져야 한다. | CH01:63, CH02:48, CH03:41, CH04:27, CH05:34 |
| AGENCY-OUTCOME-003 | 통과 (pass) | split choice가 가리키는 결과 이벤트는 runtime pack에 존재해야 한다. | missingOutcomes=0 |
| AGENCY-OUTCOME-004 | 통과 (pass) | 결과 이벤트는 다시 본 루트로 이어지는 continuation을 가져야 한다. | missingContinuations=0 |
| AGENCY-OUTCOME-005 | 통과 (pass) | AGENCY_OUTCOME 결과 이벤트는 플레이어가 읽을 수 있는 충분한 결과 텍스트를 가져야 한다. | thinOutcomes=0 |
| AGENCY-OUTCOME-006 | 통과 (pass) | 같은 next_event_id로 합류하는 선택지는 모두 서로 다른 정직한 consequence_text로 즉시 결과를 되읽어야 한다. | sameNextGroups=2, resolved=2, unresolved=0 |

## Chapters

| Chapter | choices | outcome events | split choices | split source events | same-next groups | thin outcomes |
|---|---:|---:|---:|---:|---:|---:|
| CH01 | 150 | 63 | 63 | 28 | 0 | 0 |
| CH02 | 127 | 48 | 48 | 23 | 0 | 0 |
| CH03 | 125 | 41 | 41 | 18 | 2 | 0 |
| CH04 | 115 | 27 | 27 | 12 | 0 | 0 |
| CH05 | 126 | 34 | 34 | 15 | 0 | 0 |

## Findings

- none
