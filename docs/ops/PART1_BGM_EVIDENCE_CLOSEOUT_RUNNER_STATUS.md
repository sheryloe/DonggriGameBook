# Part 1 BGM Evidence Closeout Runner Status

- generated_at: 2026-07-14T07:18:17.553Z
- pass: true
- status: waiting_for_operator_download
- confirm_real_listening: false
- input_path: `(default download inspection)`
- target_export_present: false
- export_ready_context_only: false
- doctor_next_action: create_bgm_context_export
- public_go_allowed: false
- manual_score_autofill_allowed: false

## Download Candidates

- present_count: 0
- ambiguous: false
- none

## Draft Candidates

- present_count: 0
- expected_name: `PART1_BGM_CHRONO_LISTENING_DRAFT.json`
- none

## Command Results

| script | status | exit |
| --- | --- | ---: |
| ops:part1:bgm-evidence-session | pass | 0 |
| qa:part1:bgm-evidence-session | pass | 0 |
| qa:part1:bgm-technical-preflight | pass | 0 |
| ops:part1:import-bgm-context | pass | 0 |
| qa:part1:bgm-listening-console | pass | 0 |
| ops:part1:970-real-evidence-doctor | pass | 0 |
| qa:part1:970-real-evidence-doctor | pass | 0 |
| ops:part1:bgm-evidence-session | pass | 0 |
| qa:part1:bgm-evidence-session | pass | 0 |

## Next Commands

- `npm run ops:part1:bgm-evidence-session`
- `open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html`
- `use Download Draft only as local note recovery if needed`
- `download PART1_BGM_CHRONO_LISTENING_EXPORT.json from the BGM listening console`
- `npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening`

## Errors

- none
