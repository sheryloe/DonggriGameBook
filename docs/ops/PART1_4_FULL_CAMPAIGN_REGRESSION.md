# P1-P4 Full Campaign Regression

- automatic pass: true
- status: automatic_campaign_regression_passed_human_campaign_session_pending
- human long-session proof: false
- physical-device proof: false
- campaign 970 proof: false
- release GO: false

| Check | Pass | Detail |
| --- | --- | --- |
| CAMPAIGN-001 | true | ordered chapters 20/20 reach a boss and terminal |
| CAMPAIGN-002 | true | P1 relationships and P1/P2/P3 endings survive three Part boundaries |
| CAMPAIGN-003 | true | only allowlisted campaign state crosses Part boundaries |
| CAMPAIGN-004 | true | handoff application is target-guarded and idempotent |
| CAMPAIGN-005 | true | record/runtime JSON round trip and persistence source contract {"shared_runtime_v3":true,"lineage_migrated":true,"lineage_cloned":true,"p1_progress_persisted":true} |
| CAMPAIGN-006 | true | CH20 entry visits P1, P2, and P3 recall scenes before the verdict route |
| CAMPAIGN-007 | true | inherited=ch20_recall_p1_trusted_alive,ch20_recall_p2_witness_ferry,ch20_recall_p3_sacrifice; standalone paths remain exclusive |
| CAMPAIGN-008 | true | priority-based ending resolution 20/20 remains deterministic after save restore |
| CAMPAIGN-009 | true | CH20 recall source/build SVG hash parity 3/3 |
| CAMPAIGN-010 | true | P2-P4 structural fallback coverage 15/15; present/required BGM=0/24, SFX=18/18, Voice=6/40, scene Voice=0/12; production/listening remains a separate release gate |
| CAMPAIGN-011 | true | background pause and gesture-resume guards {"shared_visibility":true,"shared_gesture_resume":true,"p1_visibility":true,"p1_gesture_resume":true,"p1_pending_switch":true} |
| CAMPAIGN-012 | true | automatic QA, prototypes, and generated art remain unable to assert human proof or release GO |

| Part ending chapter | Deterministic endings |
| --- | ---: |
| CH05 | 5/5 |
| CH10 | 5/5 |
| CH15 | 5/5 |
| CH20 | 5/5 |

> Automatic coverage does not replace a human CH01-CH20 long session, listening review, or physical-device evidence.
