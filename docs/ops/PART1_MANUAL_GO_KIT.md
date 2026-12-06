# Part 1 Manual GO Kit

- generated_at: 2026-09-02T03:42:11.247Z
- public_go_allowed: false
- manual_score_autofill_allowed: false
- runtime_ready: 20/20
- chatterbox_ready: 20/20
- status_headline: RELEASE BLOCKED: 4 manual evidence lanes pending (950-05, 950-14, 950-17, 950-20)
- release_evidence_score: 542/1000
- conservative_total: 709/1000 (product_value_tracking_not_release_readiness)
- floor_proven: 11/20
- pending_scorecard_items: 950-03, 950-04, 950-05, 950-06, 950-10, 950-13, 950-14, 950-17, 950-20
- manual_execution_ready: true
- physical_device_required: true
- manual_evidence_doctor_status: missing_input
- manual_evidence_import_ready: false
- manual_evidence_real_ready: false
- manual_evidence_missing: 4
- manual_evidence_errors: 0
- manual_evidence_field_checklist: 15/15 pending
- manual_evidence_substance_guard: false (0 blockers)
- manual_session_challenge_phrase: DGB-P1-B984E97145B90D1B
- manual_session_challenge_audit_pass: true
- manual_session_challenge_asset_sidecar_required: true
- manual_asset_proof_templates_status: waiting_for_assets
- manual_asset_proof_templates_audit_pass: true
- manual_asset_proof_templates: 0/0
- manual_asset_proof_binder_status: waiting_for_assets
- manual_asset_proof_binder_audit_pass: true
- manual_asset_proof_binder_writes_sidecars: false
- mobile_toss_capture_console_status: console_ready_for_operator_capture
- mobile_toss_capture_console_audit_pass: true
- mobile_toss_capture_console_ready_for_manual_import: false
- mobile_toss_capture_console_physical_toss_proven: false
- mobile_toss_capture_export_status: waiting_for_operator_export
- mobile_toss_capture_export_present: false
- mobile_toss_capture_export_ready_for_filled_evidence: false
- mobile_toss_capture_export_phrase_bound_files: 0
- manual_intake_board_status: waiting_for_operator_evidence
- manual_intake_board_audit_pass: true
- manual_intake_board_ready_for_operator_input: 8
- manual_intake_board_waiting_for_assets: 2
- manual_intake_board_writes_filled_evidence: false
- manual_intake_status: waiting_for_filled_file
- manual_intake_filled_exists: false
- manual_intake_import_allowed_now: false
- manual_workbench_audit_pass: true
- tts_export_template_status: template_ready_for_operator_entry
- tts_export_template_audit_pass: true
- tts_export_template_rows: 20
- tts_export_template_ready_for_manual_import: false
- tts_listening_console_status: console_ready_for_operator_listening
- tts_listening_console_audit_pass: true
- tts_listening_console_rows: 20
- tts_listening_console_ready_for_manual_import: false
- tts_human_listening_export_status: waiting_for_operator_export
- tts_human_listening_export_present: false
- tts_human_listening_export_ready_for_apply: false
- tts_human_listening_export_average: (pending)
- tts_human_listening_export_scorecard_950_14_status: pending_manual

## Open These

- 950 manual session packet: `docs/ops/PART1_950_MANUAL_SESSION_PACKET.html`
- 950 manual execution preflight: `docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.md`
- 950 scorecard: `docs/ops/PART1_950_SCORECARD_AUDIT.md`
- 950 10-step runbook: `docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.md`
- Manual evidence doctor: `docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.md`
- Manual evidence intake status: `docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS.md`
- Manual evidence intake board: `docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD.html`
- Manual session challenge: `docs/ops/PART1_MANUAL_SESSION_CHALLENGE.md`
- Manual capture overlay: `docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_DATA.md`
- Mobile/Toss capture console: `docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html`
- Mobile/Toss capture console audit: `docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.md`
- Mobile/Toss capture export audit: `docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.md`
- Manual asset proof templates: `docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.md`
- Manual asset proof binder: `docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.md`
- Manual workbench: `docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html`
- TTS export template: `docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE.md`
- TTS export template audit: `docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.md`
- TTS listening console: `docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html`
- TTS listening console audit: `docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.md`
- TTS human listening export audit: `docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.md`
- TTS comparison: `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html`
- Manual packet: `docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html`

## Physical Mobile URLs

- http://localhost:5173/
- http://192.168.219.105:5173/
- http://172.26.64.1:5173/

## Mobile Session Launcher

