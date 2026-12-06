# Wave 11 Media Audit

- verified_at: `2026-07-28 KST`
- task_refs: `T-083`, `T-084`, `T-086`
- approval_ref: `APR-020`
- result: `PASS` for repository media contracts; `SOURCE_CHECKOUT_READY` for Voicebox, with dependencies/models/generation still pending

## Contract results

| Gate | Result |
| --- | --- |
| NPC registry/profile parity | `24/24 PASS` |
| Priority TTS anchor count | `38/38 PASS` |
| Non-empty registered anchor speakers | `38/38 PASS` |
| Distinct speakers represented | `24/24 PASS` |
| Anchor source text still canonical | `38/38 PASS` |
| Lyria cue count | `18/18 PASS` |
| BGM Part split | `P2 4 / P3 4 / P4 10 PASS` |
| Exact filenames/runtime paths | `18/18 PASS` |
| Exact prompt SHA-256 parity | `18/18 PASS` |
| Exact prompts present in operator workspace | `18/18 PASS` |
| Dropped BGM candidates | `0/18` |
| TTS generated | `false` |
| BGM generated | `false` |
| Human listening approved | `false` |
| Casting approved | `false` |
| Release approved | `false` |

## Positive audit

Command:

```powershell
npm run qa:wave11:media
```

Observed summary:

```json
{
  "profiles": 24,
  "anchors": 38,
  "registered_anchor_speakers": 24,
  "music_cues": 18,
  "dropped_music_files": 0,
  "generated": false,
  "human_listening_approved": false,
  "casting_approved": false,
  "release_approved": false
}
```

## Mutation audit

Command:

```powershell
npm run qa:wave11:media-negative
```

Detected mutations:

1. empty or unknown anchor speaker;
2. 38-line queue count drift;
3. false human-listening approval;
4. BGM exact-filename parity drift;
5. unlicensed Chatterbox reference path.

All five mutations were rejected.

## Voicebox doctor

Command:

```powershell
npm run voicebox:wave11:doctor
```

Observed:

- install root: `F:\DonggriPlatform_Asset\tools\voice\Voicebox`
- upstream tag: `v0.5.0`
- HEAD: `2bcb98d1a8b6fe05e15fbc1559e3085669e4035d`
- source checkout: ready
- package version: `0.5.0`
- Bun: unavailable
- `just`: unavailable
- Rust compiler: unavailable
- `node_modules`: absent
- dependencies installed: false
- model cache ready: false
- generation performed: false

The current F-drive state is a verified source checkout, not a runnable production installation. No dependency installation, model download, reference import, audio generation, approval mutation, overwrite, commit, push, or deploy was performed by this media task.

## Remaining baseline limitation

The pre-existing broad NPC voice audit still reports `checks=7/8` and `fallback=175` against the currently exported runtime pack. Wave 11 closes the stricter 38-line priority queue contract only; it does not claim that every legacy dialogue block has a bound voice. The P4 content handoff also identifies existing non-priority empty `speaker_id` blocks. A later explicit full-dialogue casting pass and fresh private export are still required before broad voice fallback can reach zero.
