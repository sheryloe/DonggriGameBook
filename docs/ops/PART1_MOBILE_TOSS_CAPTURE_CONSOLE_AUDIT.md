# Part 1 Mobile/Toss Capture Console Audit

- generated_at: 2026-09-02T03:43:00.410Z
- pass: true
- status: console_ready_for_operator_capture
- console_path: `docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.json`
- html_path: `docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html`
- challenge_phrase: `DGB-P1-B984E97145B90D1B`
- primary_capture_url: http://192.168.219.105:5173/?manualCapture=1
- public_go_allowed: false
- manual_score_autofill_allowed: false
- ready_for_manual_import: false
- physical_toss_proven: false
- scorecard_950_17_status: pending_manual
- scorecard_950_20_status: pending_manual
- capture_urls_with_manual_capture: 3/3
- html_field_count: 23
- html_network_write_surface: false
- html_autofill_surface: false

## Checks

| id | status | evidence |
| --- | --- | --- |
| MOBILE-CONSOLE-001 | pass | template=true, proof=false, ready=false, physical=false, go=false, autofill=false |
| MOBILE-CONSOLE-002 | pass | urls=3/3, primary=http://192.168.219.105:5173/?manualCapture=1, challenge=DGB-P1-B984E97145B90D1B |
| MOBILE-CONSOLE-003 | pass | nonBlank=0, numeric=0, booleanTrue=0 |
| MOBILE-CONSOLE-004 | pass | challenge=true, build=true, copy=true, download=true, network=false, autofill=false |
| MOBILE-CONSOLE-005 | pass | 950-17=pending_manual/false, 950-20=pending_manual/false |
| MOBILE-CONSOLE-006 | pass | closeout=true, directImport=false |
| MOBILE-CONSOLE-007 | pass | contract=true, duplicateRequired=0, similarRequired=0, rules=true, html=true |
| MOBILE-CONSOLE-008 | pass | contract=true, guard=true, rules=true, html=true |

## Errors

- none
