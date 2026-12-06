# Part 1 970+ Evidence Strategy

- generated_at: 2026-07-14T06:45:03.904Z
- pass: true
- status: strategy_ready_real_evidence_pending
- release_evidence_score: 787/1000
- conservative_total: 954/1000
- release_gap_to_950: 163
- conservative_total_usage: product_value_tracking_not_release_readiness
- proven_items: 16/20
- projected_total_at_manual_floor: 979/1000
- projected_margin_over_970: 9
- public_go_allowed: false

## Why This Is An Assumption Problem

- Strict release evidence is 787/1000; the 954/1000 conservative_total is product-value tracking, not release readiness.
- The 950 target must be judged from release_evidence_score and 20/20 floor-proven items, not from conservative_total alone.
- BGM assets, mapping, distribution, and mixer controls are proven automatically, but that does not replace human TTS listening or physical mobile proof.
- A TTS console or export template is not a listener score; 950-14 stays pending until real 20-line listening evidence validates.
- Desktop CDP mobile checks are useful preflight, but they are not physical Toss/WebView evidence for 950-17.
- Post-manual review before manual evidence import would be circular and must not lift 950-05.
- Public GO and goal completion cannot come from total score math alone; 950-20 closes only after final evidence closure and completion path agree.

## Score Math

| item | current | lift | target | gate | action |
| --- | ---: | ---: | ---: | --- | --- |
| 950-14 | 40/50 | +8 | 48/50 | MANUAL-001 / MANUAL-002 | Run real 20-line TTS listening, average 90+, critical defects 0, and record accountable keep/promote/regen/waive decisions. |
| 950-17 | 47/50 | +1 | 48/50 | MANUAL-003 | Capture a real 360-430px physical mobile or Toss-like WebView session with audio unlock, back, scroll, and asset hash proof. |
| 950-05 | 40/50 | +8 | 48/50 | RELEASE-001 | Run post-manual AGY/Gemini/Director review after TTS and physical mobile evidence are imported. |
| 950-20 | 40/50 | +8 | 48/50 | GOAL-001 | Rerun scorecard, release freshness, final evidence closure, and completion path after all manual gates pass. |

## 10-Step 970+ Strategy

- 1. Refresh the single current-action cockpit: Start from the current-action cockpit so the operator sees one allowed next action: BGM context export. Do not jump straight to TTS, Mobile/Toss, manual import, or post-manual review.
- 2. BGM chronological context export: Open the BGM operator packet, listen through the 8 BGM slots in order, complete every guarded row, and download only the real operator-created BGM context export.
- 3. BGM closeout and next-action advance: Run the BGM closeout runner with explicit real-listening confirmation only after the browser export exists; the runner may advance the doctor to TTS but may not lift scores by itself.
- 4. Human TTS listening: Score 20 locked TTS rows by ear, require average 90+, zero critical defects, and concrete decision owner notes.
- 5. TTS closeout and filled-evidence update: Import and apply the TTS comparison export only through the guarded closeout runner after real listening validates; keep Public GO false.
- 6. Physical mobile or Toss-like capture: Run a real 360-430px phone/WebView session with manualCapture=1, audio unlock, scroll, back gesture, and visible challenge.
- 7. Mobile/Toss closeout and asset binding: Hash screenshot/video assets, bind the visible challenge proof, and import/apply the Mobile/Toss capture only through the guarded closeout runner.
- 8. Filled evidence import and fairness review: Import the filled manual evidence only after BGM, TTS, and Mobile/Toss exports are valid; this is where 950-05 can honestly move above floor.
- 9. Post-manual value review: Run AGY/Gemini/Director post-manual review only after real TTS and physical mobile evidence pass.
- 10. Prove release readiness and choose route: Rerun scorecard, doctor, release freshness, final evidence closure, and completion path; choose Toss app only if physical WebView proof passed, otherwise ship/test as web first.

## BGM, TTS, And Mobile Evidence Policy

- BGM system pass: true
- BGM track count: 8
- BGM listening console status: console_ready_waiting_for_operator_bgm_export
- TTS export status: waiting_for_operator_export
- BGM human notes are context, not proof: true
- TTS human listening required: true

## Toss / App Decision

- current recommendation: web_first_until_physical_toss_or_toss_like_proof_passes
- Toss candidate: true
- physical Toss proven: false
- app public go allowed: false

## No-Fabrication Guards

- Do not auto-fill human listening scores, TTS decisions, mobile scores, timestamps, owner fields, or asset hashes.
- Do not treat BGM system readiness as a substitute for human TTS listening or physical mobile proof.
- Do not replace the real mobile/Toss-like session with desktop Chrome or CDP evidence.
- Do not run post-manual value review as proof before manual evidence import passes.
- Do not set Public GO, app GO, or active-goal completion from projected 979 score math alone.
