# Part 1 950 Manual Session Packet

- generated_at: 2026-07-13T22:34:07.456Z
- pass: true
- status_headline: RELEASE BLOCKED: 4 manual evidence lanes pending (950-05, 950-14, 950-17, 950-20)
- release_evidence_score: 787/1000
- conservative_total: 954/1000 (product_value_tracking_not_release_readiness)
- items_floor_proven: 16/20
- all_items_48_plus_proven: false
- ready_to_execute_manual_session: true
- ready_for_public_go: false
- public_go_allowed: false

## Why The Goal Is Not Closed

- The automatic game/runtime side is already above the 950 total target, but four manual-only items are not floor-proven.
- 950-14 needs real human TTS listening scores and a real TTS decision record.
- 950-17 needs a physical 360-430px mobile or Toss-like WebView session, not desktop-only CDP proof.
- 950-05 can only be reviewed after the real manual evidence is imported.
- 950-20 can only close after the scorecard, release freshness, final evidence closure, and completion path agree.

## Ten-Step Closeout Strategy

- 1. Refresh the TTS comparison packet, Manual GO Kit, manual evidence packet, filled evidence template, and this 950 manual session packet.
- 2. Open the workbench, TTS comparison packet, listening template, filled evidence template, and mobile checklist.
- 3. Human-listen all 20 locked TTS lines and enter real scores.
- 4. Record keep/promote/regenerate/waive decision and owner notes for every TTS row.
- 5. Open the Mobile/Toss capture console, then run the physical phone or Toss-like WebView first-3-minute session with the in-game manual capture overlay enabled via manualCapture=1.
- 6. Hash screenshot/video evidence assets and link them to the filled manual evidence file.
- 7. Import the filled manual evidence and rerun public gates.
- 8. Run post-manual Gemini/Director review only after manual gates pass.
- 9. Rerun the 950 scorecard and require 20/20 floor-proven items.
- 10. Rerun final evidence closure and completion path before any GO or Toss packaging decision.

## Operator Phases

| phase | items | gates | status | target |
| --- | --- | --- | --- | ---: |
| SESSION-01-TTS | 950-14 | MANUAL-001, MANUAL-002 | pending_manual | 48/50 |
| SESSION-02-MOBILE | 950-17 | MANUAL-003 | pending_manual | 48/50 |
| SESSION-03-REVIEW | 950-05 | RELEASE-001 | pending_manual_review | 48/50 |
| SESSION-04-FINAL | 950-20 | GOAL-001 | pending_final_chain | 48/50 |

## Open First

- Manual session packet: `docs/ops/PART1_950_MANUAL_SESSION_PACKET.html`
- Manual GO Kit: `docs/ops/PART1_MANUAL_GO_KIT.html`
- Manual session challenge: `docs/ops/PART1_MANUAL_SESSION_CHALLENGE.md`
- Manual capture overlay data: `docs/ops/PART1_MANUAL_CAPTURE_OVERLAY_DATA.md`
- Mobile/Toss capture console: `docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html`
- Mobile/Toss capture export audit: `docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.md`
- Mobile/Toss capture apply audit: `docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.md`
- Manual evidence workbench: `docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html`
- TTS comparison packet: `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html`
- TTS listening console: `docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html`
- Manual public test checklist: `docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md`

## Exact Run Order

- 1. refresh TTS comparison packet: `npm run ops:part1:tts-comparison`
- 2. audit TTS comparison packet: `npm run qa:part1:tts-comparison`
- 3. refresh manual evidence packet: `npm run ops:part1:evidence-packet`
- 4. audit manual evidence packet: `npm run qa:part1:evidence-packet`
- 5. refresh manual session challenge: `npm run ops:part1:manual-session-challenge`
- 6. audit manual session challenge: `npm run qa:part1:manual-session-challenge`
- 7. refresh in-game manual capture overlay: `npm run ops:part1:manual-capture-overlay`
- 8. audit in-game manual capture overlay: `npm run qa:part1:manual-capture-overlay`
- 9. refresh Mobile/Toss capture console: `npm run ops:part1:mobile-toss-capture-console`
- 10. audit Mobile/Toss capture console: `npm run qa:part1:mobile-toss-capture-console`
- 11. reject unsafe Mobile/Toss capture console states: `npm run qa:part1:mobile-toss-capture-console-negative`
- 12. audit Mobile/Toss capture export handoff: `npm run qa:part1:mobile-toss-capture-export`
- 13. reject unsafe Mobile/Toss capture exports: `npm run qa:part1:mobile-toss-capture-export-negative`
- 14. refresh filled manual evidence template: `npm run ops:part1:manual-filled-template`
- 15. audit filled manual evidence template: `npm run qa:part1:manual-filled-template`
- 16. refresh TTS comparison export template: `npm run ops:part1:tts-export-template`
- 17. audit TTS comparison export template: `npm run qa:part1:tts-export-template`
- 18. refresh TTS listening console: `npm run ops:part1:tts-listening-console`
- 19. audit TTS listening console: `npm run qa:part1:tts-listening-console`
- 20. reject unsafe TTS listening console states: `npm run qa:part1:tts-listening-console-negative`
- 21. audit TTS human listening export without score substitution: `npm run qa:part1:tts-human-listening-export`
- 22. apply Mobile/Toss capture export after TTS filled evidence is ready: `npm run ops:part1:apply-mobile-toss-capture`
- 23. audit guarded Mobile/Toss capture apply handoff: `npm run qa:part1:mobile-toss-capture-apply`
- 24. reject unsafe Mobile/Toss capture apply states: `npm run qa:part1:mobile-toss-capture-apply-negative`
- 25. refresh manual kit: `npm run ops:part1:manual-go-kit`
- 26. audit manual kit: `npm run qa:part1:manual-go-kit`
- 27. fill human TTS evidence: `docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html`
- 28. run physical mobile session: `npm run dev:part1 -- --host 0.0.0.0`
- 29. hash evidence assets: `npm run ops:part1:evidence-assets`
- 30. run manual evidence doctor before import: `npm run ops:part1:manual-evidence-doctor`
- 31. audit manual evidence doctor before import: `npm run qa:part1:manual-evidence-doctor`
- 32. import real manual evidence: `npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`
- 33. verify public gates remain honest: `npm run qa:part1:gates`
- 34. post-manual review: `npm run ops:part1:post-manual-gemini-review -- --execute`
- 35. verify post-manual 98+: `npm run qa:part1:post-manual-98 -- --require-ready`
- 36. verify all 20 scorecard items: `npm run qa:part1:950-scorecard`
- 37. final evidence closure: `npm run qa:part1:final-evidence-closure`
- 38. completion path: `npm run qa:part1:completion-path`

