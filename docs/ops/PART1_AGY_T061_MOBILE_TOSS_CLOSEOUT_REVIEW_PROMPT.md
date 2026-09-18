# AGY Review Prompt - T-061 Mobile/Toss Evidence Closeout

You are reviewing DonggrolGameBook Part 1 as a senior mobile game story/app-game value reviewer and evidence-safety reviewer.

Context:
- Root workspace: `G:\Donggri_DevDrive`
- Repo: `G:\Donggri_DevDrive\repos\DonggrolGameBook`
- Objective: make all 20 scorecard items honestly 950+/970+ ready, not just cosmetically high.
- Current honest state after the patch: `release_evidence_score=787/1000`, `conservative_total=954/1000`, `items_floor_proven=16/20`, `all_items_48_plus_proven=false`, `release_go_allowed=false`, `public_go_allowed=false`, `goal_achieved=false`.
- New T-061 work: add a Mobile/Toss evidence closeout runner so the Mobile/Toss lane cannot skip TTS filled-evidence readiness, asset hashing, proof sidecar binding, confirmed import, export audit, apply guard, and real evidence doctor.

Please review these files if available:
- `scripts/run-part1-mobile-toss-evidence-closeout.mjs`
- `scripts/audit-part1-mobile-toss-evidence-closeout-runner.mjs`
- `scripts/audit-part1-950-scorecard.mjs`
- `scripts/write-part1-970-real-evidence-doctor.mjs`
- `scripts/audit-part1-970-real-evidence-doctor.mjs`
- `scripts/audit-part1-sdd-approval-ledger.mjs`
- `scripts/write-part1-release-candidate-manifest.mjs`
- `scripts/verify-part1-release-candidate-freshness.mjs`
- `package.json`
- `docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json`
- `docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_AUDIT.json`
- `docs/ops/PART1_950_SCORECARD_AUDIT.json`
- `docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json`

Verified locally before this review:
- `node --check` passed for all new/changed runner, scorecard, doctor, SDD, manifest, and freshness scripts.
- `npm run ops:part1:mobile-toss-evidence-closeout`: pass, status `waiting_for_tts_filled_evidence`.
- `npm run qa:part1:mobile-toss-evidence-closeout`: pass.
- `npm run qa:part1:mobile-toss-evidence-closeout-negative`: pass.
- `npm run qa:part1:950-scorecard`: pass, still `release_evidence_score=787/1000`, `16/20`.
- `npm run qa:part1:950-scorecard-negative`: pass.
- `npm run ops:part1:970-real-evidence-doctor`: pass, next action `create_bgm_context_export`.
- `npm run qa:part1:970-real-evidence-doctor`: pass.
- `npm run qa:part1:970-real-evidence-doctor-negative`: pass, including `DOCTOR-012` missing Mobile/Toss closeout routing.
- `npm run qa:part1:sdd-approval`: pass, required approval `APR-DGB-PART1-067`.
- `npm run qa:part1:completion-path`: pass, `real_goal_achieved=false`, `remaining=5`.
- `npm run qa:part1:goal`: pass as audit, `goal_achieved=false`.
- `node scripts/write-part1-release-candidate-manifest.mjs`: pass, files `404`.
- `npm run qa:part1:release-candidate`: pass, `candidate_fresh=true`, `release_go_allowed=false`.

Ask:
Run a five-pass review:
1. Evidence integrity and no-false-GO risks.
2. Mobile/Toss/Toss-in-app player experience and feasibility risks.
3. Game value and emotional appeal risks: why this still is not 950+ as a game until real BGM/TTS/Mobile/manual evidence exists.
4. Operator workflow risks: what could confuse the human during capture/import/apply.
5. Concrete next strategy: how to get every item above the 48/50 floor without fabricating proof.

Return findings first, ordered by severity. Include file/path evidence where possible. Do not propose destructive actions. Do not mark Public GO, app GO, release GO, or completion as ready.
