# Part 1 Final Evidence Closure Audit

- generated_at: 2026-07-13T17:49:03.129Z
- pass: false
- public_go_allowed: false
- completion_proven: false
- scorecard_conservative_total: 954
- scorecard_all_items_48_plus_proven: false
- scorecard_items_floor_proven: 16/20
- closeout_board_pass: true
- closeout_ready_to_execute_manual_session: true
- tts_comparison_packet_pass: true
- tts_comparison_packet_audit_pass: true
- manual_evidence_packet_pass: true
- manual_session_challenge_pass: true
- manual_session_challenge_phrase: DGB-P1-1EB50C13CEAE51A2
- manual_capture_overlay_pass: true
- manual_capture_overlay_challenge_phrase: DGB-P1-1EB50C13CEAE51A2
- manual_capture_overlay_enabled_by_default: false
- mobile_toss_capture_console_pass: true
- mobile_toss_capture_console_audit_pass: true
- mobile_toss_capture_console_status: console_ready_for_operator_capture
- mobile_toss_capture_console_primary_capture_url: http://192.168.219.108:5173/?manualCapture=1
- mobile_toss_capture_console_ready_for_manual_import: false
- mobile_toss_capture_console_physical_toss_proven: false
- mobile_toss_capture_export_audit_pass: true
- mobile_toss_capture_export_status: waiting_for_operator_export
- mobile_toss_capture_export_present: false
- mobile_toss_capture_export_ready_for_filled_evidence: false
- mobile_toss_capture_export_physical_toss_proven: false
- mobile_toss_capture_apply_audit_pass: true
- mobile_toss_capture_apply_status: waiting_for_operator_export
- mobile_toss_capture_apply_tts_ready: false
- mobile_toss_capture_apply_writes_filled_evidence: false
- manual_filled_template_pass: true
- manual_filled_template_current: true
- manual_evidence_workbench_pass: true
- manual_evidence_workbench_audit_pass: true
- tts_export_template_pass: true
- tts_export_template_audit_pass: true
- tts_export_template_status: template_ready_for_operator_entry
- tts_export_template_ready_for_manual_import: false
- tts_listening_console_pass: true
- tts_listening_console_audit_pass: true
- tts_listening_console_status: console_ready_for_operator_listening
- tts_listening_console_rows: 20
- tts_human_listening_export_pass: true
- tts_human_listening_export_status: waiting_for_operator_export
- tts_human_listening_export_ready_for_apply: false
- manual_evidence_assets_pass: true
- manual_evidence_assets_files: 0
- manual_evidence_assets_audit_pass: true
- manual_evidence_asset_proof_templates_pass: true
- manual_evidence_asset_proof_templates_status: waiting_for_assets
- manual_evidence_asset_proof_templates: 0/0
- manual_evidence_asset_proof_templates_audit_pass: true
- manual_evidence_asset_proof_binder_pass: true
- manual_evidence_asset_proof_binder_status: waiting_for_assets
- manual_evidence_asset_proof_binder_audit_pass: true
- manual_evidence_asset_proof_binder_writes_sidecars: false
- manual_proof_readiness_pass: true
- ready_for_filled_evidence: true
- manual_evidence_doctor_pass: true
- manual_evidence_doctor_status: missing_input
- manual_evidence_import_ready: false
- manual_evidence_real_ready: false
- manual_evidence_doctor_missing: undefined
- manual_evidence_doctor_errors: undefined
- manual_evidence_field_checklist: 15/15 pending
- manual_evidence_substance_guard: false (0 blockers)
- manual_evidence_intake_status_pass: true
- manual_evidence_intake_status_audit_pass: true
- manual_evidence_intake_status: waiting_for_filled_file
- manual_evidence_intake_filled_exists: false
- manual_evidence_intake_import_allowed_now: false
- manual_evidence_intake_board_pass: true
- manual_evidence_intake_board_audit_pass: true
- manual_evidence_intake_board_status: waiting_for_operator_evidence
- manual_evidence_intake_board_ready_for_operator_input: 8
- manual_evidence_intake_board_waiting_for_assets: 2
- manual_evidence_intake_board_writes_filled_evidence: false
- mobile_lifecycle_pass: true
- mobile_lifecycle_checks: 13/13
- mobile_lifecycle_failed: 0
- mobile_lifecycle_audio_pass: 7
- toss_inapp_feasibility_pass: true
- toss_inapp_candidate: true
- toss_physical_proven: false
- toss_scorecard_950_17_status: pending_manual
- manual_session_packet_pass: true
- manual_session_ready_to_execute: true
- manual_execution_preflight_pass: true
- manual_execution_ready: true
- manual_session_runbook_pass: true
- manual_session_runbook_audit_pass: true
- manual_session_runbook_steps: 10
- manual_session_runbook_field_checklist: 15/15 pending
- manual_go_kit_pass: true
- manual_go_kit_current_after_session: true
- manual_go_kit_current_after_preflight: true
- pending_blockers: 5

