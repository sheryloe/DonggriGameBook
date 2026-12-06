# Part 1 BGM Chronological Listening Console Audit

- generated_at: 2026-08-05T15:30:33.871Z
- pass: false
- status: console_ready_waiting_for_operator_bgm_export
- console_path: `docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.json`
- html_path: `docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html`
- export_path: `docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json`
- export_present: false
- export_ready_context_only: false
- public_go_allowed: false
- substitutes_tts_or_mobile_proof: false

## Checks

| id | status | evidence |
| --- | --- | --- |
| BGM-LISTEN-001 | pass | template=true, proof=false, substitute=false |
| BGM-LISTEN-002 | fail | rows=8, unique=8, consoleAt=2026-07-13T06:47:51.722Z, systemAt=2026-07-14T23:10:36.961Z |
| BGM-LISTEN-003 | pass | defaultScored=0, defaultCompleted=0, htmlAutofill=false |
| BGM-LISTEN-004 | pass | audio=8, network=false |
| BGM-LISTEN-004A | pass | contract=true, srcs=8, fileSrcBad=0, browserPathBad=0, assetBad=0, htmlSrcBad=0 |
| BGM-LISTEN-004B | pass | guard=true, htmlGuard=true |
| BGM-LISTEN-004C | pass | guidance=true, htmlGuidance=true |
| BGM-LISTEN-004E | pass | playbackGuard=true, htmlPlayback=true |
| BGM-LISTEN-004F | pass | sceneFitGuard=true, htmlSceneFit=true |
| BGM-LISTEN-004G | pass | accountability=true, htmlAccountability=true |
| BGM-LISTEN-004D | pass | draft=true, htmlDraft=true |
| BGM-LISTEN-005 | pass | waiting_for_operator_bgm_export |
| BGM-LISTEN-006 | pass | consolePublic=false, exportPublic=missing, exportSubstitute=missing |

## Errors

- console BGM system timestamp is stale
- BGM-LISTEN-002: rows=8, unique=8, consoleAt=2026-07-13T06:47:51.722Z, systemAt=2026-07-14T23:10:36.961Z
