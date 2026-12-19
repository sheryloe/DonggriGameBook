# DonggrolGameBook Part 1 T-026 External Review Prompt

You are reviewing a non-destructive quality/evidence hardening change for DonggrolGameBook Part 1.

Context:
- Workspace root: `G:\Donggri_DevDrive`
- Repo: `G:\Donggri_DevDrive\repos\DonggrolGameBook`
- Active spec: `20260529-donggrolgamebook-part1-extraction-quality-v1`
- Approval: `APR-DGB-PART1-032`
- Task: `T-026 All-Lenses 950+ Manual Challenge Asset Binding Guard`
- Current scorecard remains `954/1000`, floor-proven `16/20`.
- Public GO is false; real human TTS, physical mobile/Toss-like evidence, post-manual review, and final proof are still missing.

Changed behavior to review:
- `scripts/part1-manual-session-challenge.mjs` exports `evaluateManualSessionChallengeAssetBinding`.
- `scripts/hash-part1-manual-evidence-assets.mjs` reads `<asset>.proof.json`, `<asset>.proof.txt`, or `<asset>.txt` sidecars and carries transcript fields into `PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json`.
- `scripts/import-part1-manual-evidence.mjs` rejects public-ready manual evidence if `mobile.screenshot_sha256` or `mobile.video_sha256` is not matched to a screenshot/video asset manifest entry with the current challenge phrase visible in transcript and `operator_visual_ack=true`.
- `scripts/audit-part1-manual-evidence-doctor.mjs` reports the asset-binding guard and field checklist item `FIELD-014`.
- Manual filled template and Manual GO Kit instruct the operator to add `<asset>.proof.json` with `challenge_phrase_visible=true`, `operator_visual_ack=true`, and `visible_text_transcript` containing the current phrase.
- Final evidence closure now refreshes/audits asset manifest before doctor/intake/session/GO Kit/release freshness.
- Completion path includes `PATH-003J8` negative self-test: `--self-test-challenge-asset-missing`.
- Release freshness guardian coverage includes asset manifest/audit JSON and Markdown artifacts.

Local verification already passed:
- `npm run qa:part1:manual-filled-template`: pass, checks `8/8`.
- `npm run qa:part1:manual-go-kit`: pass, checks `19/19`.
- `npm run qa:part1:manual-importer`: pass.
- `npm run qa:part1:manual-importer-negative`: pass, including `--self-test-challenge-asset-missing`.
- `npm run qa:part1:manual-evidence-doctor`: pass, current state `missing_input`, `import_ready=false`, field checklist `14/14`.
- `npm run qa:part1:final-evidence-closure`: pass, steps `33`, Public GO false.
- `npm run qa:part1:release-candidate`: pass, `candidate_fresh=true`, `release_go_allowed=false`.
- `npm run qa:part1:completion-path`: pass, `path_verified_real_evidence_pending`, remaining `5`.
- `npm run qa:part1:sdd-approval`: pass, required approval `APR-DGB-PART1-032`.

Please review as a 20-year app-game story/app-game product reviewer plus evidence-gate reviewer.

Return Korean findings first, ordered by severity:
1. P0/P1 bugs or false-GO paths remaining in T-026.
2. Whether this materially improves the "all 20 items 48/50+, 970+ eventual target" path without inflating score.
3. Whether Toss in-app/mobile proof remains appropriately blocked until physical evidence exists.
4. What exact next 3 steps should be done to move from 954/1000 and 16/20 floor-proven toward 970+.
5. A conservative score impact estimate after T-026, clearly separating automatic proof from real manual evidence.

Do not suggest Git, deploy, Docker, DB, secrets, or destructive operations.
