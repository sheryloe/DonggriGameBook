# Part 1 Mobile/Toss Evidence Closeout Runner Audit

- generated_at: 2026-07-14T07:18:30.186Z
- pass: true
- report_pass: true
- status: mobile_toss_evidence_closeout_runner_ready
- expected_rejected: null
- public_go_allowed: false
- manual_score_autofill_allowed: false

## Checks

| id | status | evidence |
| --- | --- | --- |
| MOBILE-CLOSEOUT-001 | pass | schema=donggrol.part1.mobile_toss_evidence_closeout_runner_status.v1, status=waiting_for_tts_filled_evidence |
| MOBILE-CLOSEOUT-002 | pass | ops:part1:manual-session-challenge  ops:part1:manual-capture-overlay  qa:part1:manual-capture-overlay  ops:part1:mobile-toss-capture-console  qa:part1:mobile-toss-capture-console  ops:part1:evidence-assets  qa:part1:evidence-assets  ops:part1:evidence-asset-proof-bind  qa:part1:evidence-asset-proof-bind  ops:part1:import-mobile-toss-capture  qa:part1:mobile-toss-capture-export  ops:part1:apply-mobile-toss-capture  ops:part1:970-real-evidence-doctor  qa:part1:970-real-evidence-doctor  |
| MOBILE-CLOSEOUT-003 | pass | public=false, app=false, release=false, autofill=false, lift=false, substitute=false |
| MOBILE-CLOSEOUT-004 | pass | status=waiting_for_tts_filled_evidence, tts=false, mobileReady=false, apply=false, writes=false, doctorNext=create_bgm_context_export |
| MOBILE-CLOSEOUT-005 | pass | tts=false, status=waiting_for_tts_filled_evidence |
| MOBILE-CLOSEOUT-006 | pass | present=0, checked=6 |
| MOBILE-CLOSEOUT-007 | pass | asset=5, bind=7, import=9 |

## Errors

- none
