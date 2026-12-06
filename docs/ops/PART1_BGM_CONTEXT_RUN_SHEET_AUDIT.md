# Part 1 BGM Context Run Sheet Audit

- generated_at: 2026-07-14T06:12:17.830Z
- pass: true
- status: bgm_context_run_sheet_ready
- expected_rejected: null
- public_go_allowed: false
- manual_score_autofill_allowed: false
- substitutes_tts_or_mobile_proof: false

## Checks

| id | status | evidence |
| --- | --- | --- |
| BGM-RUN-001 | pass | system=2026-07-13T06:47:51.722Z, technical=2026-07-14T06:11:58.730Z, console=2026-07-14T06:11:20.361Z, doctor=2026-07-14T06:11:59.300Z |
| BGM-RUN-002 | pass | tracks=8, unique=8, invalidFieldRows=0 |
| BGM-RUN-003 | pass | technical=docs/ops/PART1_BGM_TECHNICAL_PREFLIGHT.json, console=docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, target=docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json, commands=npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening,npm run qa:part1:bgm-evidence-closeout,npm run qa:part1:bgm-listening-console,npm run ops:part1:970-real-evidence-doctor |
| BGM-RUN-004 | pass | after_success=create_tts_human_export |
| BGM-RUN-005 | pass | proof=false, public=false, autofill=false, substitute=false |
| BGM-RUN-006 | pass | network=false, autofill=false |

## Errors

- none