## Phase Details

### SESSION-01-TTS Human TTS listening and decision closure

- status: pending_manual
- gates: MANUAL-001, MANUAL-002
- checklist:
  - [ ] Open the manual evidence workbench and the TTS comparison packet side by side.
  - [ ] Open the TTS listening console and play runtime and Chatterbox audio controls for all 20 rows.
  - [ ] Listen to all 20 locked lines by ear; do not use script-generated scores.
  - [ ] Enter 20/20 human listening scores with average >= 90 and critical defects = 0.
  - [ ] Choose keep_runtime, promote_chatterbox, regen_needed, or waive for every line.
  - [ ] Add owner notes for every regen_needed or waive decision before import.
- fail stop:
  - Stop if any line is not scored by a real listener.
  - Stop if the average is below 90 or a critical defect exists.
  - Stop if a regen_needed or waive row has no accountable owner note.

### SESSION-02-MOBILE Physical mobile or Toss-like WebView proof

- status: pending_manual
- gates: MANUAL-003
- checklist:
  - [ ] Start the dev server and open http://192.168.219.108:5173/ on a physical phone.
  - [ ] Confirm the viewport is between 360 and 430px.
  - [ ] Play the first 3 minutes by hand and record firstThreeScore >= 90.
  - [ ] Confirm scroll, back gesture, and audio unlock after a real device tap.
  - [ ] Record timestamp and screenshot/video SHA-256 through the asset manifest.
  - [ ] Apply the Mobile/Toss capture export only through the guarded apply command after TTS filled evidence is ready.
- fail stop:
  - Stop if the proof comes only from desktop Chrome or CDP.
  - Stop if the viewport is outside 360-430px.
  - Stop if audio unlock, scroll, or back behavior cannot be observed on the physical device.

### SESSION-03-REVIEW Post-manual fairness and trust review

- status: pending_manual_review
- gates: RELEASE-001
- checklist:
  - [ ] Run this only after MANUAL-001, MANUAL-002, and MANUAL-003 are imported.
  - [ ] Generate the post-manual review packet from current manual evidence.
  - [ ] Run the post-manual Gemini/Director review with the current fingerprint.
  - [ ] Require all post-manual lenses to be 98+ with no P1 or required follow-up.
- fail stop:
  - Stop if manual evidence is still pending.
  - Stop if the review fingerprint does not match the current manual evidence.
  - Stop if any P1 finding or required follow-up remains.

### SESSION-04-FINAL Final 20-item and goal chain closure

- status: pending_final_chain
- gates: GOAL-001
- checklist:
  - [ ] Rerun the 950 scorecard after manual and post-manual review evidence pass.
  - [ ] Require 20/20 scorecard items to be floor-proven at 48/50 or higher.
  - [ ] Rerun final evidence closure and completion path after the scorecard is current.
  - [ ] Declare completion only when scorecard, final closure, and completion path all agree.
- fail stop:
  - Stop if scorecard floor-proven count is below 20/20.
  - Stop if final evidence closure still says completion_proven=false or goal_achieved=false.
  - Stop if release freshness or evidence order is stale.

## No-Fabrication Guards

- Do not auto-fill human TTS listening scores or firstThreeScore.
- Do not replace the physical mobile/Toss-like WebView session with desktop Chrome or CDP evidence.
- Do not run or accept post-manual review before MANUAL-001, MANUAL-002, and MANUAL-003 are imported as real evidence.
- Do not set Public GO true until 20/20 scorecard items are floor-proven and final closure plus completion path agree.
- Do not mark the active goal complete from conservative total alone.
