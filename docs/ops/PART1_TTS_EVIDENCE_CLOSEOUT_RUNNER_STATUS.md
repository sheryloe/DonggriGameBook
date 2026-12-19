# Part 1 TTS Evidence Closeout Runner Status

- generated_at: 2026-07-14T07:18:20.457Z
- pass: true
- status: waiting_for_bgm_context
- bgm_context_ready: false
- confirm_real_listening: false
- input_path: `(default download inspection)`
- target_export_present: false
- tts_export_ready_for_apply: false
- tts_apply_attempted: false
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
| ops:part1:tts-listening-console | pass | 0 |
| qa:part1:tts-listening-console | pass | 0 |
| ops:part1:import-tts-listening | pass | 0 |
| qa:part1:tts-human-listening-export | pass | 0 |
| ops:part1:970-real-evidence-doctor | pass | 0 |
| qa:part1:970-real-evidence-doctor | pass | 0 |
| ops:part1:tts-listening-console | pass | 0 |
| qa:part1:tts-listening-console | pass | 0 |

## Next Commands

- `npm run ops:part1:bgm-evidence-session`
- `open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html`
- `npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening`

## Errors

- none