- primary_mobile_url: http://192.168.219.105:5173/
- copy_buttons: true
- launcher_artifact: `docs/ops/PART1_MANUAL_GO_KIT.html`

- [ ] Open the primary mobile URL on a physical phone connected to the same LAN.
- [ ] Confirm the physical viewport width is between 360 and 430px.
- [ ] Play the first 3 minutes by hand and enter the human score in the manual evidence file.
- [ ] Confirm mobile audio unlock passes after a real tap on the physical device.
- [ ] Open the mobile URL with ?manualCapture=1 so the current challenge phrase is visible in the actual game capture.
- [ ] Open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html and export the mobile/Toss capture draft only from observed physical-device facts.
- [ ] Run npm run qa:part1:mobile-toss-capture-export to verify the exported draft before applying it.
- [ ] Run npm run ops:part1:apply-mobile-toss-capture only after the TTS filled evidence file is ready; the apply guard must stay waiting before then.
- [ ] Run npm run qa:part1:mobile-toss-capture-apply before importing manual evidence.
- [ ] Attach screenshot/video SHA-256 through the asset manifest before importing manual evidence.
- [ ] Run npm run ops:part1:evidence-asset-proof-templates and copy the matching blank template only after real visual inspection.
- [ ] Prefer npm run ops:part1:evidence-asset-proof-bind -- --asset <asset> --visible-text <transcript> --operator <name> --note <note> --confirm-visual after real visual inspection.
- [ ] Confirm the resulting <asset>.proof.json keeps the current challenge phrase in visible_text_transcript before importing manual evidence.

## TTS 20-line Listening Gate

- readiness_artifact: `docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.md`
- comparison_artifact: `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html`
- export_template_artifact: `docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE.md`
- export_template_audit_artifact: `docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.md`
- export_template_status: template_ready_for_operator_entry
- export_template_ready_for_manual_import: false
- listening_console_artifact: `docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html`
- listening_console_audit_artifact: `docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.md`
- listening_console_status: console_ready_for_operator_listening
- listening_console_ready_for_manual_import: false
- export_audit_artifact: `docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.md`
- export_status: waiting_for_operator_export
- export_ready_for_apply: false
- export_public_go_allowed: false
- minimum_average_score: 90
- critical_defects_allowed: 0
- [ ] Verify the audio set fingerprint in the readiness artifact before scoring.
- [ ] Open the export template and fill the real export only after human listening.
- [ ] Open the TTS listening console, play runtime and Chatterbox audio for all 20 rows, and export JSON only after real listening.
- [ ] Listen to all 20 P0 lines in order and enter human scores manually.
- [ ] Mark keep_runtime, promote_chatterbox, regen_needed, or waive for every line.
- [ ] Record owner notes for every regen_needed or waive decision.
- [ ] Block Public GO if any critical/fatal/p0_fail/regen_needed signal remains unresolved.

## Commands

- `npm run ops:part1:manual-go-kit`
- `npm run qa:part1:manual-go-kit`
- `npm run dev:part1 -- --host 0.0.0.0`
- `npm run ops:part1:manual-workbench`
- `npm run qa:part1:manual-workbench`
- `npm run qa:part1:manual-workbench-session`
- `npm run ops:part1:tts-export-template`
- `npm run qa:part1:tts-export-template`
- `npm run qa:part1:tts-export-template-negative`
- `npm run ops:part1:tts-listening-console`
- `npm run qa:part1:tts-listening-console`
- `npm run qa:part1:tts-listening-console-negative`
- `npm run qa:part1:tts-human-listening-export`
- `npm run qa:part1:tts-human-listening-export-negative`
- `npm run ops:part1:manual-session`
- `npm run qa:part1:manual-session`
- `npm run ops:part1:evidence-assets`
- `npm run qa:part1:evidence-assets`
- `npm run ops:part1:evidence-asset-proof-templates`
- `npm run qa:part1:evidence-asset-proof-templates`
- `npm run ops:part1:evidence-asset-proof-bind`
- `npm run qa:part1:evidence-asset-proof-bind`
- `npm run qa:part1:evidence-asset-proof-bind-negative`
- `npm run ops:part1:manual-intake-status`
- `npm run qa:part1:manual-intake-status`
- `npm run ops:part1:manual-intake-board`
- `npm run qa:part1:manual-intake-board`
- `npm run ops:part1:manual-session-challenge`
- `npm run qa:part1:manual-session-challenge`
- `npm run ops:part1:manual-capture-overlay`
- `npm run qa:part1:manual-capture-overlay`
- `npm run qa:part1:manual-capture-overlay-negative`
- `npm run ops:part1:mobile-toss-capture-console`
- `npm run qa:part1:mobile-toss-capture-console`
- `npm run qa:part1:mobile-toss-capture-console-negative`
- `npm run qa:part1:mobile-toss-capture-export`
- `npm run qa:part1:mobile-toss-capture-export-negative`
- `npm run ops:part1:apply-mobile-toss-capture`
- `npm run qa:part1:mobile-toss-capture-apply`
- `npm run qa:part1:mobile-toss-capture-apply-negative`
- `npm run ops:part1:manual-evidence-doctor`
- `npm run qa:part1:manual-evidence-doctor`
- `npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`
- `npm run qa:part1:gates`
- `npm run ops:part1:post-manual-review-packet`
- `npm run ops:part1:post-manual-gemini-prompt`
- `npm run ops:part1:post-manual-gemini-review -- --execute`
- `npm run qa:part1:post-manual-98 -- --require-ready`
- `npm run qa:part1:98-evidence`
- `npm run qa:part1:goal`
- `npm run qa:part1:evidence-order`
- `npm run qa:part1:completion-path`

