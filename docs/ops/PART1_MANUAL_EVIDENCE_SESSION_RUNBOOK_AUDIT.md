# Part 1 950+ 수동 증거 세션 Runbook Audit

- generated_at: 2026-08-12T22:17:21.013Z
- pass: true
- public_go_allowed: false
- pending_blocker_count: 5

| ID | status | requirement | evidence |
| --- | --- | --- | --- |
| MANUAL-SESSION-001 | pass | runbook schema and public-go lock are explicit. | schema=donggrol.part1.manual_evidence_session_runbook.v1, public_go_allowed=false |
| MANUAL-SESSION-002 | pass | all source artifacts are listed and present on disk. | listed=12/12, exists=true |
| MANUAL-SESSION-003 | pass | TTS comparison and workbench both expose 20 runtime and 20 Chatterbox lines. | comparison=20, runtime=20, chatterbox=20, workbench=20 |
| MANUAL-SESSION-004 | pass | runtime audio fingerprint is stable across comparison and workbench artifacts. | comparison=f50b39a7dbdf132df11e3c5e2ddd892a1def802d3a161c353e013ecb12c0d86a, workbench=f50b39a7dbdf132df11e3c5e2ddd892a1def802d3a161c353e013ecb12c0d86a, runbook=f50b39a7dbdf132df11e3c5e2ddd892a1def802d3a161c353e013ecb12c0d86a |
| MANUAL-SESSION-005 | pass | thresholds match public GO manual evidence policy. | {"tts_selected_average_min":90,"tts_critical_defect_max":0,"mobile_viewport_min":360,"mobile_viewport_max":430,"mobile_first_three_minute_min":90,"audio_unlock_required":true} |
| MANUAL-SESSION-006 | pass | session steps must be exactly 10 and cover scorecard, TTS, regen/waiver, physical mobile, audio unlock, asset hash, doctor, import, post-manual Gemini, and final closure. | steps=10 |
| MANUAL-SESSION-007 | pass | follow-up commands retain the manual evidence to post-manual Gemini to final completion-path order. | commands=38 |
| MANUAL-SESSION-008 | pass | goal blocker audit still reports five pending external/manual blockers before real evidence. | runbook=5, goalBlockers=5 |
| MANUAL-SESSION-009 | pass | manual proof readiness includes the manual-session refresh and audit commands in the real-evidence follow-up spine. | manualSessionCommands=true |
| MANUAL-SESSION-010 | pass | runbook must preserve the 950 scorecard state without claiming all 20 items are proven. | total=954, floor=16/20, pending=950-05,950-14,950-17,950-20 |
| MANUAL-SESSION-011 | pass | runbook must carry the manual evidence doctor 12-field checklist and keep import/Public GO closed while it is pending. | doctor=missing_input, importReady=false, checklist=15/15 |
| MANUAL-SESSION-012 | pass | markdown is Korean-first and does not claim Public GO. | bytes=11436 |

수동 증거 세션 runbook은 실제 인간 청취와 모바일 증거를 대체하지 않고, 10단계 실행 순서와 12개 필드 체크리스트를 고정한다.
