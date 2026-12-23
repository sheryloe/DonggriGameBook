# P1 Toss Three-Stage Audit

- Task: `T-110`
- Automatic status: `automatic_authored_contract_passed_human_timing_and_play_pending`
- First meaningful choice target: <= 60 seconds
- Measured human timing: **not measured**
- Human evidence / score uplift / release GO: **false / false / false**

## Chapter proxy

The automatic gate proves only a short authored path: at most 10 reveal units, at most one bridge combat, and at least two choices at the target event. It does not prove real elapsed time.

| Chapter | Entry-to-choice path | Reveal units | Bridge combats | Receipt choices | Observed seconds |
|---|---|---:|---:|---:|---|
| CH01 | EV_CH01_BRIEFING → EV_CH01_APPROACH | 4 | 0 | 9 | 미측정 |
| CH02 | EV_CH02_ENTRY → EV_CH02_FLOOD_AMBUSH → EV_CH02_MARKET_SWEEP | 8 | 1 | 11 | 미측정 |
| CH03 | EV_CH03_ENTRY → EV_CH03_BASEMENT_MEET | 4 | 0 | 14 | 미측정 |
| CH04 | EV_CH04_ENTRY → EV_CH04_TUNNEL_AMBUSH → EV_CH04_COLD_ALLOC | 8 | 1 | 9 | 미측정 |
| CH05 | EV_CH05_ENTRY → EV_CH05_RAMP_SWARM → EV_CH05_LOBBY_MAPPING | 8 | 1 | 12 | 미측정 |

## Toss bottom-banner boundary

Placement is bottom banner only. Hook, meaningful choice, combat, payoff, and ending critical spans are banner-ineligible; no-fill or SDK failure must continue adless. Runtime SDK integration is outside T-110.

## Automatic checks

