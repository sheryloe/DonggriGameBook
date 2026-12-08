# Part 1 Manual Evidence Asset Proof Binder

- generated_at: 2026-08-12T22:15:47.985Z
- status: waiting_for_assets
- pass: true
- public_go_allowed: false
- manual_score_autofill_allowed: false
- writes_completed_proof_sidecars: false
- operator_input_required: true
- challenge_phrase: DGB-P1-31983E35192E8AF8
- manifest_asset_count: 0
- selected_asset: (none)
- sidecar_file: (none)

## Usage

- Default run is status-only and writes no proof sidecar.
- After a real operator visually inspects a screenshot/video, run this command with `--asset`, `--visible-text`, `--operator`, `--note`, and `--confirm-visual`.
- The visible text must contain the current challenge phrase exactly.
- Existing sidecars are not overwritten.
- This binder records an operator visual claim. It does not perform OCR/video validation and does not open Public GO.

## Example

```powershell
npm run ops:part1:evidence-asset-proof-bind -- --asset docs/ops/manual-evidence-assets/session.png --visible-text "DGB-P1-..." --operator "operator name" --note "Observed phrase on physical phone capture after real visual inspection." --confirm-visual
```

## Validation

- pass: true
- error: none
- warning: none
