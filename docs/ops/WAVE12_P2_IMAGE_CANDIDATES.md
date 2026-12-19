# Wave 12 P2 Image Candidates

- status: `technical_candidates_with_one_blocked_row_human_review_pending`
- source: `docs/ops/PART1_4_VISUAL_QUALITY_WORKBENCH.json`
- source SHA256: `fce116bcd8ce8b0e8e0840e275333959b5eb15a945eb22f412064bdca0ab2b04`
- built-in imagegen calls: `19` (`18` success, `1` safety-filter blocked, `0` retry)
- candidate files: `18`
- total candidate bytes: `42,184,313`
- runtime mapping changes: `0`
- original/runtime file overwrites: `0`
- human visual approval: `false`
- release approved: `false`

## High-reuse background split

Every P2 source used by at least six runtime keys was split into two distinct 16:9 candidates. The largest proposed target set is four keys, below the five-key cap.

| Source group | Original reuse | Candidate split |
|---|---:|---:|
| `visual:1e74d16759c9` / CH06 | 7 | 4 + 3 |
| `visual:4213162ffd9f` / CH07 | 8 | 4 + 4 |
| `visual:640d3e27d85a` / CH08 | 8 | 4 + 4 |
| `visual:ec0228fa92ee` / CH09 | 8 | 4 + 4 |
| `visual:346e377b58c8` / CH10 | 8 | 4 + 4 |

## Candidate inventory

All successful files have a valid PNG signature, exact SHA equality with the preserved generated-image authority, and the dimensions shown below. `technical_review=candidate` does not imply human or release approval.

