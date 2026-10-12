# Part 1 Boss Aftermath / Locked Route Teaching Audit

- 생성 시각: 2026-10-12T06:48:23.244Z
- 통과: true
- 공개 테스트 GO 허용: false
- 주요 보스 이벤트: 5
- 보스 선택지: 10
- aftermath 대상: 10
- 조건부 선택지: 100
- requires connection: 11
- mobile locked hint: 4

## Checks

| ID | 상태 | 요구사항 | 증거 |
|---|---|---|---|
| BOSS-LOCK-001 | 통과 (pass) | CH01~CH05 각 챕터는 최소 1개 이상의 주요 boss/combat resolution 이벤트를 가져야 한다. | missing=none, counts=CH01:1,CH02:1,CH03:1,CH04:1,CH05:1 |
| BOSS-LOCK-002 | 통과 (pass) | 주요 boss 선택지는 부상/감염/소음/route/flag/item/loot 중 하나 이상의 실제 결과를 남겨야 한다. | weak=none, withConsequences=CH01:2/2,CH02:2/2,CH03:2/2,CH04:2/2,CH05:2/2 |
| BOSS-LOCK-003 | 통과 (pass) | 주요 boss 선택지는 즉시 끝나지 않고 읽을 수 있는 aftermath/result/pressure 이벤트로 이어져야 한다. | weak=none, aftermath=CH01:2/2,CH02:2/2,CH03:2/2,CH04:2/2,CH05:2/2 |
| BOSS-LOCK-004 | 통과 (pass) | Boss aftermath carry/summary는 챕터별로 반복 문장을 재사용하지 않아야 한다. | repeatedGroups=0, lines=10 |
| BOSS-LOCK-005 | 통과 (pass) | Boss/lock 관련 런타임 텍스트에 알려진 P0 템플릿 오류가 남아 있지 않아야 한다. | brokenTexts=0 |
| BOSS-LOCK-006 | 통과 (pass) | 조건부 선택지는 모두 condition_label과 condition_hint를 제공해야 한다. | conditionalChoices=100, missingHints=0 |
| BOSS-LOCK-007 | 통과 (pass) | 조건부 선택지는 현재 상태 확인 문구와 다양한 조건 유형(item/flag/state)을 함께 가르쳐야 한다. | missingCurrentLabels=0, conditionTypes=flag,item,other,state |
| BOSS-LOCK-008 | 통과 (pass) | Connection.requires는 런타임 안전 감사, map UI, eventRunner, 모바일 locked hint에서 동시에 검증되어야 한다. | requiresConnections=11, conditionSafety=true, unknownConditions=0, eventRunnerRequires=true, mapRequires=true, lockedHintCount=4 |

## Chapters

| Chapter | Boss | Choices | Consequence Choices | Aftermath | Conditional Choices | Requires Connections |
|---|---:|---:|---:|---:|---:|---:|
| CH01 | 1 | 2 | 2 | 2/2 | 31 | 2 |
| CH02 | 1 | 2 | 2 | 2/2 | 20 | 2 |
| CH03 | 1 | 2 | 2 | 2/2 | 19 | 3 |
| CH04 | 1 | 2 | 2 | 2/2 | 15 | 3 |
| CH05 | 1 | 2 | 2 | 2/2 | 15 | 1 |
