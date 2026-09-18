# P1 Toss Three-Stage Hardening

- Task: `T-110`
- Status: `automatic_authored_contract_applied_human_timing_and_play_pending`
- Last run change count: 0
- First apply change count: 543
- Human play evidence imported: **false**
- Human timing proven: **false**
- Score uplift / release GO: **false / false**

| Chapter | Changed paths | Initial source SHA256 | Current source SHA256 | Identity SHA256 | Gameplay SHA256 |
|---|---:|---|---|---|---|
| CH01 | 0 | 4f91e6814ea51f50d348757490f7c7c91ad1af976c7a5d6ac7a94c04de41fa84 | 0a32a6304be0a005dafc6062d799b9186a6ed4caea02e8b5cd307f3229329d38 | b3ac65800d976cb6f325e39bf88b5857878d4540d16db9c7087894ac01bdafd6 | 209502263f46b1d38361e3e5db13328e5872df21ed5ef9578ae5aad334756d12 |
| CH02 | 0 | 7c5de096954e1c1ba845bcce67550e6864b06f1c718a54f22ec8ed97d3381d3e | 195930cd4feb8b0a0c935d5e9fc6244ae65024f2c88c3a41bfd0445c6dd8e4d9 | c47fb7e11385dc7af151fc02bbbeaace3002284977fea39a500733b173b61115 | 5c737575c63cc1f1eec424b09656543bdc55aba42ea7f372e81d300cce710dea |
| CH03 | 0 | 75fa4de9c6ed47688117985780a89495b977b29c7f6b298f1bb8f1964fb3e6a6 | b02e5136738ffad82368223848617f11fa8013da2a94bede9d32eac3e80cd0a9 | 522431f2343ad149d44e65709adfe932a8dc045a73fe7c6de7bb39e94ac809c0 | 1545bf9c7867f1fdd64ec49d07cecf44017d8a4ac5ba603b6e40881349ca7f2e |
| CH04 | 0 | 8d0172406ee00cd20e7fce3777532ec35b42377c3c49289a614eec42e1114820 | bc5d2ee455b40843be97800e96956b39e0e388706e208896e113e87507e69bc6 | b0f8b1613d6f8afc464e9bcf8f2f8da16138c6ee6bd1d8c8ea273de602d961c2 | dc1400c71934229dcf992d795e46c9ea440d9c7a0cc94dccd30ad9f2cda46a88 |
| CH05 | 0 | bb1efb80c0346b832b8b5c5aba31158306a7effa846078fd12b9478f19acfbec | 9ce1d36780c4c40732c0bd9a18f09e30ecc8cbdf7a82b8748e14d50bed2f5277 | eb889b8341d5ffaa6c35fa106f21f8fdf6657e0466d0635a32874eb30914fdae | 05958a8556bb4e93a1563e49a776167eb368790439ec5c62f385965582707a9e |

## Preserved invariants

Existing JSON IDs, event order, chapter order, requirements, conditions, effects, rewards, and flow hashes are unchanged.

## Toss critical-surface contract

The authored report marks Hook, meaningful choice, combat/payoff, and chapter ending spans as bottom-banner-ineligible. No-fill or SDK failure must continue adless. This task does not implement the runtime SDK surface.

## Pending evidence

The <=60-second first-choice value is an authored target with a deterministic path proxy only. Stopwatch timing, blind play, device/Toss WebView evidence, 950 scoring, and release GO remain pending.

## Known preserved issue

CH02 keeps the pre-existing `npc_han_somyeong` speaker ID paired with the visible label 정노아 because T-110 forbids ID changes. Identity repair requires a separate approved task.