| Check | Result | Detail |
|---|---|---|
| CH01_identity_hash | PASS | expected=b3ac65800d976cb6f325e39bf88b5857878d4540d16db9c7087894ac01bdafd6 actual=b3ac65800d976cb6f325e39bf88b5857878d4540d16db9c7087894ac01bdafd6 |
| CH01_gameplay_hash | PASS | expected=7f4355d9d96dccfbb8f006da5a4b5599bbc240ea50cd754ee375b612fe923a6a actual=7f4355d9d96dccfbb8f006da5a4b5599bbc240ea50cd754ee375b612fe923a6a |
| CH01_stage_contract | PASS | beats=hook->decision->payoff scenes=EV_CH01_APPROACH->EV_CH01_ARCHIVE_DECISION->EV_CH01_EXTRACTION |
| CH01_first_choice_authored_proxy | PASS | path=EV_CH01_BRIEFING->EV_CH01_APPROACH choices=2 reveal_units=4 bridge_combats=0 |
| CH01_receipt_metadata | PASS | complete_receipts=9 |
| CH01_natural_korean_guard | PASS | known machine-copy patterns absent |
| CH01_numeric_effect_visibility | PASS | all numeric choice effects are visible in authored receipts |
| CH01_named_numeric_payoff | PASS | missing_carry=none missing_payoff=none |
| CH01_critical_ad_windows | PASS | bottom-banner-blackout-windows=3 |
| CH02_identity_hash | PASS | expected=ef76daa499e12bd02118a96db1cbcf76b6afa26439a085a27b1318c621ca05af actual=ef76daa499e12bd02118a96db1cbcf76b6afa26439a085a27b1318c621ca05af |
| CH02_gameplay_hash | PASS | expected=9725aa5da76b7e50abb24d9884b281ea926e76803817509657153e34c18a3f12 actual=9725aa5da76b7e50abb24d9884b281ea926e76803817509657153e34c18a3f12 |
| CH02_stage_contract | PASS | beats=hook->decision->payoff scenes=EV_CH02_MARKET_SWEEP->EV_CH02_BLACKMARKET->EV_CH02_EXTRACTION |
| CH02_first_choice_authored_proxy | PASS | path=EV_CH02_ENTRY->EV_CH02_FLOOD_AMBUSH->EV_CH02_MARKET_SWEEP choices=2 reveal_units=8 bridge_combats=1 |
| CH02_receipt_metadata | PASS | complete_receipts=11 |
| CH02_natural_korean_guard | PASS | known machine-copy patterns absent |
| CH02_numeric_effect_visibility | PASS | all numeric choice effects are visible in authored receipts |
| CH02_named_numeric_payoff | PASS | missing_carry=none missing_payoff=none |
| CH02_critical_ad_windows | PASS | bottom-banner-blackout-windows=3 |
| CH03_identity_hash | PASS | expected=522431f2343ad149d44e65709adfe932a8dc045a73fe7c6de7bb39e94ac809c0 actual=522431f2343ad149d44e65709adfe932a8dc045a73fe7c6de7bb39e94ac809c0 |
| CH03_gameplay_hash | PASS | expected=f1895cfb3cd3d72233ad88b6daf93721d2445d6510b412d2d192068dd2a9fe00 actual=f1895cfb3cd3d72233ad88b6daf93721d2445d6510b412d2d192068dd2a9fe00 |
| CH03_stage_contract | PASS | beats=hook->decision->payoff scenes=EV_CH03_BASEMENT_MEET->EV_CH03_POWER_ROUTING->EV_CH03_EXTRACTION |
| CH03_first_choice_authored_proxy | PASS | path=EV_CH03_ENTRY->EV_CH03_BASEMENT_MEET choices=2 reveal_units=4 bridge_combats=0 |
| CH03_receipt_metadata | PASS | complete_receipts=14 |
| CH03_natural_korean_guard | PASS | known machine-copy patterns absent |
| CH03_numeric_effect_visibility | PASS | all numeric choice effects are visible in authored receipts |
| CH03_named_numeric_payoff | PASS | missing_carry=none missing_payoff=none |
| CH03_critical_ad_windows | PASS | bottom-banner-blackout-windows=3 |
| CH04_identity_hash | PASS | expected=b0f8b1613d6f8afc464e9bcf8f2f8da16138c6ee6bd1d8c8ea273de602d961c2 actual=b0f8b1613d6f8afc464e9bcf8f2f8da16138c6ee6bd1d8c8ea273de602d961c2 |
| CH04_gameplay_hash | PASS | expected=493bcd0ed85a155c4a10c0a0e32f71c700912f858a184d82bfe5b177d7ea810e actual=493bcd0ed85a155c4a10c0a0e32f71c700912f858a184d82bfe5b177d7ea810e |
| CH04_stage_contract | PASS | beats=hook->decision->payoff scenes=EV_CH04_COLD_ALLOC->EV_CH04_LINE_DECISION->EV_CH04_EXTRACTION |
| CH04_first_choice_authored_proxy | PASS | path=EV_CH04_ENTRY->EV_CH04_TUNNEL_AMBUSH->EV_CH04_COLD_ALLOC choices=2 reveal_units=8 bridge_combats=1 |
| CH04_receipt_metadata | PASS | complete_receipts=9 |
| CH04_natural_korean_guard | PASS | known machine-copy patterns absent |
| CH04_numeric_effect_visibility | PASS | all numeric choice effects are visible in authored receipts |
| CH04_named_numeric_payoff | PASS | missing_carry=none missing_payoff=none |
| CH04_critical_ad_windows | PASS | bottom-banner-blackout-windows=3 |
| CH05_identity_hash | PASS | expected=eb889b8341d5ffaa6c35fa106f21f8fdf6657e0466d0635a32874eb30914fdae actual=eb889b8341d5ffaa6c35fa106f21f8fdf6657e0466d0635a32874eb30914fdae |
| CH05_gameplay_hash | PASS | expected=4dc930a47775d427af991d7c082876791914f559f6e0230295d8f21b161dd8f1 actual=4dc930a47775d427af991d7c082876791914f559f6e0230295d8f21b161dd8f1 |
| CH05_stage_contract | PASS | beats=hook->decision->payoff scenes=EV_CH05_LOBBY_MAPPING->EV_CH05_DATA_ACCESS->EV_CH05_EXTRACTION |
| CH05_first_choice_authored_proxy | PASS | path=EV_CH05_ENTRY->EV_CH05_RAMP_SWARM->EV_CH05_LOBBY_MAPPING choices=2 reveal_units=8 bridge_combats=1 |
| CH05_receipt_metadata | PASS | complete_receipts=12 |
| CH05_natural_korean_guard | PASS | known machine-copy patterns absent |
| CH05_numeric_effect_visibility | PASS | all numeric choice effects are visible in authored receipts |
| CH05_named_numeric_payoff | PASS | missing_carry=none missing_payoff=none |
| CH05_critical_ad_windows | PASS | bottom-banner-blackout-windows=3 |
| human_claims_protected | PASS | {"human_evidence_imported":false,"human_timing_proven":false,"score_uplift_claimed":false,"release_go":false} |
| CH01_runtime_export_parity | PASS | all private source fields match the exported runtime chapter |
| CH02_runtime_export_parity | PASS | all private source fields match the exported runtime chapter |
| CH03_runtime_export_parity | PASS | all private source fields match the exported runtime chapter |
| CH04_runtime_export_parity | PASS | all private source fields match the exported runtime chapter |
| CH05_runtime_export_parity | PASS | all private source fields match the exported runtime chapter |

## Remaining release evidence

Stopwatch timing, independent blind play, real-device Web/PWA and Toss WebView sessions, human listening/visual approvals, 950 and per-item 48 gates, and campaign 970 remain pending.

## APR-027 speaker identity correction

Exactly three CH02 정노아 dialogue blocks use the canonical `npc_jung_noah` ID, with source/runtime parity protected by the dedicated 33-row speaker-integrity audit.
