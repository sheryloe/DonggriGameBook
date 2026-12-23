# Toss-First Release Contract Audit

- approval/task: APR-026 / T-111
- pass: true
- surface event: `donggrol:toss-surface-state`
- surface schema: `donggrol.toss_surface_state.v1`
- release schema: `donggrol.toss_release_manifest.v1`
- allowed Parts now: none
- staged AIT eligible: false
- release GO: NO_GO
- human/device proof: false / false for all Parts

## Current Part guards

| Part | Seal | Release score | Rows 48+ | Human | Device | Included |
| --- | --- | ---: | ---: | --- | --- | --- |
| P1 | draft | 787 | 16/20 | false | false | false |
| P2 | draft | 0 | 0/20 | false | false | false |
| P3 | draft | 0 | 0/20 | false | false | false |
| P4 | draft | 0 | 0/20 | false | false | false |

## Contract checks

| Check | Pass | Detail |
| --- | --- | --- |
| TOSS-REL-001 | true | event=donggrol:toss-surface-state; schema=donggrol.toss_surface_state.v1 |
| TOSS-REL-002 | true | missing, forged-name, loading/cutscene/combat/event-blackout/modal, and ineligible-screen states default to ad_eligible=false |
| TOSS-REL-003 | true | schema=donggrol.toss_release_manifest.v1; semanticErrors=0 |
| TOSS-REL-004 | true | rows=20; maximum=1000; floor=48; rubricSha256=9f1d73bae50503b7627493b75c6db0633aac036763cd65d4cbf439f2b0154884 |
| TOSS-REL-005 | true | unsealed/direct-link Parts are redirected to the locked catalog |
| TOSS-REL-006 | true | current human and physical-device proof remains false and empty |
| TOSS-REL-007 | true | ad state cannot add score/GO and unsupported/no-fill/failure leaves gameplay independent |
| TOSS-REL-008 | true | no staged AIT or campaign-final GO exists before sealed prefix and campaign 970 |
| TOSS-REL-009 | true | negativeMutations=9/9 |
| TOSS-REL-010 | true | Part seal, source-set, and asset-closure hashes are bound with SHA-256 |

## Negative mutations

| Mutation | Caught |
| --- | --- |
| false_release_score | true |
| forged_human_proof | true |
| forged_physical_device_proof | true |
| direct_link_unsealed_part | true |
| test_id_in_release | true |
| missing_production_id | true |
| ad_derived_score_and_go | true |
| premature_staged_ait | true |
| campaign_final_before_four_seals_and_970 | true |

