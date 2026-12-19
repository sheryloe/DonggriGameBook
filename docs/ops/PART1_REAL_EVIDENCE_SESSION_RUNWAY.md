# Part 1 Real Evidence Session Runway

- generated_at: 2026-07-14T07:21:30.638Z
- pass: true
- status: runway_ready_waiting_for_real_bgm_export
- current_action: create_bgm_context_export
- release_evidence_score: 787/1000
- conservative_total: 954/1000
- items_floor_proven: 16/20
- public_go_allowed: false
- app_go_allowed: false
- release_go_allowed: false
- goal_achieved: false

## Current Export Watch

| lane | export | repo exists | downloads exists |
| --- | --- | ---: | ---: |
| bgm | PART1_BGM_CHRONO_LISTENING_EXPORT.json | false | false |
| tts | PART1_TTS_20LINE_COMPARISON_EXPORT.json | false | false |
| mobile | PART1_MOBILE_TOSS_CAPTURE_EXPORT.json | false | false |
| manualFilled | PART1_MANUAL_EVIDENCE_FILLED.json | false | false |

## Runway

| order | lane | state | action | command |
| ---: | --- | --- | --- | --- |
| 1 | BGM_CONTEXT | unlocked | Open the BGM operator packet, listen through all 8 BGM rows, complete guarded fields, and download the BGM context export. | npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening |
| 2 | TTS_HUMAN_LISTENING | locked | Listen to all 20 locked TTS lines, require average 90+, critical defects 0, and owner decisions. | npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening |
| 3 | MOBILE_TOSS_PHYSICAL | locked | Run a real 360-430px phone or Toss-like WebView session with audio unlock, scroll, back, challenge, and asset hash proof. | npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture |
| 4 | MANUAL_FILLED_EVIDENCE | locked | Import the filled manual evidence only after BGM, TTS, and Mobile/Toss exports validate. | npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json |
| 5 | POST_MANUAL_FINAL_PROOF | locked | Run post-manual review, scorecard, final evidence closure, completion path, release manifest, and release freshness after real manual evidence passes. | npm run ops:part1:post-manual-gemini-review -- --execute && npm run qa:part1:post-manual-98 -- --require-ready && npm run qa:part1:950-scorecard && npm run qa:part1:final-evidence-closure && npm run qa:part1:completion-path |

## Hard Stops

- Do not create or edit operator exports without real operator action.
- Do not unlock TTS until BGM closeout validates a real BGM export.
- Do not unlock Mobile/Toss until TTS closeout validates real human listening evidence.
- Do not import filled evidence until BGM, TTS, and Mobile/Toss exports validate.
- Do not claim Public GO, app GO, release GO, or goal completion from conservative_total.

