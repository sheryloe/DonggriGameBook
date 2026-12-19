# Part 1 Mobile/Toss Capture Console

- generated_at: 2026-09-02T03:42:10.072Z
- challenge_phrase: `DGB-P1-B984E97145B90D1B`
- challenge_source_hash: `b984e97145b90d1b0673d7f8f03551813791a12d1c7e0d9e8a8158b04b1adb0d`
- primary_capture_url: http://192.168.219.105:5173/?manualCapture=1
- target_export_path: `docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json`
- target_filled_evidence_path: `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`
- asset_manifest: `docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json`
- asset_count: 0
- template_only: true
- use_as_proof: false
- ready_for_manual_import: false
- physical_toss_proven: false
- public_go_allowed: false
- manual_score_autofill_allowed: false
- writes_filled_evidence: false
- writes_asset_sidecar: false

## Capture URLs

- http://localhost:5173/?manualCapture=1
- http://192.168.219.105:5173/?manualCapture=1
- http://172.26.64.1:5173/?manualCapture=1

## Blank Default Fields

| field | default |
| --- | --- |
| operator | (blank) |
| device_model | (blank) |
| os_browser | (blank) |
| webview_shell | (blank) |
| viewport_width |  |
| test_started_at | (blank) |
| audio_unlock_observed_at | (blank) |
| first_three_minute_completed_at | (blank) |
| first_three_minute_score |  |
| back_behavior_result | pending |
| scroll_result | pending |
| audio_unlock_result | pending |
| challenge_phrase_visible | false |
| operator_visual_ack | false |
| visible_text_transcript | (blank) |
| evidence_asset_file | (blank) |
| screenshot_sha256 | (blank) |
| video_sha256 | (blank) |
| touch_response_notes | (blank) |
| first_three_minute_notes | (blank) |
| notes | (blank) |
| public_test_decision | pending |

## Operator Rules

- Start the dev server with npm run dev:part1 -- --host 0.0.0.0 before opening the capture URL on a physical phone.
- Use the capture URL with manualCapture=1 so the current challenge phrase is visible on the actual game screen.
- Use an accountable operator identity; placeholder names such as self-test, test, anonymous, sample, or role-only labels are rejected.
- Do not enter a first-three-minute score until the physical session has run for at least 180 seconds.
- Record viewport width, audio unlock, back behavior, scroll behavior, and three distinct substantive notes from the physical device only.
- Each note must be at least 24 characters and 5 words, not generic or copied, and must mention physical mobile/Toss observation substance such as tap, touch, back, scroll, audio unlock, viewport, challenge, screenshot, video, WebView, or hash binding.
- Near-duplicate notes that only change order words, row labels, or tiny suffixes are rejected.
- After saving screenshot/video assets, run npm run ops:part1:evidence-assets and bind proof with the existing asset proof binder.
- After downloading PART1_MOBILE_TOSS_CAPTURE_EXPORT.json, run npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture so the closeout runner checks default download candidates, imports the real export, audits it, applies safe fields, and reruns the doctor.
- Use an explicit --input on the closeout runner only after intentionally selecting an exact numbered browser download.
- This console exports an operator draft only. It does not write repo files, proof sidecars, filled evidence, or Public GO.
