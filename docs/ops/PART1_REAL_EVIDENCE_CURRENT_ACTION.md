# Part 1 Real Evidence Current Action

- generated_at: 2026-07-14T07:21:28.314Z
- status: current_action_ready_real_evidence_pending
- pass: true
- release_evidence_score: 787/1000
- conservative_total: 954/1000
- items_floor_proven: 16/20
- all_items_48_plus_proven: false
- current_action: STEP-01 BGM context export
- open_artifact: `docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html`
- public_go_allowed: false
- release_go_allowed: false

## Do This Now

1. `npm run ops:part1:bgm-operator-open-packet`
2. `npm run qa:part1:bgm-operator-open-packet`
3. `open docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html`
4. `npm run ops:part1:bgm-evidence-session`
5. `open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html`
6. `npm run qa:part1:bgm-evidence-session`
7. `open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html`
8. `download PART1_BGM_CHRONO_LISTENING_EXPORT.json after real listening`
9. `npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening`
10. `npm run qa:part1:bgm-evidence-closeout`

Guard: BGM is context-only and does not lift TTS/Mobile/manual scores by itself.

## Runner Status

| lane | status | ready | present |
| --- | --- | --- | --- |
| BGM | waiting_for_operator_download | false | false |
| TTS | waiting_for_bgm_context | false | false |
| MOBILE_TOSS | waiting_for_tts_filled_evidence | false | false |

## Remaining Score Items

- 950-05: 40/50, pending_manual - Fairness and trust parity
- 950-14: 40/50, pending_manual - TTS human listening readiness
- 950-17: 47/50, pending_manual - Toss/WebView back behavior
- 950-20: 40/50, pending_manual - Release evidence and no-false-GO boundary

## Hard Stops

- Do not claim all-items 48+/50 until scorecard all_items_48_plus_proven is true.
- Do not treat conservative_total as release readiness.
- Do not create BGM/TTS/Mobile operator exports without real operator action.
- Do not create proof sidecars without real visual inspection.
- Do not mark Public GO, app GO, release GO, or goal completion from this board.
