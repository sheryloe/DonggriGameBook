# Part 1 Manual Evidence Intake Status Audit

- generated_at: 2026-08-12T22:15:49.413Z
- pass: true
- self_test_forged_ready: true
- expected_self_test_rejected: true
- public_go_allowed: false
- failed: 3

| id | status | requirement | evidence |
| --- | --- | --- | --- |
| INTAKE-001 | pass | Intake status must use the expected schema and remain a reporting gate. | schema=donggrol.part1.manual_evidence_intake_status.v1, status=doctor_import_ready, pass=true |
| INTAKE-002 | pass | Intake status must keep Public GO and manual score autofill closed. | public_go_allowed=false, manual_score_autofill_allowed=false |
| INTAKE-003 | pass | The only accepted filled evidence target must be the repo-local docs/ops JSON file. | target=docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json, template=docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json |
| INTAKE-004 | pass | Downloads or arbitrary external folders must not be scanned as evidence. | downloads_scanned=false |
| INTAKE-005 | pass | Reported filled evidence existence must match the actual repo-local target. | reported=false, actual=false |
| INTAKE-006 | fail | Missing, unparsable, template-only, source-mismatch, and doctor-ready states must be reported truthfully. | status=doctor_import_ready, import_allowed_now=true, actualExists=false, actualParse=false, templateOnly=undefined |
| INTAKE-007 | fail | Import must unlock only when filled evidence, source fingerprint, and doctor readiness all agree. | reported=true, expected=false, doctor=false/false |
| INTAKE-008 | fail | Doctor fields must align with the current doctor artifact. | status=missing_input/missing_input, ready=true/false, real=true/false |
| INTAKE-009 | pass | Doctor field checklist counts must remain visible. | checklist=15/15 |
| INTAKE-010 | pass | Scorecard pending 48+ items must remain aligned with the current scorecard. | total=954, pending=950-05,950-14,950-17,950-20, current=950-05,950-14,950-17,950-20 |
| INTAKE-011 | pass | Status must expose the correct command spine before import. | commands=10 |
| INTAKE-012 | pass | Markdown must show the fixed target path and the no external scan policy. | hasTarget=true, hasNoScan=true |
| INTAKE-013 | pass | Source artifact snapshots must include the template, doctor, scorecard, workbench, and runbook. | sourceArtifacts=7 |
