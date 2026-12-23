# Wave 11 P4 Image Canary Manifest

The three built-in image-generation canaries are technically inspected, runtime-bound, and explicitly accepted by the user on 2026-07-29 KST. The approval is limited to the exact runtime paths, byte counts, and SHA-256 values in `WAVE11_IMAGE_CANARY_MANIFEST.json`.

| Chapter | Purpose | Runtime keys | File |
| --- | --- | --- | --- |
| CH18 | Salt-station public hearing | `ch18_hearing` | `p4_wave11_ch18_hearing_canary_v01.png` |
| CH19 | Cha Munsik political portrait | `portrait_cha_munsik` | `p4_wave11_cha_munsik_portrait_canary_v01.png` |
| CH20 | Dokdo Gate Warden boss threat | `ch20_boss`, `boss_gate_executor`, `threat_dokdo_gate_warden` | `p4_wave11_gate_warden_canary_v01.png` |

All three use the Wave 11 cinematic-realism contract, prohibit visible text/logos, retain their original generated files under the Codex generated-image root, and use new versioned runtime filenames without overwriting accepted assets.

`technical_ready=true`, `visual_quality_proven=true`, and `release_go_allowed=false`. Image acceptance does not prove audio, blind-play, physical-device, Toss, score, or release readiness.
