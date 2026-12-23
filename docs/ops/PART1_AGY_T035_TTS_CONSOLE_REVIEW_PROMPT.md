# Part 1 AGY Review Prompt - T-035 TTS Listening Console Export Assistant

You are reviewing DonggrolGameBook Part 1 as an external senior app-game story/game QA reviewer.

Root workspace rules:
- Root workspace: G:\Donggri_DevDrive
- Affected repo: G:\Donggri_DevDrive\repos\DonggrolGameBook
- Do not recommend destructive Git/Docker/DB/secret/deploy operations.
- Public GO must remain false until real human TTS/BGM listening, physical mobile/Toss-like proof, post-manual review, and final closure exist.

Review objective:
- Evaluate whether T-035 correctly attacks the remaining all-lenses 950+ bottleneck without fabricating proof.
- Identify blockers or important risks before the operator uses the new console for real evidence.

Current state:
- Scorecard: 954/1000, 16/20 floor-proven.
- Pending manual-only items: 950-05, 950-14, 950-17, 950-20.
- Public GO: false.
- Completion proven: false.
- Real `docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json` does not exist yet.

T-035 changed/added:
- `scripts/write-part1-tts-listening-console.mjs`
- `scripts/audit-part1-tts-listening-console.mjs`
- `docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html`
- `docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.json`
- `docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.md`
- `docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.json`
- `docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE_AUDIT.md`
- `package.json` scripts:
  - `ops:part1:tts-listening-console`
  - `qa:part1:tts-listening-console`
  - `qa:part1:tts-listening-console-negative`
- Integrated through:
  - Manual GO Kit
  - 950 manual session packet
  - 950 manual execution preflight
  - final evidence closure
  - completion path
  - release manifest/freshness
  - SDD approval ledger

Verified locally:
- `npm run ops:part1:tts-listening-console`: pass.
- `npm run qa:part1:tts-listening-console`: pass, 20 rows, 40 audio controls, 20 pending default rows, 0 scored default rows, Public GO false.
- `npm run qa:part1:tts-listening-console-negative`: pass for autofill, false-go, stale-packet, owner/export-claim, and network-write.
- `npm run qa:part1:manual-go-kit`: pass.
- `npm run qa:part1:950-manual-session-packet`: pass.
- `npm run qa:part1:950-manual-execution-preflight`: pass.
- `npm run qa:part1:final-evidence-closure`: pass, steps 50, completion false.
- `npm run qa:part1:completion-path`: pass, path_verified_real_evidence_pending.
- `npm run qa:part1:release-candidate`: pass, release_go_allowed=false.
- `npm run qa:part1:950-scorecard`: pass, 954/1000, 16/20, manual-only below floor 4.

Please respond with:
1. Findings first, ordered by severity.
2. Whether T-035 is strategically correct for lifting 950-14 and chained 950-05.
3. Remaining steps to reach 20/20 floor-proven and 970+ target honestly.
4. Any reason this should be blocked before operator use.
