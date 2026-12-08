# Part 1 Mobile/Toss Evidence Closeout Runner Status

- generated_at: 2026-07-14T07:18:29.727Z
- pass: true
- status: waiting_for_tts_filled_evidence
- tts_filled_evidence_ready: false
- confirm_real_capture: false
- input_path: `(default download inspection)`
- target_export_present: false
- mobile_export_ready_for_filled_evidence: false
- mobile_apply_attempted: false
- mobile_apply_writes_filled_evidence: false
- doctor_next_action: create_bgm_context_export
- public_go_allowed: false
- manual_score_autofill_allowed: false

## Download Candidates

- present_count: 0
- ambiguous: false
- none

## Command Results

| script | status | exit |
| --- | --- | ---: |
| ops:part1:manual-session-challenge | pass | 0 |
| ops:part1:manual-capture-overlay | pass | 0 |
| qa:part1:manual-capture-overlay | pass | 0 |
| ops:part1:mobile-toss-capture-console | pass | 0 |
| qa:part1:mobile-toss-capture-console | pass | 0 |
| ops:part1:evidence-assets | pass | 0 |
| qa:part1:evidence-assets | pass | 0 |
| ops:part1:evidence-asset-proof-bind | pass | 0 |
| qa:part1:evidence-asset-proof-bind | pass | 0 |
| ops:part1:import-mobile-toss-capture | pass | 0 |
| qa:part1:mobile-toss-capture-export | pass | 0 |
| ops:part1:apply-mobile-toss-capture | pass | 0 |
| ops:part1:970-real-evidence-doctor | pass | 0 |
| qa:part1:970-real-evidence-doctor | pass | 0 |

## Next Commands

- `npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening`
- `npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening`
- `npm run ops:part1:mobile-toss-evidence-closeout`

## Errors

- none
