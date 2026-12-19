# Part 1 보수 점수 한국어 감사

- 생성 시각: 2026-08-12T22:15:07.805Z
- 통과: false
- 보수 종합 점수: 93.4
- 최소 카테고리: 80
- 최소 리뷰 관점: 80
- 자동 98+ 증거 점수: 94.1
- Public GO 증거 점수: 94
- 요약: Part 1 보수 점수 산출물에 점수, 한국어 문구, 또는 GO 경계 문제가 있다.

## Checks

| ID | 상태 | 설명 |
|---|---|---|
| CONSERVATIVE-KO-001 | 실패 | score command exits successfully |
| CONSERVATIVE-KO-002 | 실패 | overall conservative score stays at 98+ |
| CONSERVATIVE-KO-003 | 실패 | minimum category stays at 98+ |
| CONSERVATIVE-KO-004 | 실패 | minimum reviewer stays at 98+ |
| CONSERVATIVE-KO-005 | 통과 | JSON category labels are Korean-first and exact |
| CONSERVATIVE-KO-006 | 통과 | JSON reviewer roles are Korean-first and exact |
| CONSERVATIVE-KO-007 | 통과 | JSON note preserves manual GO boundary |
| CONSERVATIVE-KO-008 | 통과 | markdown heading and labels are Korean-first |
| CONSERVATIVE-KO-009 | 통과 | artifacts contain no replacement characters |
| CONSERVATIVE-KO-010 | 통과 | artifacts contain no CJK compatibility mojibake |
| CONSERVATIVE-KO-011 | 통과 | public GO score remains separated from automatic 98+ score |
