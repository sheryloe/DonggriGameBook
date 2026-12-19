# AGY T-030 Review 02 - TTS/BGM Human Listening Gate

You are a read-only reviewer. Do not edit files.

Affected repo: `G:\Donggri_DevDrive\repos\DonggrolGameBook`. No destructive operations are approved.

Review objective: assess whether the TTS/BGM listening evidence path is strong enough for a game-quality 970+/1000 push without fabricating human listening proof. Current scorecard is `954/1000`; `950-14` is still pending manual because real 20-line listening evidence does not exist yet.

T-030 audit behavior:
- Missing `docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json` should pass only as `waiting_for_operator_export`, not as proof.
- Existing export must match current `PART1_TTS_20LINE_COMPARISON_PACKET.json`.
- It must require 20 rows, 20 decisions, no pending/invalid/unknown/duplicate/missing event IDs, 20 selected scores, average >=90, owner, adequate regen/waiver notes, and `public_go_allowed=false`.
- Even a valid export must not directly unlock Public GO or make `950-14` floor-proven; that happens only through the real manual evidence import path.

Please inspect:
- `scripts/audit-part1-tts-human-listening-export.mjs`
- `scripts/apply-part1-tts-comparison-export.mjs`
- `scripts/write-part1-manual-evidence-workbench.mjs`
- `scripts/audit-part1-manual-evidence-workbench.mjs`
- `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json`
- `docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.json`
- `docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json`

Please answer:
1. Findings first, ordered by severity.
2. Does the export schema capture enough human listening judgment for a commercial app-game release gate?
3. What BGM/TTS prompt or asset-selection guidance should be added before the real listening session?
4. What exact evidence is still needed to move `950-14` from pending to floor-proven?

Keep the output concise and concrete.
