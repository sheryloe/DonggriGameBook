# Part 1 970 Manual Evidence Kickoff

- generated_at: 2026-07-13T19:07:03.702Z
- status: kickoff_ready_real_evidence_pending
- current_total: 954/1000
- projected_total_at_manual_floor: 979/1000
- public_go_allowed: false
- app_go_allowed: false
- manual_score_autofill_allowed: false

## Remaining Manual Lanes

| id | current | target | artifact | action |
| --- | ---: | ---: | --- | --- |
| 950-14 | 40/50 | 48/50 | docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json | Run real 20-line TTS listening, average 90+, critical defects 0, and record accountable keep/promote/regen/waive decisions. |
| 950-17 | 47/50 | 48/50 | docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json | Capture a real 360-430px physical mobile or Toss-like WebView session with audio unlock, back, scroll, and asset hash proof. |
| 950-05 | 40/50 | 48/50 | docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json | Run post-manual AGY/Gemini/Director review after TTS and physical mobile evidence are imported. |
| 950-20 | 40/50 | 48/50 | docs/ops/PART1_COMPLETION_PATH_AUDIT.json | Rerun scorecard, release freshness, final evidence closure, and completion path after all manual gates pass. |

## Open And Export

| lane | open | target export | validate | status |
| --- | --- | --- | --- | --- |
| BGM | docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html | docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json | `npm run qa:part1:bgm-listening-console` | console_ready_waiting_for_operator_bgm_export |
| TTS | docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html | docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json | `npm run qa:part1:tts-human-listening-export` | waiting_for_operator_export |
| MOBILE_TOSS | docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html | docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json | `npm run qa:part1:mobile-toss-capture-export` | waiting_for_operator_export |

## Command Order

1. validate BGM context export: `npm run qa:part1:bgm-listening-console`
2. validate TTS human export: `npm run qa:part1:tts-human-listening-export`
3. apply validated TTS: `npm run ops:part1:apply-tts-comparison`
4. validate Mobile/Toss export: `npm run qa:part1:mobile-toss-capture-export`
5. hash captured assets: `npm run ops:part1:evidence-assets`
6. bind captured asset proof: `npm run ops:part1:evidence-asset-proof-bind`
7. apply Mobile/Toss export: `npm run ops:part1:apply-mobile-toss-capture`
8. import filled evidence: `npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`
9. post-manual review: `npm run qa:part1:post-manual-98 -- --require-ready`
10. prove all scorecard items: `npm run qa:part1:950-scorecard`
11. close release candidate: `npm run qa:part1:release-candidate`
12. verify completion path: `npm run qa:part1:completion-path`

## No-Fabrication Boundary

- Do not score BGM/TTS/mobile fields without operator-entered evidence.
- Do not treat BGM context as TTS or physical mobile proof.
- Do not set Public GO, app GO, or goal completion from this kickoff pack.
- Do not import filled evidence until TTS and Mobile/Toss exports validate.
- Do not run post-manual value review as proof before import passes.