| step | status | command |
| --- | --- | --- |
| scorecard-950 | pass | `node scripts/audit-part1-950-scorecard.mjs` |
| closeout-board-950 | pass | `node scripts/write-part1-950-closeout-board.mjs` |
| closeout-board-950-audit | pass | `node scripts/audit-part1-950-closeout-board.mjs` |
| tts-comparison-packet | pass | `node scripts/write-part1-tts-comparison-packet.mjs` |
| tts-comparison-packet-audit | pass | `node scripts/audit-part1-tts-comparison-packet.mjs` |
| manual-evidence-packet | pass | `node scripts/write-part1-manual-evidence-packet.mjs` |
| manual-evidence-packet-audit | pass | `node scripts/audit-part1-manual-evidence-packet.mjs` |
| manual-session-challenge | pass | `node scripts/write-part1-manual-session-challenge.mjs` |
| manual-session-challenge-audit | pass | `node scripts/audit-part1-manual-session-challenge.mjs` |
| manual-capture-overlay-data | pass | `node scripts/write-part1-manual-capture-overlay-data.mjs` |
| manual-capture-overlay-audit | pass | `node scripts/audit-part1-manual-capture-overlay.mjs` |
| mobile-toss-capture-console | pass | `node scripts/write-part1-mobile-toss-capture-console.mjs` |
| mobile-toss-capture-console-audit | pass | `node scripts/audit-part1-mobile-toss-capture-console.mjs` |
| mobile-toss-capture-export-audit | pass | `node scripts/audit-part1-mobile-toss-capture-export.mjs` |
| mobile-toss-capture-apply-audit | pass | `node scripts/apply-part1-mobile-toss-capture-export.mjs` |
| manual-filled-template-950 | pass | `node scripts/write-part1-manual-filled-template.mjs` |
| manual-filled-template-950-audit | pass | `node scripts/audit-part1-manual-filled-template.mjs` |
| manual-evidence-workbench | pass | `node scripts/write-part1-manual-evidence-workbench.mjs` |
| manual-evidence-workbench-audit | pass | `node scripts/audit-part1-manual-evidence-workbench.mjs` |
| tts-export-template | pass | `node scripts/write-part1-tts-comparison-export-template.mjs` |
| tts-export-template-audit | pass | `node scripts/audit-part1-tts-comparison-export-template.mjs` |
| tts-listening-console | pass | `node scripts/write-part1-tts-listening-console.mjs` |
| tts-listening-console-audit | pass | `node scripts/audit-part1-tts-listening-console.mjs` |
| tts-human-listening-export | pass | `node scripts/audit-part1-tts-human-listening-export.mjs` |
| manual-evidence-assets | pass | `node scripts/hash-part1-manual-evidence-assets.mjs` |
| manual-evidence-assets-audit | pass | `node scripts/audit-part1-manual-evidence-assets.mjs` |
| manual-evidence-asset-proof-templates | pass | `node scripts/write-part1-manual-evidence-asset-proof-templates.mjs` |
| manual-evidence-asset-proof-templates-audit | pass | `node scripts/audit-part1-manual-evidence-asset-proof-templates.mjs` |
| manual-evidence-asset-proof-binder | pass | `node scripts/bind-part1-manual-evidence-asset-proof.mjs` |
| manual-evidence-asset-proof-binder-audit | pass | `node scripts/audit-part1-manual-evidence-asset-proof-binder.mjs` |
| manual-proof-readiness | pass | `node scripts/audit-part1-manual-proof-readiness.mjs` |
| manual-evidence-doctor | pass | `node scripts/audit-part1-manual-evidence-doctor.mjs` |
| manual-evidence-intake-status | pass | `node scripts/write-part1-manual-evidence-intake-status.mjs` |
| manual-evidence-intake-status-audit | pass | `node scripts/audit-part1-manual-evidence-intake-status.mjs` |
| manual-evidence-intake-board | pass | `node scripts/write-part1-manual-evidence-intake-board.mjs` |
| manual-evidence-intake-board-audit | pass | `node scripts/audit-part1-manual-evidence-intake-board.mjs` |
| mobile-lifecycle | pass | `node scripts/audit-part1-mobile-lifecycle.mjs` |
| toss-inapp-feasibility | pass | `node scripts/audit-part1-toss-inapp-feasibility.mjs` |
| manual-session-packet-950 | pass | `node scripts/write-part1-950-manual-session-packet.mjs` |
| manual-session-packet-950-audit | pass | `node scripts/audit-part1-950-manual-session-packet.mjs` |
| manual-execution-preflight-950 | pass | `node scripts/audit-part1-950-manual-execution-preflight.mjs` |
| manual-session-runbook-950 | pass | `node scripts/write-part1-manual-session-runbook.mjs` |
| manual-session-runbook-950-audit | pass | `node scripts/audit-part1-manual-session-runbook.mjs` |
| manual-go-kit-950 | pass | `node scripts/write-part1-manual-go-kit.mjs` |
| manual-go-kit-950-audit | pass | `node scripts/audit-part1-manual-go-kit.mjs` |
| korean-ops-after-importer-contract | pass | `node scripts/audit-part1-korean-ops-text.mjs` |
| release-manifest | pass | `node scripts/write-part1-release-candidate-manifest.mjs` |
| release-freshness | pass | `node scripts/verify-part1-release-candidate-freshness.mjs` |
| completion-evidence | pass | `node scripts/audit-part1-98-completion-evidence.mjs` |
| goal | pass | `node scripts/verify-part1-goal-completion-v2.mjs` |
| goal-blockers | pass | `node scripts/audit-part1-goal-blockers.mjs` |
| objective | pass | `node scripts/audit-part1-objective-requirements.mjs` |
| objective-korean-readback | pass | `node scripts/audit-part1-objective-korean-readback.mjs` |
| evidence-order | pass | `node scripts/audit-part1-evidence-order.mjs` |

## Reading

- Final evidence closure failed. Regenerate the failing step before making any GO judgement.
