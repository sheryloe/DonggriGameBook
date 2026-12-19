# Part 1 Manual Evidence Asset Proof Template Audit

- generated_at: 2026-08-12T22:15:47.635Z
- pass: true
- status: waiting_for_assets
- asset_count: 0
- template_count: 0
- public_go_allowed: false
- self_test_autofilled_proof: false
- self_test_false_go: false
- expected_self_test_rejected: null

| id | status | requirement | evidence |
| --- | --- | --- | --- |
| PROOF-TEMPLATE-001 | pass | Proof-template pack must use the fixed schema. | schema=donggrol.part1.manual_evidence_asset_proof_templates.v1 |
| PROOF-TEMPLATE-002 | pass | Proof-template pack must never open Public GO or autofill manual scores/proofs. | public_go_allowed=false, manual_score_autofill_allowed=false, writes_completed_proof_sidecars=false |
| PROOF-TEMPLATE-003 | pass | Waiting/templates status must match current asset count. | status=waiting_for_assets, asset_count=0, template_count=0, targets=0, templates=0 |
| PROOF-TEMPLATE-004 | pass | Each proof template must remain template_only and must keep visual acknowledgement fields false/blank. | badSchemas=0, autofilledTemplates=0 |
| PROOF-TEMPLATE-005 | pass | Each proof template must point to a target .proof.json sidecar and valid asset SHA-256. | badTargets=0, badHashes=0 |
| PROOF-TEMPLATE-006 | pass | Each proof template must carry the current challenge phrase/hash for comparison without placing it in transcript fields. | challenge=DGB-P1-31983E35192E8AF8, challengeDrift=0, autofilledTemplates=0 |
