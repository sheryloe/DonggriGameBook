# Part 1 Manual Evidence Intake Board

- generated_at: 2026-08-12T22:17:21.757Z
- status: waiting_for_operator_evidence
- public_go_allowed: false
- manual_score_autofill_allowed: false
- writes_filled_evidence: false
- status_headline: RELEASE BLOCKED: 4 manual evidence lanes pending (950-05, 950-14, 950-17, 950-20)
- release_evidence_score: 787/1000
- conservative_total: 954/1000 (product_value_tracking_not_release_readiness)
- floor_proven: 16/20
- pending_scorecard_items: 950-05, 950-14, 950-17, 950-20
- doctor_status: missing_input
- field_checklist_pending: 15/15
- asset_count: 0
- proof_template_count: 0
- proof_binder_status: waiting_for_assets
- proof_binder_audit_pass: true
- proof_binder_writes_sidecars: false
- challenge_phrase: DGB-P1-31983E35192E8AF8

## Lanes

| lane | gate | status | items | ids |
| --- | --- | --- | ---: | --- |
| tts_listening_ready_for_operator | MANUAL-001 | ready_for_operator_input | 4 | FIELD-001, FIELD-002, FIELD-003, MANUAL-001 |
| tts_regen_decision_ready_for_operator | MANUAL-002 | ready_for_operator_input | 4 | FIELD-004, FIELD-005, FIELD-006, MANUAL-002 |
| mobile_physical_capture_required | MANUAL-003 | physical_device_required | 5 | FIELD-007, FIELD-008, FIELD-009, FIELD-011, MANUAL-003 |
| asset_proof_waiting_for_assets | MANUAL-003 | waiting_for_assets | 2 | FIELD-010, FIELD-014 |
| session_challenge_ready_to_display | MANUAL-003 | ready_for_operator_input | 2 | FIELD-013, FIELD-015 |
| import_blocked_until_manual_gates | IMPORT | blocked_until_filled_evidence | 1 | FIELD-012 |
| post_manual_waiting_for_import | RELEASE-001 | blocked_until_filled_evidence | 1 | RELEASE-001 |
| final_completion_waiting_for_review | GOAL-001 | blocked_until_filled_evidence | 1 | GOAL-001 |

## Pending 950 Scorecard Items

| id | score | title | next action |
| --- | ---: | --- | --- |
| 950-05 | 40/48 | Fairness and trust parity | After BGM, TTS, and Mobile/Toss exports are imported/applied, run npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json, then npm run qa:part1:post-manual-98 -- --require-ready, then npm run qa:part1:950-scorecard. |
| 950-14 | 40/48 | TTS human listening readiness | After BGM closeout is valid, run npm run ops:part1:tts-evidence-closeout, open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html, human-listen all 20 locked lines, download PART1_TTS_20LINE_COMPARISON_EXPORT.json, then run npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening so the runner checks default download candidates and internally runs npm run ops:part1:import-tts-listening, npm run qa:part1:tts-human-listening-export, npm run ops:part1:apply-tts-comparison, and the real evidence doctor when the export is valid. Use an explicit --input only after intentionally selecting an exact numbered browser download. |
| 950-17 | 47/48 | Toss/WebView back behavior | After TTS closeout is valid, run npm run ops:part1:mobile-toss-evidence-closeout, open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html, run a real 360-430px physical/Toss-like session, save screenshot/video assets, run npm run ops:part1:evidence-assets, run npm run ops:part1:evidence-asset-proof-bind with the exact asset/challenge transcript after real visual inspection, download PART1_MOBILE_TOSS_CAPTURE_EXPORT.json, then run npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture so the runner checks default download candidates and internally runs npm run ops:part1:import-mobile-toss-capture, npm run qa:part1:mobile-toss-capture-export, npm run ops:part1:apply-mobile-toss-capture, and the real evidence doctor when TTS and Mobile/Toss evidence are valid. Use an explicit --input only after intentionally selecting an exact numbered browser download. |
| 950-20 | 40/48 | Release evidence and no-false-GO boundary | After all manual lanes are real-proof ready, run npm run qa:part1:950-scorecard, npm run qa:part1:completion-path, node scripts/write-part1-release-candidate-manifest.mjs, and npm run qa:part1:release-candidate before any completion claim. |

