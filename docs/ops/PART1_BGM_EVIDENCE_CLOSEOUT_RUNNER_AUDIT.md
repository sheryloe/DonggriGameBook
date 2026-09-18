# Part 1 BGM Evidence Closeout Runner Audit

- generated_at: 2026-07-14T07:18:18.401Z
- pass: true
- report_pass: true
- status: bgm_evidence_closeout_runner_ready
- expected_rejected: null
- public_go_allowed: false
- manual_score_autofill_allowed: false

## Checks

| id | status | evidence |
| --- | --- | --- |
| BGM-CLOSEOUT-001 | pass | schema=donggrol.part1.bgm_evidence_closeout_runner_status.v1, status=waiting_for_operator_download |
| BGM-CLOSEOUT-002 | pass | ops:part1:bgm-evidence-session  qa:part1:bgm-evidence-session  qa:part1:bgm-technical-preflight  ops:part1:import-bgm-context  qa:part1:bgm-listening-console  ops:part1:970-real-evidence-doctor  qa:part1:970-real-evidence-doctor  ops:part1:bgm-evidence-session  qa:part1:bgm-evidence-session  |
| BGM-CLOSEOUT-003 | pass | public=false, app=false, release=false, autofill=false, lift=false, substitute=false |
| BGM-CLOSEOUT-004 | pass | status=waiting_for_operator_download, exportReady=false, doctorNext=create_bgm_context_export |
| BGM-CLOSEOUT-005 | pass | target=false, status=waiting_for_operator_download |
| BGM-CLOSEOUT-006 | pass | present=0, checked=6 |
| BGM-CLOSEOUT-007 | pass | drafts=0, target=false, status=waiting_for_operator_download, exportReady=false, doctorNext=create_bgm_context_export |

## Errors

- none
