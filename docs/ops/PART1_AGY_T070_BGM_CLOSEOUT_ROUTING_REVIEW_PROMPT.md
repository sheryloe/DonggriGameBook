# AGY Review Prompt - T-070 BGM Downstream Closeout Routing

You are reviewing `G:\Donggri_DevDrive\repos\DonggrolGameBook` in read-only plan mode.

Context:
- Root workspace: `G:\Donggri_DevDrive`.
- Active DonggrolGameBook spec: `G:\Donggri_DevDrive\storage\codex-control\specs\20260529-donggrolgamebook-part1-extraction-quality-v1`.
- Do not edit files. Do not suggest Git/Docker/deploy/destructive operations.
- User goal: make every 20-item 1000-point score category effectively >=950/1000, but block any false claim until real manual proof exists.
- Current authoritative state remains honest waiting:
  - `release_evidence_score=787/1000`
  - `conservative_total=954/1000` is product-value tracking only, not release readiness
  - `items_floor_proven=16/20`
  - pending manual lanes: `950-05`, `950-14`, `950-17`, `950-20`
  - Public/App/Release GO must remain false until real BGM, TTS, Mobile/Toss, filled-evidence, post-manual, and completion freshness evidence exists.

Review objective:
Find remaining assumption leaks in the T-070 BGM downstream closeout routing fix. A finding is useful only if it shows a real path where operator-facing guidance, generated docs, or QA can still skip the guarded BGM closeout runner or can imply 950+/970+/release readiness without real evidence.

Files to inspect:
- `package.json`
- `scripts/write-part1-970-real-evidence-doctor.mjs`
- `scripts/audit-part1-970-real-evidence-doctor.mjs`
- `scripts/write-part1-bgm-evidence-session-launcher.mjs`
- `scripts/audit-part1-bgm-evidence-session-launcher.mjs`
- `scripts/write-part1-bgm-context-run-sheet.mjs`
- `scripts/audit-part1-bgm-context-run-sheet.mjs`
- `scripts/audit-part1-sdd-approval-ledger.mjs`
- `docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json`
- `docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.json`
- `docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.json`
- `docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.json`
- `docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.json`
- `docs/ops/PART1_970_EVIDENCE_STRATEGY.json`

Known local verification already run:
- `node --check` passed for the modified scripts.
- Positive QA passed for scorecard, doctor, BGM run sheet, BGM evidence session, BGM closeout, current-action, operator packet, and 970 strategy.
- Negative QA passed for scorecard, doctor, BGM run sheet, BGM evidence session, operator packet, and 970 strategy.
- Explicit search found no generated downstream docs containing the stale default command `import-bgm-context -- --confirm-real-listening`.
- Generated downstream docs do contain `bgm-evidence-closeout -- --confirm-real-listening`.

Please respond in Korean with:
1. Findings first, severity P0/P1/P2/P3.
2. File/path evidence when possible.
3. Whether the T-070 strategy still keeps release evidence at 787 and prevents false GO.
4. Any next action that is safer than broad story/game rewrites.
