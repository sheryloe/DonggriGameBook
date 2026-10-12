# Part 1 CH01 First 10 Audit

- 생성 시각: 2026-10-12T13:46:50.130Z
- 범위: CH01 first 10 minute runtime choice quality
- 통과: true
- 공개 테스트 GO 허용: false
- 집중 이벤트: 10/10
- 선택지 수: 19
- 신호 그룹: reward, risk, intel, cost, extraction

## Checks

| ID | 상태 | 요구사항 | 증거 |
|---|---|---|---|
| CH01-FIRST10-001 | 통과 (pass) | CH01 첫 10분 핵심 이벤트 10개가 runtime pack에 존재해야 한다. | focusedEvents=10/10, missing=none |
| CH01-FIRST10-002 | 통과 (pass) | 초반 선택지 라벨과 preview가 서로 복붙처럼 반복되지 않아야 한다. | choices=19, duplicateLabels=0, duplicatePreviews=0 |
| CH01-FIRST10-003 | 통과 (pass) | 각 선택지는 실제 effects/next/readback에서 보상·비용·위험·정보·결과 신호 중 최소 2개를 보여야 한다. | lowSignalChoices=0, distinctSignalGroups=reward,risk,intel,cost,extraction |
| CH01-FIRST10-004 | 통과 (pass) | 초반 같은-next 합류 선택지는 서로 다른 consequence_text를 가져야 한다. | sameNextWithinEvent=0 |
| CH01-FIRST10-005 | 통과 (pass) | 선택지 라벨은 조각난 조사/미완성 어절로 끝나지 않아야 한다. | truncatedLabels=0 |
| CH01-FIRST10-006 | 통과 (pass) | 초반 선택지에는 replacement 문자, placeholder, undefined/null 같은 깨진 문구가 없어야 한다. | brokenTextChoices=0 |

## 판정

- CH01 첫 10분 선택지의 반복 preview, 조각난 라벨, 낮은 consequence 신호, same-next 합류 문제가 자동 기준에서 감지되지 않았다.
