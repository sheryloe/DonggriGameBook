# Wave 11 Unified Toss / CampaignSaveV2 Audit

> Historical result from 2026-07-28 before APR-021 image acceptance. The current source MediaPack is newer than this bundle, so this PASS must not be used as current bundle evidence. Rebuild and post-bundle audit remain deferred until Part completion.

- Result: **PASS**
- Contract checks: 18/18
- Mutation detections: 6/6
- Bundle: 62,600,707 bytes / 94,371,840 bytes
- Release GO: false
- Human physical-device evidence: false

## Checks

- PASS part_catalog_valid: single app, ordered P1-P4
- PASS campaign_save_template_valid: public V2 template
- PASS media_pack_valid: 3 assets
- PASS media_pack_files_hash_bound: 3/3
- PASS canary_review_boundary: runtime override bound; technical passed; human approval false; fallback expires on human approval
- PASS initial_unlock_only_p1: P1
- PASS sequential_unlock_P1: P1,P2
- PASS sequential_unlock_P2: P1,P2,P3
- PASS sequential_unlock_P3: P1,P2,P3,P4
- PASS sequential_unlock_P4: P1,P2,P3,P4
- PASS p4_ending_preserved: P4_END_LAST_RECEIVER
- PASS handoff_v1_migrates_to_p4: P4
- PASS runtime_v3_migrates_sequentially: P1,P2
- PASS corrupt_active_restores_last_valid: last_valid_v2
- PASS unified_toss_bundle_complete: 8/8
- PASS bundle_under_90_mib: 62600707 bytes
- PASS one_toss_app_identity: donggrolgamebook
- PASS browser_back_contract: shell closes active Part through history and sandbox dev resolves selected Part plus runtime content

## Mutation gates

- DETECTED reject_nonsequential_completion: P2 cannot complete before P1
- DETECTED reject_false_unlock: P2 locked before P1 completion
- DETECTED reject_secret_lineage: unknown lineage key fails closed
- DETECTED reject_unknown_p4_ending: P1,P2,P3
- DETECTED reject_duplicate_or_misordered_catalog: four exact ordered Part IDs required
- DETECTED reject_agent_authored_media_release: release_ready must remain false

## Remaining gates

- Apps-in-Toss console appName ownership verification
- sandbox and QR physical-device Back/audio/storage/lifecycle evidence
- streamed media-pack production binding and real-person review
