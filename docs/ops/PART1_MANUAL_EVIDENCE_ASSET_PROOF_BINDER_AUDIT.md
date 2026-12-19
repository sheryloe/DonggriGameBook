# Part 1 Manual Evidence Asset Proof Binder Audit

- generated_at: 2026-08-12T22:15:48.145Z
- pass: true
- status: waiting_for_assets
- public_go_allowed: false
- self_test_missing_confirm: false
- self_test_missing_phrase: false
- self_test_false_go: false
- expected_self_test_rejected: null

| id | status | requirement | evidence |
| --- | --- | --- | --- |
| BINDER-001 | pass | Asset proof binder must use the fixed schema. | schema=donggrol.part1.manual_evidence_asset_proof_binder.v1 |
| BINDER-002 | pass | Asset proof binder must never open Public GO or permit manual score autofill. | public_go_allowed=false, manual_score_autofill_allowed=false |
| BINDER-003 | pass | Status must be one of the explicit binder states and must carry validation. | status=waiting_for_assets, validation_pass=true |
| BINDER-004 | pass | Default waiting mode must not write completed proof sidecars. | status=waiting_for_assets, write_requested=false, writes=false, claimWritten=false |
| BINDER-005 | pass | Any ready/written sidecar state must require explicit operator input and a selected asset sidecar path. | status=waiting_for_assets, selected=, sidecar=, validation=true, errors=0 |
| BINDER-006 | pass | Binder must point at the current challenge and asset manifest artifacts. | challenge=docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json, manifest=docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json |
| BINDER-007 | pass | Invalid operator input must not pass as ready or written proof. | status=waiting_for_assets, report_pass=true, validation=true, errors= |
