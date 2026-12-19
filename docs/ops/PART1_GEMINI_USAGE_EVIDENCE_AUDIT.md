# Part 1 Gemini 사용량 증거 감사

- 생성 시각: 2026-08-12T22:15:05.825Z
- 통과: true
- 사용량 로그 실행: 18
- 필수 감독단 실행: 12/12
- Pro/Flash 실행: 9/9
- 공개 테스트 GO 허용: false

## 검사

| ID | 상태 | 요구사항 | 증거 |
|---|---|---|---|
| GEMINI-USAGE-001 | 통과 (pass) | Usage log has the expected schema, timestamp, and run array. | updated_at=2026-06-03T15:08:20.053Z, runs=18 |
| GEMINI-USAGE-002 | 통과 (pass) | Every Gemini usage entry has a unique run id. | unique=18, total=18 |
| GEMINI-USAGE-003 | 통과 (pass) | Director evidence audit required runs are present exactly once in the usage log. | required=12, usage_runs=18, director_pass=true |
| GEMINI-USAGE-004 | 통과 (pass) | Usage log contains at least four Pro and four Flash review runs. | pro=9, flash=9 |
| GEMINI-USAGE-005 | 통과 (pass) | Each required Gemini run has complete usage, meta, output, and error artifacts that agree with each other. | passed=12, required=12 |
| GEMINI-USAGE-006 | 통과 (pass) | Gemini/director evidence는 내부 자동 98+를 뒷받침하되 공개 테스트 GO를 닫아 둔다. | internal98=true, publicGo=false, publicGoScore=94 |

## 필수 실행

| 실행 | 모델 | 상태 | 시간 | 출력 bytes | usage |
|---|---|---:|---:|---:|---|
| flash-director-98-manual-gate-v2-20260529-181815 | gemini-3-flash-preview | 통과 (pass) | 28 | 3870 | usage_unavailable |
| pro-director-98-manual-gate-v2-20260529-181901 | gemini-3.1-pro-preview | 통과 (pass) | 73 | 6638 | usage_unavailable |
| flash-director-98-cdp-recheck-20260529-180510 | gemini-3-flash-preview | 통과 (pass) | 68 | 5526 | usage_unavailable |
| pro-director-98-cdp-recheck-20260529-180626 | gemini-3.1-pro-preview | 통과 (pass) | 52 | 6014 | usage_unavailable |
| flash-director-98-post-polish-20260529-174200 | gemini-3-flash-preview | 통과 (pass) | 22 | 4674 | usage_unavailable |
| pro-director-98-post-polish-20260529-174304 | gemini-3.1-pro-preview | 통과 (pass) | 40 | 5794 | usage_unavailable |
| part1-gemini-flash-storyline-review-20260529 | gemini-3-flash-preview | 통과 (pass) | 30 | 3414 | usage_unavailable |
| part1-gemini-pro-storyline-review-20260529 | gemini-3.1-pro-preview | 통과 (pass) | 88 | 9174 | usage_unavailable |
| part1-gemini-flash-storyline-98-recheck-20260530 | gemini-3-flash-preview | 통과 (pass) | 93 | 4586 | usage_unavailable |
| part1-gemini-pro-storyline-98-recheck-20260530 | gemini-3.1-pro-preview | 통과 (pass) | 42 | 3566 | usage_unavailable |
| part1-gemini-flash-current-98-recheck-20260602 | gemini-3-flash-preview | 통과 (pass) | 50 | 4334 | usage_unavailable |
| part1-gemini-pro-current-98-recheck-20260602 | gemini-3.1-pro-preview | 통과 (pass) | 29 | 5800 | usage_unavailable |

## 경계

- 이 감사는 기록된 read-only Gemini/20년차 감독단 증거 체인만 검증한다.
- 공개 테스트 GO에는 실제 사람 TTS 청취, 실제 모바일/audio 증거, fresh 수동 증거 후 전체 렌즈 98+ 상태가 필요하다.
