# Part 1 BGM Context Run Sheet

- generated_at: 2026-07-14T06:12:17.136Z
- status: ready_for_operator_bgm_context_export
- current_total: 954/1000
- projected_total_at_manual_floor: 979/1000
- items_floor_proven: 16/20
- bgm_technical_preflight: `docs/ops/PART1_BGM_TECHNICAL_PREFLIGHT.json`
- bgm_technical_preflight_status: technical_preflight_pass
- bgm_console_html: `docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html`
- target_export_json: `docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json`
- public_go_allowed: false
- manual_score_autofill_allowed: false
- substitutes_tts_or_mobile_proof: false

## Step Order

1. Open the BGM run sheet: `docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html` - Operator understands the 8-track chronological checklist.
2. Run the BGM technical preflight: `npm run qa:part1:bgm-technical-preflight` - All 8 MP3 files pass sha256, frame, duration, sample-rate, bitrate, and sync-coverage checks.
3. Open the BGM listening console: `docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html` - All 8 tracks are played in slot order.
4. Export BGM context JSON: `docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json` - Reviewer/exported_at, 8 rows, scores, enums, decisions, and notes are filled from real listening and downloaded from the browser.
5. Close out downloaded BGM context: `npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening` - Closeout runner validates the operator-created JSON, checks default download candidates, imports it, audits it, and reruns the doctor.
6. Audit BGM closeout runner: `npm run qa:part1:bgm-evidence-closeout` - BGM closeout contract proves this is context-only and cannot open Public/App/Release GO.
7. Validate BGM context: `npm run qa:part1:bgm-listening-console` - Audit reports export_ready_context_only=true.
8. Rerun the evidence doctor: `npm run ops:part1:970-real-evidence-doctor` - Next action advances to create_tts_human_export.

## Tracks

| slot | title | source | asset | technical | required_fields |
| ---: | --- | --- | --- | --- | --- |
| 1 | Beneath The Concrete | Beneath_The_Concrete.mp3 | `public/generated/audio/bgm/P1/system/P1_BGM_01_BENEATH_THE_CONCRETE.mp3` | 89.26s, 192kbps, sync 1 | mood_fit_score, loop_tolerance_score, tts_masking_risk, mobile_start_check, decision, notes |
| 2 | Terminal Room | Terminal_Room_.mp3 | `public/generated/audio/bgm/P1/system/P1_BGM_02_TERMINAL_ROOM.mp3` | 74.14s, 192kbps, sync 1 | mood_fit_score, loop_tolerance_score, tts_masking_risk, mobile_start_check, decision, notes |
| 3 | Under Observation | Under_Observation.mp3 | `public/generated/audio/bgm/P1/system/P1_BGM_03_UNDER_OBSERVATION.mp3` | 118.41s, 192kbps, sync 1 | mood_fit_score, loop_tolerance_score, tts_masking_risk, mobile_start_check, decision, notes |
| 4 | Hydraulic Stalking | Hydraulic_Stalking.mp3 | `public/generated/audio/bgm/P1/system/P1_BGM_04_HYDRAULIC_STALKING.mp3` | 89.39s, 192kbps, sync 1 | mood_fit_score, loop_tolerance_score, tts_masking_risk, mobile_start_check, decision, notes |
| 5 | Quiet at Thirty Stories | Quiet_at_Thirty_Stories.mp3 | `public/generated/audio/bgm/P1/system/P1_BGM_05_QUIET_AT_THIRTY_STORIES.mp3` | 98.98s, 192kbps, sync 1 | mood_fit_score, loop_tolerance_score, tts_masking_risk, mobile_start_check, decision, notes |
| 6 | Beneath the Surface | Beneath_the_Surface.mp3 | `public/generated/audio/bgm/P1/system/P1_BGM_06_BENEATH_THE_SURFACE.mp3` | 87.85s, 192kbps, sync 1 | mood_fit_score, loop_tolerance_score, tts_masking_risk, mobile_start_check, decision, notes |
| 7 | One Quiet Room | One_Quiet_Room.mp3 | `public/generated/audio/bgm/P1/system/P1_BGM_07_ONE_QUIET_ROOM.mp3` | 115.91s, 192kbps, sync 1 | mood_fit_score, loop_tolerance_score, tts_masking_risk, mobile_start_check, decision, notes |
| 8 | The Midnight Broadcast | The_Midnight_Broadcast.mp3 | `public/generated/audio/bgm/P1/system/P1_BGM_08_THE_MIDNIGHT_BROADCAST.mp3` | 88.24s, 192kbps, sync 1 | mood_fit_score, loop_tolerance_score, tts_masking_risk, mobile_start_check, decision, notes |

## No-Fabrication Policy

- This run sheet does not create the BGM export.
- The technical preflight only confirms file integrity and MP3 structure before listening.
- The default closeout command intentionally omits --input so duplicate browser downloads are inspected before import.
- Use --input on the closeout runner only after intentionally selecting an exact numbered browser download.
- BGM context can catch mood and masking risk before TTS review.
- BGM context does not lift 950-14, 950-17, or 950-20 by itself.
- The score remains waiting until real TTS, mobile, import, post-manual review, and final closure evidence pass.
