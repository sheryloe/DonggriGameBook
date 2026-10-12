# Part 1 조건 안전성 감사

- 생성 시각: 2026-10-11T19:43:00.088Z
- 통과: true
- 조건 엔트리: 675
- 조건 토큰: 724
- 미등록 조건: 0

## 체크

| ID | 상태 | 요구사항 | 증거 |
|---|---|---|---|
| CONDITION-001 | 통과 (pass) | CH01~CH05 원본과 runtime pack의 조건 토큰은 등록된 flag/stat/item/loot만 사용한다. | entries=675, tokens=724, unknown=0 |
| CONDITION-002 | 통과 (pass) | 조건 평가기는 미등록 unprefixed 조건을 기본 통과시키지 않는다. | flagFallback=true, statFinite=true |
| CONDITION-003 | 통과 (pass) | eventRunner.enterNode는 Connection.requires를 공통 조건 평가와 잠금 로그로 막는다. | eventRunnerRequires=true, describe=true |
| CONDITION-004 | 통과 (pass) | map UI는 Connection.requires로 reachable/locked 상태와 한국어 필요 조건 안내를 표시한다. | mapRequires=true, lockedKorean=true |

## 미등록 조건

- 없음
