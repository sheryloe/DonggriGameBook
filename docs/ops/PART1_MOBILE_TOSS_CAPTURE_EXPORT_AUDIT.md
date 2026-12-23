# Part 1 Mobile/Toss Capture Export Audit

- generated_at: 2026-08-12T22:15:43.429Z
- pass: true
- status: waiting_for_operator_export
- export_path: `docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json`
- export_present: false
- export_ready_for_filled_evidence: false
- public_go_allowed: false
- manual_score_autofill_allowed: false
- physical_toss_proven: false
- scorecard_950_17_status: pending_manual
- scorecard_950_20_status: pending_manual
- elapsed_seconds: (pending)
- phrase_bound_file_count: 0

## Checks

| id | status | evidence |
| --- | --- | --- |
| MOBILE-EXPORT-001 | pass | console=donggrol.part1.mobile_toss_capture_console.v1, challenge=DGB-P1-31983E35192E8AF8, consoleChallenge=DGB-P1-31983E35192E8AF8 |
| MOBILE-EXPORT-002 | pass | waiting_for_operator_export |
| MOBILE-EXPORT-003 | pass | waiting_for_operator_export |
| MOBILE-EXPORT-004 | pass | waiting_for_operator_export |
| MOBILE-EXPORT-005 | pass | waiting_for_operator_export |
| MOBILE-EXPORT-006 | pass | waiting_for_operator_export |
| MOBILE-EXPORT-007 | pass | waiting_for_operator_export |
| MOBILE-EXPORT-008 | pass | 950-17=pending_manual/false, 950-20=pending_manual/false |

## Errors

- none

## Reading

- No Mobile/Toss capture export exists yet. This is a safe waiting state: 950-17 and 950-20 must remain pending until real physical capture evidence is supplied.