## Evidence Rules

- MANUAL-001 requires 20/20 human TTS listening scores, average >= 90, and critical defect 0.
- MANUAL-002 requires each TTS row to choose keep_runtime, promote_chatterbox, regen_needed, or waive with owner notes when needed.
- MANUAL-003 requires physical 360-430px mobile evidence, first 3 minutes score >= 90, audio unlock pass, timestamps, and screenshot/video SHA-256 when an asset is used.
- MANUAL-003 also requires the current session challenge phrase to be visible in screenshot/video proof and repeated in the filled JSON notes.
- The in-game manual capture overlay must be enabled with manualCapture=1 only for the real capture session and must remain disabled by default.
- The Mobile/Toss capture console is a browser-only helper; it may build/copy/download operator-entered JSON, but it must not prefill physical evidence, write filled evidence, write proof sidecars, or unlock Public GO.
- MANUAL-003 challenge asset binding requires <asset>.proof.json with challenge_phrase_visible=true, operator_visual_ack=true, and visible_text_transcript containing the current phrase.
- Asset proof templates are helper templates only; they must keep challenge_phrase_visible=false, operator_visual_ack=false, and transcript fields blank until a real operator copies and fills a target <asset>.proof.json after visual inspection.
- The asset proof binder may write a sidecar only from explicit operator asset/transcript/confirmation input; default GO Kit refresh must not write proof sidecars or unlock Public GO.
- The manual evidence intake board is an operator routing surface only; it must not write PART1_MANUAL_EVIDENCE_FILLED.json or unlock Public GO by itself.
- The TTS comparison export template is a blank operator-entry skeleton only; it must keep all decisions pending, scores blank, ready_for_manual_import=false, and Public GO false.
- The TTS listening console is a browser-only helper; it may build/copy/download operator-entered JSON, but it must not prefill scores, write repo files, or unlock Public GO.
- The TTS human listening export audit can validate operator decisions, but it must not write filled evidence, autofill scores, or unlock Public GO by itself.
- The Mobile/Toss capture export audit can validate operator capture data, but it must not write filled evidence, score items, or unlock Public GO by itself.
- The Mobile/Toss capture apply guard may write PART1_MANUAL_EVIDENCE_FILLED.json only after a valid mobile export and TTS filled evidence are both ready; waiting states must not write or unlock Public GO.
- The kit must not assign firstThreeScore or any human listening score automatically.
- Post-manual Gemini Flash/Pro review runs only after the imported manual evidence makes ready_for_post_manual_review=true.
- Final GO requires 98-evidence, goal, evidence-order, and completion-path rerun after real manual and reviewer evidence.

## Source Artifacts

