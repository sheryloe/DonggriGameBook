# Part 1 수동 증거 Doctor

- generated_at: 2026-08-12T22:15:48.911Z
- input: `docs\ops\PART1_MANUAL_EVIDENCE_FILLED.json`
- status: missing_input
- pass: true
- public_go_allowed: false
- import_ready: false
- real_evidence_ready: false
- declared_public_test_ready: false
- unsafe_false_ready_detected: false
- substance_guard_pass: false
- substance_guard_blockers: 0
- manual_session_challenge_freshness_pass: false
- manual_session_challenge_freshness_blockers: 0
- manual_session_challenge_pass: false
- manual_session_challenge_blockers: 0
- manual_session_challenge_asset_binding_pass: false
- manual_session_challenge_asset_binding_blockers: 0

## Gate Status

| gate | status | evidence |
| --- | --- | --- |
| MANUAL-001 | pending | {"status":"pending"} |
| MANUAL-002 | pending | {"status":"pending"} |
| MANUAL-003 | pending | {"status":"pending"} |

## Missing

- docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json 없음
- MANUAL-001: 사람 TTS 20-line 청취 증거 필요
- MANUAL-002: runtime/Chatterbox 20/20 결정 및 regen/waiver 필요
- MANUAL-003: 실제 모바일 360-430px/audio unlock/asset SHA-256 증거 필요

## Substance Guard

- status: waiting_for_filled_evidence
- pass: false
- tts_substantive_notes: 0
- tts_distinct_total_scores: 0
- mobile_observation_categories: 
- mobile_first_three_minute_duration_seconds: 

- 없음

## Session Challenge Guard

- status: waiting_for_filled_evidence
- pass: false
- challenge_phrase: DGB-P1-31983E35192E8AF8

- 없음

## Field Checklist

| id | gate | status | target | ready_when | source |
| --- | --- | --- | --- | --- | --- |
| FIELD-001 | MANUAL-001 | pending | tts.rows_detail[0..19].total | 20 human listening scores exist and average is >= 90 | docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html |
| FIELD-002 | MANUAL-001 | pending | tts.rows_detail[0..19].acting/korean/scene/technical/runtime | all reviewer sub-scores are filled from real listening, not autofill | docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html |
| FIELD-003 | MANUAL-001 | pending | tts.critical_defect_count and rows_detail[].note | critical_defect_count is 0 and every risk note is resolved | human TTS listening session |
| FIELD-004 | MANUAL-002 | pending | regeneration.keep_runtime_rows/promote_chatterbox_rows/regen_candidate_rows/waiver_rows | exactly 20 runtime/Chatterbox decisions are present | docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html |
| FIELD-005 | MANUAL-002 | pending | regeneration.decision_owner and regeneration.notes | owner and notes explain every regen or waiver decision | operator judgement after listening |
| FIELD-006 | MANUAL-002 | pending | tts.runtime_audio_set_fingerprint and rows_detail[].runtime_sha256 | fingerprint and row hashes match the current comparison packet | docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json |
| FIELD-007 | MANUAL-003 | pending | mobile.device_model, mobile.os_browser, mobile.viewport_width | physical phone or Toss-like WebView is 360-430px wide | physical mobile session |
| FIELD-008 | MANUAL-003 | pending | mobile.first_three_minute_score | first-three-minute human score is >= 90 | physical mobile playthrough |
| FIELD-009 | MANUAL-003 | pending | mobile.test_started_at, mobile.audio_unlock_observed_at, mobile.first_three_minute_completed_at | timestamps are ISO-like; completion is at least 180 seconds after session start | physical mobile session |
| FIELD-010 | MANUAL-003 | pending | mobile.screenshot_sha256 or mobile.video_sha256 | at least one SHA-256 matches docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json | npm run ops:part1:evidence-assets |
| FIELD-011 | MANUAL-003 | pending | mobile.audio_unlock_result, mobile.public_test_decision, mobile.notes | audio_unlock_result=pass, public_test_decision=go, notes include concrete audio/navigation/scroll/viewport/hash observations | operator mobile evidence notes |
| FIELD-012 | IMPORT | pending | template_only=false and public_test_ready=true | all MANUAL gates pass; otherwise keep Public GO closed | npm run ops:part1:manual-evidence-doctor |
| FIELD-013 | MANUAL-003 | pending | manual_session_challenge.* and mobile notes | current challenge phrase is visible in screenshot/video and repeated in filled JSON notes | docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json |
| FIELD-014 | MANUAL-003 | pending | asset_manifest.files[].visible_text_transcript | matched screenshot/video asset sidecar transcript contains the current challenge phrase with operator_visual_ack=true | docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json |
| FIELD-015 | MANUAL-003 | pending | docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json | challenge nonce, phrase, and source hash match the current packet, TTS comparison, and 950 scorecard | npm run ops:part1:manual-session-challenge |

## Action Plan

- Create the filled evidence file only from real operator input; do not fabricate scores or mobile proof.
- Use docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html for the 20 TTS rows.
- Use docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html for runtime/Chatterbox decisions.
- Use a physical 360-430px phone or Toss-like WebView for MANUAL-003.
- Run npm run ops:part1:evidence-assets after placing screenshot/video proof under the manual evidence asset folder.
- Run npm run ops:part1:manual-evidence-doctor again and import only when import_ready=true.

## Warnings

- 없음

## Errors

- 없음

## Next Commands

- `npm run ops:part1:manual-workbench`
- `npm run ops:part1:manual-evidence-doctor`
- `npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`
- `npm run qa:part1:gates`
- `npm run qa:part1:manual-proof`
- `npm run qa:part1:completion-path`
