# Part 1 970 Real Evidence Doctor

- generated_at: 2026-07-14T07:18:29.645Z
- status: real_evidence_pending
- current_total: 954/1000
- items_floor_proven: 16/20
- projected_total_at_manual_floor: 979/1000
- public_go_allowed: false
- real_goal_achieved: false

## Next Action

- id: create_bgm_context_export
- title: BGM 8-track context export
- command: `run npm run ops:part1:bgm-operator-open-packet, open docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html, run npm run qa:part1:bgm-operator-open-packet, then run npm run ops:part1:bgm-evidence-session, open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html, run npm run qa:part1:bgm-evidence-session, then open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, run npm run qa:part1:bgm-technical-preflight, open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, export/download PART1_BGM_CHRONO_LISTENING_EXPORT.json, then run npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening so the closeout runner checks default download candidates, imports the real export, audits it, and reruns the real evidence doctor, then npm run qa:part1:bgm-evidence-closeout`
- why: BGM is context-only, but the agreed 10-step order puts it before TTS scoring to catch mood/timing clashes.

## Remaining Lanes

| id | current | floor proven | blocker | next |
| --- | ---: | --- | --- | --- |
| 950-14 | 40/50 | false | real TTS listening export missing or invalid | npm run qa:part1:tts-human-listening-export |
| 950-17 | 47/50 | false | real physical Mobile/Toss-like export missing or invalid | npm run ops:part1:mobile-toss-evidence-closeout, then open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html, run real capture, bind hashed proof assets, then npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture. Use an explicit --input only after intentionally selecting an exact numbered browser download |
| 950-05 | 40/50 | false | post-manual value review must wait for imported real manual evidence | npm run qa:part1:post-manual-98 -- --require-ready |
| 950-20 | 40/50 | false | final closure/completion path still waiting for real evidence | npm run qa:part1:completion-path |

## Export Status

| export | status | present | ready | target |
| --- | --- | --- | --- | --- |
| BGM | console_ready_waiting_for_operator_bgm_export | false | false | docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json |
| TTS | waiting_for_operator_export | false | false | docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json |
| MOBILE_TOSS | waiting_for_operator_export | false | false | docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json |

## Command Ladder

1. Kickoff surface: `open docs/ops/PART1_970_MANUAL_EVIDENCE_KICKOFF.html`
2. BGM context: `npm run ops:part1:bgm-operator-open-packet, then open docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html, then npm run qa:part1:bgm-operator-open-packet, then npm run ops:part1:bgm-evidence-session, then open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html, then npm run qa:part1:bgm-evidence-session, then open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, then npm run qa:part1:bgm-technical-preflight, then open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, then npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening, then npm run qa:part1:bgm-evidence-closeout`
3. TTS evidence closeout: `npm run ops:part1:tts-evidence-closeout, then open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html, then npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening, which internally runs npm run ops:part1:import-tts-listening, npm run qa:part1:tts-human-listening-export, and npm run ops:part1:apply-tts-comparison when the real export is valid, then npm run qa:part1:tts-evidence-closeout`
4. Apply TTS fallback: `npm run ops:part1:apply-tts-comparison`
5. Asset hash: `npm run ops:part1:evidence-assets`
6. Asset bind: `npm run ops:part1:evidence-asset-proof-bind`
7. Mobile/Toss evidence closeout: `npm run ops:part1:mobile-toss-evidence-closeout, then open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html, then npm run ops:part1:evidence-assets, then npm run ops:part1:evidence-asset-proof-bind with the real asset/challenge transcript, then npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture, which internally runs npm run ops:part1:import-mobile-toss-capture, npm run qa:part1:mobile-toss-capture-export, and npm run ops:part1:apply-mobile-toss-capture when TTS and Mobile/Toss evidence are valid, then npm run qa:part1:mobile-toss-evidence-closeout`
8. Apply mobile: `npm run ops:part1:apply-mobile-toss-capture`
9. Import evidence: `npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`
10. Post-manual review: `npm run qa:part1:post-manual-98 -- --require-ready`
11. Scorecard: `npm run qa:part1:950-scorecard`
12. Completion: `npm run qa:part1:completion-path`