## Doctor Field Checklist

| id | gate | lane | board status | target | ready when |
| --- | --- | --- | --- | --- | --- |
| FIELD-001 | MANUAL-001 | tts_listening_ready_for_operator | ready_for_operator_input | tts.rows_detail[0..19].total | 20 human listening scores exist and average is >= 90 |
| FIELD-002 | MANUAL-001 | tts_listening_ready_for_operator | ready_for_operator_input | tts.rows_detail[0..19].acting/korean/scene/technical/runtime | all reviewer sub-scores are filled from real listening, not autofill |
| FIELD-003 | MANUAL-001 | tts_listening_ready_for_operator | ready_for_operator_input | tts.critical_defect_count and rows_detail[].note | critical_defect_count is 0 and every risk note is resolved |
| FIELD-004 | MANUAL-002 | tts_regen_decision_ready_for_operator | ready_for_operator_input | regeneration.keep_runtime_rows/promote_chatterbox_rows/regen_candidate_rows/waiver_rows | exactly 20 runtime/Chatterbox decisions are present |
| FIELD-005 | MANUAL-002 | tts_regen_decision_ready_for_operator | ready_for_operator_input | regeneration.decision_owner and regeneration.notes | owner and notes explain every regen or waiver decision |
| FIELD-006 | MANUAL-002 | tts_regen_decision_ready_for_operator | ready_for_operator_input | tts.runtime_audio_set_fingerprint and rows_detail[].runtime_sha256 | fingerprint and row hashes match the current comparison packet |
| FIELD-007 | MANUAL-003 | mobile_physical_capture_required | physical_device_required | mobile.device_model, mobile.os_browser, mobile.viewport_width | physical phone or Toss-like WebView is 360-430px wide |
| FIELD-008 | MANUAL-003 | mobile_physical_capture_required | physical_device_required | mobile.first_three_minute_score | first-three-minute human score is >= 90 |
| FIELD-009 | MANUAL-003 | mobile_physical_capture_required | physical_device_required | mobile.test_started_at, mobile.audio_unlock_observed_at, mobile.first_three_minute_completed_at | timestamps are ISO-like; completion is at least 180 seconds after session start |
| FIELD-010 | MANUAL-003 | asset_proof_waiting_for_assets | waiting_for_assets | mobile.screenshot_sha256 or mobile.video_sha256 | at least one SHA-256 matches docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json |
| FIELD-011 | MANUAL-003 | mobile_physical_capture_required | physical_device_required | mobile.audio_unlock_result, mobile.public_test_decision, mobile.notes | audio_unlock_result=pass, public_test_decision=go, notes include concrete audio/navigation/scroll/viewport/hash observations |
| FIELD-012 | IMPORT | import_blocked_until_manual_gates | blocked_until_filled_evidence | template_only=false and public_test_ready=true | all MANUAL gates pass; otherwise keep Public GO closed |
| FIELD-013 | MANUAL-003 | session_challenge_ready_to_display | ready_for_operator_input | manual_session_challenge.* and mobile notes | current challenge phrase is visible in screenshot/video and repeated in filled JSON notes |
| FIELD-014 | MANUAL-003 | asset_proof_waiting_for_assets | waiting_for_assets | asset_manifest.files[].visible_text_transcript | matched screenshot/video asset sidecar transcript contains the current challenge phrase with operator_visual_ack=true |
| FIELD-015 | MANUAL-003 | session_challenge_ready_to_display | ready_for_operator_input | docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json | challenge nonce, phrase, and source hash match the current packet, TTS comparison, and 950 scorecard |

## Next Commands

