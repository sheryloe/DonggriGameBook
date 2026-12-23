# AGY Review Prompt - Part 1 T-049 Scorecard Manual-Action Routing

You are reviewing DonggrolGameBook Part 1 as an external senior app-game/story-game QA reviewer.

Working directory: `G:\Donggri_DevDrive\repos\DonggrolGameBook`
Root workspace: `G:\Donggri_DevDrive`

Constraints:
- Review only. Do not edit files.
- Do not claim Public GO, app GO, release GO, score lift, or final-goal completion.
- Do not fabricate BGM listening, TTS human listening, physical Mobile/Toss proof, screenshot/video proof, proof sidecars, filled evidence, or post-manual review.
- Current state after local verification: `PART1_950_SCORECARD_AUDIT.json` reports `954/1000`, `16/20` floor-proven, `manual_action_routing_pass=true`, `all_items_48_plus_proven=false`, `public_go_allowed=false`.

Review objective:
We need every 20-item scorecard lane to be 950+ target-safe, ultimately 970+ after real evidence. Four lanes remain manual-only pending: `950-05`, `950-14`, `950-17`, `950-20`.

Recent T-049 change:
- `scripts/audit-part1-950-scorecard.mjs` now updates next-action guidance for:
  - `950-05`: BGM/TTS/Mobile evidence first, then `ops:part1:import-evidence`, `qa:part1:post-manual-98 -- --require-ready`, `qa:part1:950-scorecard`.
  - `950-14`: TTS listening console, `ops:part1:import-tts-listening`, `qa:part1:tts-human-listening-export`, `ops:part1:apply-tts-comparison`.
  - `950-17`: Mobile/Toss console, real physical session, screenshot/video save, `ops:part1:evidence-assets`, `ops:part1:evidence-asset-proof-bind`, `ops:part1:import-mobile-toss-capture`, `qa:part1:mobile-toss-capture-export`, `ops:part1:apply-mobile-toss-capture`.
  - `950-20`: `qa:part1:950-scorecard`, `qa:part1:completion-path`, `write-part1-release-candidate-manifest`, `qa:part1:release-candidate`.
- Added `manual_action_routing_pass` and negative self-tests:
  - stale TTS action
  - Mobile/Toss import before asset hash/proof bind
  - missing completion freshness commands

Local verification already passed:
- `node --check scripts/audit-part1-950-scorecard.mjs`
- `node --check scripts/audit-part1-sdd-approval-ledger.mjs`
- `npm run qa:part1:950-scorecard-negative`
- `npm run qa:part1:950-scorecard`
- `npm run qa:part1:sdd-approval`
- `npm run ops:part1:970-real-evidence-doctor`
- `npm run qa:part1:970-real-evidence-doctor`
- `npm run qa:part1:completion-path`
- `node scripts/write-part1-release-candidate-manifest.mjs`
- `npm run qa:part1:release-candidate`
- `npm run qa:part1:release-candidate-guardians`
- final `npm run qa:part1:release-candidate`

Please inspect the relevant files and answer in Korean:
1. Findings first, ordered by severity, with file/path evidence if any.
2. Is T-049 a valid strategy repair for the "all lanes 950+/970+" problem, or are we still missing a material routing guard?
3. What is the next single safest real-evidence action?
4. Keep the answer concise.
