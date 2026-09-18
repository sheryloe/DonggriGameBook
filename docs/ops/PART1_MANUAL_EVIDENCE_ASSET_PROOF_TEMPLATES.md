# Part 1 Manual Evidence Asset Proof Templates

- generated_at: 2026-08-12T22:15:47.491Z
- status: waiting_for_assets
- public_go_allowed: false
- manual_score_autofill_allowed: false
- writes_completed_proof_sidecars: false
- current_challenge_phrase: DGB-P1-31983E35192E8AF8
- asset_count: 0
- template_count: 0

## Rule

- This artifact is a template pack only. It does not prove that a phrase is visible.
- A real operator must inspect the screenshot/video, then create the target `<asset>.proof.json` manually.
- To avoid JSON formatting mistakes after real visual inspection, prefer `npm run ops:part1:evidence-asset-proof-bind -- --asset <asset> --visible-text <transcript> --operator <name> --note <note> --confirm-visual`.
- The template intentionally keeps `challenge_phrase_visible=false`, `operator_visual_ack=false`, and transcript fields blank.

## Waiting For Assets

- Put real screenshot/video files under `docs/ops/manual-evidence-assets/`, then run `npm run ops:part1:evidence-assets` and this command again.
