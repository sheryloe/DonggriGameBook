# Part 1 TTS 20-line Listening Console Audit

- generated_at: 2026-08-12T22:15:45.442Z
- pass: true
- status: console_ready_for_operator_listening
- console_path: `docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.json`
- html_path: `docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html`
- public_go_allowed: false
- manual_score_autofill_allowed: false
- ready_for_manual_import: false
- scorecard_950_14_status: pending_manual
- rows: 20
- pending_default_rows: 20
- scored_default_rows: 0
- html_audio_controls: 40
- playback_observation_guard_enabled: true
- min_observed_playback_seconds_per_audio: 3
- total_observed_playback_seconds_required: 120

## Checks

| id | status | evidence |
| --- | --- | --- |
| TTS-CONSOLE-001 | pass | schema=donggrol.part1.tts_20line_listening_console.v1, templateOnly=true, proof=false |
| TTS-CONSOLE-002 | pass | console=2026-08-12T22:15:39.419Z, packet=2026-08-12T22:15:39.419Z, fingerprint=f50b39a7dbdf132df11e3c5e2ddd892a1def802d3a161c353e013ecb12c0d86a |
| TTS-CONSOLE-003 | pass | rows=20, unique=20, runtime=20, chatterbox=20, audio=40 |
| TTS-CONSOLE-004 | pass | pending=20, scored=0, noted=0, owner=false, exportedAt=false, htmlAutofill=false |
| TTS-CONSOLE-005 | pass | publicGo=false, autofill=false, ready=false |
| TTS-CONSOLE-006 | pass | build=true, copy=true, download=true, network=false |
| TTS-CONSOLE-007 | pass | status=pending_manual, floor=false |
| TTS-CONSOLE-008 | pass | closeout=true, directImport=false |
| TTS-CONSOLE-009 | pass | contract=true, duplicateRequired=0, similarRequired=0, rules=true, html=true |
| TTS-CONSOLE-010 | pass | contract=true, min=3, total=120, streams=40, rules=true, html=true |
| TTS-CONSOLE-011 | pass | contract=true, guard=true, rules=true, html=true |

## Errors

- none