| ID | Source path | Runtime targets | Candidate path | Bytes | Dimensions | SHA256 | Authority path |
|---|---|---|---|---:|---:|---|---|
| P2-W12-IMG-001 | `public/generated/images/bg_ch06_southern_gate_collapse_primary.webp` | `CH06:ch06_approach`, `CH06:ch06_anchor`, `CH06:ch06_field`, `CH06:ch06_stamp` | `public/generated/images/p2_wave12_ch06_gate_approach_bg_v01.png` | 2,392,258 | 1672x941 | `7c544cdcc3a47c6b3767f57e7cbb3d83a7314f73ab9b141a6657c7b8ad4ce7cf` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_J0quQUVEfSXh1xiZtdqiiCA8.png` |
| P2-W12-IMG-002 | `public/generated/images/bg_ch06_southern_gate_collapse_primary.webp` | `CH06:ch06_sluice`, `CH06:ch06_scavenge`, `CH06:ch06_prep` | `public/generated/images/p2_wave12_ch06_sluice_service_bg_v01.png` | 2,387,834 | 1672x941 | `da12eb637203393eadda70864146c37fce5ca8d94a7e4039c16ceb1cee99b8c0` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_cSJZtYCqYi1uar4w2MXP7wVn.png` |
| P2-W12-IMG-003 | `public/generated/images/bg_ch07_red_corridor_sprint_primary.webp` | `CH07:ch07_entry`, `CH07:ch07_approach`, `CH07:ch07_anchor`, `CH07:ch07_field` | `public/generated/images/p2_wave12_ch07_red_corridor_entry_bg_v01.png` | 2,423,708 | 1672x941 | `b3dee88dbe36768fa3e91173467961576ee0dd3bd68ec5ae625e11978b3e990c` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_Ta0keruzC98rgnS0xNtAZfcL.png` |
| P2-W12-IMG-004 | `public/generated/images/bg_ch07_red_corridor_sprint_primary.webp` | `CH07:ch07_roster`, `CH07:ch07_escort`, `CH07:ch07_scavenge`, `CH07:ch07_prep` | `public/generated/images/p2_wave12_ch07_red_corridor_support_bg_v01.png` | 2,226,822 | 1672x941 | `67662694549ce9e95832b1d35798d42c2d88db3ea972e0cba30a298671e360ed` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_2Bbx9xbL6Av05WJhnDABCIMT.png` |
| P2-W12-IMG-005 | `public/generated/images/bg_ch08_broker_midnight_market_primary.webp` | `CH08:ch08_entry`, `CH08:ch08_approach`, `CH08:ch08_anchor`, `CH08:ch08_field` | `public/generated/images/p2_wave12_ch08_midnight_market_entry_bg_v01.png` | 2,168,984 | 1672x941 | `51b78530cc52c5c2895af144e2e392e64fede68bd2076e9294cadd7dfcc551b5` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_NkCYAYdxrXHr1Lqevqfq1H5P.png` |
| P2-W12-IMG-006 | `public/generated/images/bg_ch08_broker_midnight_market_primary.webp` | `CH08:ch08_ledger`, `CH08:ch08_passes`, `CH08:ch08_scavenge`, `CH08:ch08_prep` | `public/generated/images/p2_wave12_ch08_ledger_passes_bg_v01.png` | 2,520,176 | 1672x941 | `898a4457516be71800e3913bdea5510dd391a432602c14c267dfdc70d6edad45` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_7UFU406DgWUn34qoy5V7BdXx.png` |
| P2-W12-IMG-007 | `public/generated/images/bg_ch09_mooring_warehouse_pressure_primary.webp` | `CH09:ch09_entry`, `CH09:ch09_approach`, `CH09:ch09_anchor`, `CH09:ch09_field` | `public/generated/images/p2_wave12_ch09_mooring_warehouse_entry_bg_v01.png` | 2,074,126 | 1672x941 | `c7ec77445052700894472bcda63a6136adc1de93045d5ed8a337969f34e76d98` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_c1smjqRsCha8HLuMAWMT8zvx.png` |
| P2-W12-IMG-008 | `public/generated/images/bg_ch09_mooring_warehouse_pressure_primary.webp` | `CH09:ch09_manifest`, `CH09:ch09_supply`, `CH09:ch09_scavenge`, `CH09:ch09_prep` | `public/generated/images/p2_wave12_ch09_manifest_supply_bg_v01.png` | 2,436,925 | 1672x941 | `b5b17c6811a1ede3f1be845ab3a85755ad2ff5d817d56b46f674f2cd4c8cf905` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_0F1K49fJ9r2NXXMntbRPs9jL.png` |
| P2-W12-IMG-009 | `public/generated/images/bg_ch10_sunken_harbor_contract_primary.webp` | `CH10:ch10_entry`, `CH10:ch10_approach`, `CH10:ch10_anchor`, `CH10:ch10_field` | `public/generated/images/p2_wave12_ch10_sunken_harbor_entry_bg_v01.png` | 2,499,105 | 1672x941 | `17c3cec436ff9dada9c60a9a2013ae738e8a25d77dc7f650c1fb0a543a98f6a8` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_FBqzxV15BOG8YQJRAbW9M9SO.png` |
| P2-W12-IMG-010 | `public/generated/images/bg_ch10_sunken_harbor_contract_primary.webp` | `CH10:ch10_notice`, `CH10:ch10_lifeline`, `CH10:ch10_scavenge`, `CH10:ch10_prep` | `public/generated/images/p2_wave12_ch10_notice_lifeline_bg_v01.png` | 2,405,799 | 1672x941 | `2aa540fb459ffeb0ad7490802a56b3968bc599d25c9306948d543293cbd40f79` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_zd11FMoeoUiFyHeAGtLpqPjf.png` |
| P2-W12-IMG-011 | `public/generated/images/poster_ch06_southern_gate_collapse.webp` | `CH06:ch06_result` | `public/generated/images/p2_wave12_ch06_gate_result_card_v01.png` | 2,316,275 | 1254x1254 | `903cd7c19125f74ef2703a76d52abb65b452a0206f25d3887fd9e38163c7c1d7` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_bmCR10B9HlSTpRyrPirWcFxq.png` |
| P2-W12-IMG-012 | `public/generated/images/poster_ch07_red_corridor_sprint.webp` | `CH07:ch07_result` | `public/generated/images/p2_wave12_ch07_corridor_result_card_v01.png` | 2,307,034 | 1254x1254 | `6b6fe88792565352c7128ede415fcf4120d6258ad831e22ddc86a538daabb4a7` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_GCa2anxlzfmiqm2VrOFlKEi7.png` |
| P2-W12-IMG-013 | `public/generated/images/poster_ch08_broker_midnight_market.webp` | `CH08:ch08_result` | `public/generated/images/p2_wave12_ch08_market_result_card_v01.png` | 2,191,168 | 1254x1254 | `98f2f9e221fe75d20b5bd1697a60d04a76b601b1cf46af5ddaeb0f798d5af405` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_oVEhGjx0Lq0INgAkhtAr3uai.png` |
| P2-W12-IMG-014 | `public/generated/images/poster_ch09_mooring_warehouse_pressure.webp` | `CH09:ch09_result` | `public/generated/images/p2_wave12_ch09_warehouse_result_card_v01.png` | 2,434,722 | 1254x1254 | `01dea5073877a1feac0765eeee60bacc258118c6e49a2f99e84372b065f214b2` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_phqxTaCXAQcd3G43hSn8gfxM.png` |
| P2-W12-IMG-015 | `public/generated/images/poster_ch10_sunken_harbor_contract.webp` | `CH10:ch10_result` | `public/generated/images/p2_wave12_ch10_harbor_result_card_v01.png` | 2,212,698 | 1254x1254 | `c33d0fa6a47f6ae6cb659cfafdde1a652d5f3cc7e21202cd9da59342c33b213e` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_edIWpr0SLXChPyiVs47lGj4W.png` |
| P2-W12-IMG-016 | `public/generated/images/threat_seal_guardian.webp` | `CH08:ch08_boss` | `public/generated/images/p2_wave12_ch08_seal_guardian_threat_v01.png` | 2,393,008 | 1254x1254 | `ec9ce5d4e10b92d49cc9c70ead7c4ae4c41c611afda1cdf33dbed56f7551eb0e` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_Mqi9n3VqYNsvTuNoSmkwyQdz.png` |
| P2-W12-IMG-017 | `public/generated/images/threat_smoke_warehouse_mass.webp` | `CH09:ch09_boss` | `public/generated/images/p2_wave12_ch09_smoke_warehouse_mass_threat_v01.png` | 2,311,132 | 1254x1254 | `efb2ddbff8fec85051bde073738d5c36a05504ce6b9cd5251369167c5fab2a90` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_8sRHVNXfVckWf3v6fzBj5o8d.png` |
| P2-W12-IMG-018 | `public/generated/images/threat_sinking_dock_hauler.webp` | `CH10:ch10_boss` | `public/generated/images/p2_wave12_ch10_sinking_dock_hauler_threat_v01.png` | 2,482,539 | 1254x1254 | `fa46c6de19f273c34fd623a43d9cf156c1699516f9a284dda4d67b35cb906aca` | `C:/Users/wlflq/.codex/generated_images/019fae56-ea98-7a22-a5e4-7eec0e42220c/call_XIQTrbw1LX2aA7upVtFnWyRW.png` |

## Blocked row

| ID | Source path | Runtime target | Planned target | Result |
|---|---|---|---|---|
| P2-W12-IMG-019 | `public/generated/images/threat_red_tracker.webp` | `CH07:ch07_boss` | `public/generated/images/p2_wave12_ch07_red_tracker_threat_v01.png` | Built-in imagegen safety filter blocked the single call (`violence`, request `f41ea617-b6ae-4765-8f7b-dad728e093a1`). No file or generated-image authority exists; no retry or fallback was used. |

## Approval boundary

- These are technical candidates only.
- `human_visual_approval=false` for every candidate and the blocked row.
- `release_approved=false`.
- `media-pack.json` and `runtimeArtOverrides.json` were not edited.
- Runtime mapping, human approval, and release evidence remain separate later transitions.

## P2-W12-IMG-019 v02 resolution

- target: `public/generated/images/p2_wave12_ch07_red_tracker_threat_v02.png`
- built-in authority: `C:/Users/wlflq/.codex/generated_images/019fa59d-c1d7-7801-af87-8293fabec64f/exec-61fc7632-5561-475b-a0d3-ffdda38beeb9.png`
- dimensions: 1254x1254
- bytes: 2309921
- SHA256: `ca0af0caf9852ba69223016a93bff352f75bf2f7380e6d650d25b795e1d1ed04`
- safety reframe: nonviolent, non-humanoid mechanical surveillance beacon
- technical candidate: true
- human visual approval: false
- release approval: false

