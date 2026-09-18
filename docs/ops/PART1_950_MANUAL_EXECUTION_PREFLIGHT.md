# Part 1 950 Manual Execution Preflight

- generated_at: 2026-07-13T19:07:03.253Z
- pass: true
- manual_execution_ready: true
- public_go_allowed: false
- ready_for_public_go: false
- scorecard: 954/1000
- floor_proven: 16/20
- pending_scorecard_items: 950-05, 950-14, 950-17, 950-20
- physical_device_required: true
- manual_evidence_doctor_status: missing_input
- manual_evidence_import_ready: false
- manual_evidence_real_ready: false
- manual_evidence_field_checklist: 15/15 pending
- manual_evidence_substance_guard: false (0 blockers)
- manual_session_challenge_phrase: DGB-P1-1EB50C13CEAE51A2
- manual_session_challenge_audit_pass: true
- mobile_toss_capture_console_status: console_ready_for_operator_capture
- mobile_toss_capture_console_primary_capture_url: http://192.168.219.108:5173/?manualCapture=1
- mobile_toss_capture_console_ready_for_manual_import: false
- mobile_toss_capture_console_physical_toss_proven: false
- mobile_toss_capture_export_status: waiting_for_operator_export
- mobile_toss_capture_export_present: false
- mobile_toss_capture_export_ready_for_filled_evidence: false
- mobile_toss_capture_export_physical_toss_proven: false
- final_closure_real_evidence_pending_tolerated: true
- missing_open_first_artifacts: none
- missing_commands: none

## Checks

| id | status | requirement | evidence |
| --- | --- | --- | --- |
| PREFLIGHT-950-001 | pass | Final closure must pass current automatic ordering while keeping Public GO, completion, and goal closed. | closurePass=false, publicGo=false, completion=false, goal=false, selfPreflightCycle=false, realEvidencePending=true |
| PREFLIGHT-950-002 | pass | Scorecard must be above 950 total with no automatic below-floor item, while the four manual-only gaps remain explicit. | total=954, automaticBelow=0, pending=950-05,950-14,950-17,950-20 |
| PREFLIGHT-950-003 | pass | Closeout board and manual session packet must both be ready to execute but not ready for Public GO. | board=true/true/false, packet=true/true/false/false |
| PREFLIGHT-950-004 | pass | Manual evidence packet, filled template, and session packet audit must be current together. | packetAt=2026-07-13T19:07:01.162Z, templateAt=2026-07-13T19:07:01.162Z, packetAudit=true, templateAudit=true, sessionAudit=true |
| PREFLIGHT-950-004A | pass | Manual session challenge must be current and copied into the filled evidence template before execution. | challenge=DGB-P1-1EB50C13CEAE51A2, audit=true, template=DGB-P1-1EB50C13CEAE51A2 |
| PREFLIGHT-950-004B | pass | In-game manual capture overlay must display the same current challenge phrase while remaining disabled by default. | overlay=DGB-P1-1EB50C13CEAE51A2, challenge=DGB-P1-1EB50C13CEAE51A2, audit=true, enabled=false |
| PREFLIGHT-950-004C | pass | Mobile/Toss capture console must launch the current challenge with manualCapture=1 without claiming physical proof. | console=DGB-P1-1EB50C13CEAE51A2, challenge=DGB-P1-1EB50C13CEAE51A2, audit=true, primary=http://192.168.219.108:5173/?manualCapture=1, ready=false, physical=false |
| PREFLIGHT-950-004D | pass | Mobile/Toss capture export audit must be safe to run before filled evidence import without writing proof or unlocking Public GO. | status=waiting_for_operator_export, present=false, ready=false, packetStatus=waiting_for_operator_export, publicGo=false, autofill=false, physical=false |
| PREFLIGHT-950-004E | pass | Mobile/Toss capture apply guard must be safe before import and may write filled evidence only after TTS filled evidence is ready. | status=waiting_for_operator_export, export=false, ttsReady=false, writes=false, packetStatus=waiting_for_operator_export, publicGo=false, autofill=false, physical=false |
| PREFLIGHT-950-005 | pass | Open-first artifacts required for TTS, mobile, and final evidence entry must exist. | missingRequired=none, missingAll=none |
| PREFLIGHT-950-006 | pass | Exact run order must include TTS comparison refresh/audit, packet refresh, template refresh, manual kit, physical mobile, evidence hash, import, post-manual review, scorecard, final closure, and completion path. | missingFragments=none |
| PREFLIGHT-950-007 | pass | All npm/node/file commands referenced by the manual execution path must resolve. | missingCommands=none |
| PREFLIGHT-950-008 | pass | TTS manual input path and listening console must be technically ready and current without treating readiness as human listening proof. | packetTts=20, audio=20, ttsAudit=true, fingerprintCurrent=true, templateCurrent=true, consoleCurrent=true, packetAt=2026-07-13T19:07:01.029Z, consoleAt=2026-07-13T19:07:01.029Z, templateComparisonAt=2026-07-13T19:07:01.029Z |
| PREFLIGHT-950-009 | pass | Physical mobile or Toss-like WebView proof must remain required; desktop Chrome/CDP cannot substitute for MANUAL-003. | physical=true, min=360, max=430, url=http://192.168.219.108:5173/, guardLength=1690 |
| PREFLIGHT-950-010 | pass | Manual asset hashing must be available while not pretending that an empty manifest proves MANUAL-003. | schema=donggrol.part1.manual_evidence_asset_manifest.v1, publicGo=false, readyForHashEntry=false, screenshots=0, videos=0 |
| PREFLIGHT-950-010A | pass | Manual evidence doctor must be safe and current before import, even when real filled evidence is still missing. | status=missing_input, pass=true, importReady=false, realReady=false, publicGo=false, unsafe=false, missing=4, errors=0 |
| PREFLIGHT-950-011 | pass | Manual status, public gates, and post-manual review must still be pending/closed before real evidence is imported. | decision=pending, publicReady=false, gates=MANUAL-001:pending,MANUAL-002:pending,MANUAL-003:pending, postManual=false |
| PREFLIGHT-950-012 | pass | Post-manual review packet must be structurally available but not executable as proof before real manual gates pass. | reviewSchema=donggrol.part1.post_manual_98_review_packet.v2, reviewReady=false, proofReady=true/true/false |
| PREFLIGHT-950-013 | pass | Operator phases must map exactly to the four scorecard gaps and final proof lanes. | packetPhaseIds=950-05,950-14,950-17,950-20 |
| PREFLIGHT-950-014 | pass | No-fabrication policy must block autofilled scores, CDP substitution, premature review, premature Public GO, and goal closure from total alone. | autofill=false, guardLength=1690 |

## Reading

- The manual session can be executed now, but Public GO remains blocked until real human TTS, physical mobile/Toss-like WebView, post-manual review, and final scorecard proof are imported.
