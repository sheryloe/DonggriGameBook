# P2-P4 Toss Human Evidence Readiness

- pass: true
- status: `template_ready_real_human_observation_pending`
- template only / autofill: `true / false`
- human observation / physical device / actual ad callback / save-restore: `false / false / false / false`
- score 950 / public GO / app GO / release GO: `false / false / false / false`
- human-evidence packet fingerprint: `7b818357b3ad2fd7b913851ab5566dadc7a9f8b5a69af7ba57469f05fdb8ef51`
- negative mutations: 10/10

## Part requirements

| Part | Source fingerprint | Blind sessions | Minimum/session | Routes | Device modes | Viewport | Device duration |
| --- | --- | ---: | ---: | ---: | --- | --- | ---: |
| P2 | `9b35be2eb8d78cb563f0afb9994ff6a54e15477e6930576cd0e52380479b044e` | 3 | 600s | 2 | web_pwa, toss_webview | 360-430px | 300s |
| P3 | `07ff482defa8ccf6c8ee6663aa5e303f4b5d435560bd6d7a4db2f7dda4c23363` | 3 | 600s | 2 | web_pwa, toss_webview | 360-430px | 300s |
| P4 | `2a23140795761eb07a8afac1a03051790656e84e59a4af9ed70b67a01680ce41` | 3 | 900s | 2 | web_pwa, toss_webview | 360-430px | 300s |

## Readiness checks

| Check | Pass | Detail |
| --- | --- | --- |
| TOSS-HUMAN-READY-001 | true | template binds the exact P2/P3/P4 completion-seal fingerprints and current human-evidence packet fingerprint |
| TOSS-HUMAN-READY-002 | true | persisted blank template exactly matches the deterministic no-autofill contract |
| TOSS-HUMAN-READY-003 | true | P2/P3 require three 10-minute blind sessions; P4 requires three 15-minute sessions; every Part requires two routes |
| TOSS-HUMAN-READY-004 | true | nine independent blind-session slots are present and empty |
| TOSS-HUMAN-READY-005 | true | each Part has empty Web/PWA and Toss WebView physical-device slots at 360-430px and five minutes minimum |
| TOSS-HUMAN-READY-006 | true | bottom-rail SDK callbacks and critical-screen blackout require actual observation; both remain empty |
| TOSS-HUMAN-READY-007 | true | SaveV2 save/restore slots exist and remain unobserved |
| TOSS-HUMAN-READY-008 | true | evidence IDs are hash-bound, signatures are external-only, and autofill is forbidden |
| TOSS-HUMAN-READY-009 | true | an in-memory validator-only fixture proves the completed-candidate contract without persisting synthetic evidence |
| TOSS-HUMAN-READY-010 | true | negative mutations 10/10 |
| TOSS-HUMAN-READY-011 | true | all observations, signatures, scores, proof, and GO remain false/null/empty |

## Negative mutations

| Mutation | Expected code | Caught |
| --- | --- | --- |
| duplicate_participant | duplicate_or_invalid_participant | true |
| short_session | blind_session_too_short | true |
| single_route | single_route_only | true |
| fake_device | fake_or_unidentified_device | true |
| false_ad_callback | false_ad_callback | true |
| false_go | false_go_or_proof | true |
| stale_source_fingerprint | source_fingerprint_mismatch | true |
| evidence_id_hash_mismatch | evidence_id_hash_rule_mismatch | true |
| missing_save_restore | save_restore_not_proven | true |
| autofill_template | blank_template_drift | true |

This packet is a blank preparation contract. It is not human evidence and cannot change a score, seal, bundle, or GO state.