- `npm run ops:part1:manual-workbench`
- `npm run qa:part1:manual-workbench`
- `npm run ops:part1:tts-export-template`
- `npm run qa:part1:tts-export-template`
- `npm run qa:part1:tts-export-template-negative`
- `npm run qa:part1:tts-human-listening-export`
- `npm run ops:part1:evidence-assets`
- `npm run ops:part1:evidence-asset-proof-templates`
- `npm run ops:part1:evidence-asset-proof-bind`
- `npm run qa:part1:evidence-asset-proof-bind`
- `npm run qa:part1:evidence-asset-proof-bind-negative`
- `npm run ops:part1:manual-intake-status`
- `npm run ops:part1:manual-intake-board`
- `npm run qa:part1:manual-intake-board`
- `npm run ops:part1:manual-evidence-doctor`
- `npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`
- `npm run qa:part1:post-manual-98 -- --require-ready`
- `npm run qa:part1:950-scorecard`
- `npm run qa:part1:final-evidence-closure`
- `npm run qa:part1:completion-path`

## Source Artifacts

| file | exists | sha256 |
| --- | --- | --- |
| docs/ops/PART1_950_SCORECARD_AUDIT.json | true | 80c629f54d810f8f51cc0557643e73f4db4e9b6415d62c36dc487dbbbef53835 |
| docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json | true | 9be2f4a7d9e7a961367d9d7c81aeadda96040cd16f99403a1ef965f8a77da308 |
| docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS.json | true | 86128f7eaa9134225adbcb09b8408bf0a472774967889d2498a324f7e33dbed4 |
| docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json | true | fcb52c754db291a559834d6073c29336a0fc020167464b2b70556af15c0fdc56 |
| docs/ops/PART1_MANUAL_EVIDENCE_ASSET_AUDIT.json | true | 86aab63934f7bfe589be9d40787a5149fc315aa72f93eda951ef18ff85dab9c7 |
| docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.json | true | f38bb265b261c10f9b21e1d2fabaeb61cdb4f80658125212836f8341f30f59f2 |
| docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES_AUDIT.json | true | 39fcdd6228f06612e0d07b9dfb47fca34b345f125d427f438d884fcc2c50647c |
| docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.json | true | 2a86e1c25c374301ec350ac7b3309cb6a6aabdebb191bd397415030409748ada |
| docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER_AUDIT.json | true | eab495075967135afe1f7f066cf3bf9fb889f8a96e38c7e56cb0c232ccb73f5c |
| docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json | true | 96d3514fc026a6c154f03b20416f0dacf60f415527012d256f9593e736455759 |
| docs/ops/PART1_MANUAL_SESSION_CHALLENGE_AUDIT.json | true | 00acc7ee075efae337b486a77d05bf040957b7b21c88df5cb446d58faad6e3fe |
| docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json | true | 2219b7cea284d539fa85bea9a7efbf7e89b43dcabc21ad2ebbd3ed0d8edb8651 |
| docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.template.json | true | c12d51979bbc67107c9137c240ad1b88a1cac3e84d02c0af61f8faaf8b184031 |
| docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.json | true | 60ea8a442a961ca6faa523fd7f904d0aa40033cfce97f87aa6220be623b6b401 |
| docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.json | true | d5a06aa6da52efb4c88129d61ab5cca7b6612801bba21f4f6f03d7b108b6bf38 |
| docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH_AUDIT.json | true | 920dbc4ba4dbd3a8a180052470f5dbe70d0069a236497ff6394b28f853151245 |
| docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json | true | af5f1fe8f815b38528d656c6d73bf9d928c4f71d749cdd1210da4f0c575c361d |
| docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.json | true | e7aa21cfd06923bcffdbdc7eff203f2099e8fde8515c32852454da3a42f67d35 |
| docs/ops/PART1_950_MANUAL_SESSION_PACKET.json | true | b08059876375ae2008c1298aed2481eb0880d9f88e71deee4874a1d1f8000558 |
| docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.json | true | 0b203550b02e0e98b0fb96d470ed2fe42fbfc448136d6e6da436071af1bb49f9 |