| file | exists | sha256 |
| --- | --- | --- |
| docs/ops/PART1_950_SCORECARD_AUDIT.json | true | b1a03e8ce338e774baba4d781fa2f3084ab38902ecfc40ac97e12ad460ec6784 |
| docs/ops/PART1_950_MANUAL_SESSION_PACKET.json | true | b08059876375ae2008c1298aed2481eb0880d9f88e71deee4874a1d1f8000558 |
| docs/ops/PART1_950_MANUAL_SESSION_PACKET_AUDIT.json | true | 5055b72eff05afc68b01307ee58aaae49409e28ac8fd32362377460beed30cdf |
| docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.json | true | 0b203550b02e0e98b0fb96d470ed2fe42fbfc448136d6e6da436071af1bb49f9 |
| docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json | true | bc4ba257069ee9130855fe56c6da3834f8902823f993e677979bf8ad2b070525 |
| docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.json | true | d5a06aa6da52efb4c88129d61ab5cca7b6612801bba21f4f6f03d7b108b6bf38 |
| docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH_AUDIT.json | true | 920dbc4ba4dbd3a8a180052470f5dbe70d0069a236497ff6394b28f853151245 |
| docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json | true | 9be2f4a7d9e7a961367d9d7c81aeadda96040cd16f99403a1ef965f8a77da308 |
| docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS.json | true | 86128f7eaa9134225adbcb09b8408bf0a472774967889d2498a324f7e33dbed4 |
| docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json | true | df9fc9237e468f4f68610547ef474b6df883ddaeb8fdcf31d6717a32e00ca6ff |
| docs/ops/PART1_MANUAL_SESSION_CHALLENGE_AUDIT.json | true | 301156671fc4248162df1e30cf41b6e6dc82ef88f6ea453b92186d17e58f9ae0 |
| docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.json | true | f38bb265b261c10f9b21e1d2fabaeb61cdb4f80658125212836f8341f30f59f2 |
| docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES_AUDIT.json | true | 39fcdd6228f06612e0d07b9dfb47fca34b345f125d427f438d884fcc2c50647c |
| docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.json | true | 2a86e1c25c374301ec350ac7b3309cb6a6aabdebb191bd397415030409748ada |
| docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER_AUDIT.json | true | eab495075967135afe1f7f066cf3bf9fb889f8a96e38c7e56cb0c232ccb73f5c |
| docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD.json | true | e2f83f5c203f493137546debd8f08af6f73bd3ac58ba6e4042127da4cafe49d3 |
| docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD_AUDIT.json | true | da7abc1e58738fa4055f67b3a6ac2f3f1814862cce3ee520245bb66eb0391a46 |
| docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.json | true | e7aa21cfd06923bcffdbdc7eff203f2099e8fde8515c32852454da3a42f67d35 |
| docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json | true | 73a115d250a1c6bb7de58f4327304c75bac7e45db46133e6ac1abb95e4a96935 |
| docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json | true | 2219b7cea284d539fa85bea9a7efbf7e89b43dcabc21ad2ebbd3ed0d8edb8651 |
| docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.template.json | true | c12d51979bbc67107c9137c240ad1b88a1cac3e84d02c0af61f8faaf8b184031 |
| docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE.md | true | caa3bbae5dd4f2556420399e6295643ceb878686c7aeab36f07d5119cea4efce |
| docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.json | true | 60ea8a442a961ca6faa523fd7f904d0aa40033cfce97f87aa6220be623b6b401 |
| docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html | true | 1f76bac081c839c1bbbad379ed2d540c5e36effa9b691b4839c7324d5067efd4 |
| docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.json | true | 7b874b589b5d68fe2e9237a5948fe338a6c580b3901ad37209997ef4dddc0bbe |
| docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.md | true | 19dc02028dca8ca112cc23a82142f9bf5082935506051dad10cf47087aa65030 |
| docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.json | true | f27d7f6c7f7beb6d858dc098092a047d2bbae3639b7641b58848dac4b30186e9 |
| docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html | true | 9ee5bb4a047dd1c97e9932606dd631fc66d9a444b03202555a58ca3aaf964f93 |
| docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.json | true | 9c36bf55fe6b28c789545375b0bdd11900a3f357d6830221cc1a51449276ae33 |
| docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.md | true | 46d3c1985b9308197fbcd36229eae10a0dc7b896da05065c051f636997c7de9e |
| docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE_AUDIT.json | true | 0d04e40cf308c038b838efc059f833c0d034e68985ff77594ad3be8f2039f15c |
| docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.json | true | 6c7b9b46ca5ab2eb389d9448758162b215b08cd5121bdded83ecfb23676c063a |
| docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.json | true | 33fa257033554c476f519704c2a98b351761d545d87f3c430dc442b2bf440730 |
| docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json | true | af5f1fe8f815b38528d656c6d73bf9d928c4f71d749cdd1210da4f0c575c361d |
| docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.json | true | 8cc3b30f42cbdaf4221aaa11a5ad1caac391cc02517cdb323a7b5c5fe40dfddb |
| docs/ops/PART1_COMPLETION_PATH_AUDIT.json | true | 5551ceef4b5f7759eb5fa892030835315fd19ab4465d5ea49e8515c9f6cf45e0 |
