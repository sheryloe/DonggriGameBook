# AGY Review Prompt - T-078 Near-Duplicate Note Similarity Guard

You are reviewing DonggrolGameBook Part 1 evidence hardening in:

- repo: `G:\Donggri_DevDrive\repos\DonggrolGameBook`
- root workspace: `G:\Donggri_DevDrive`
- active spec: `G:\Donggri_DevDrive\storage\codex-control\specs\20260529-donggrolgamebook-part1-extraction-quality-v1`
- approval: `APR-DGB-PART1-084`
- task: `T-078 All-Lenses 970+ Near-Duplicate Note Similarity Guard`

Review only. Do not edit files. Do not claim real evidence, score lift, Public GO, app GO, release GO, or final-goal proof.

Objective:

Run a 5-pass code/evidence review of the near-duplicate note similarity guard added after T-077. The intended behavior is:

1. BGM chronological listening export rejects near-duplicate notes that only vary by row number/order words/tiny suffixes.
2. TTS 20-line listening export rejects the same near-duplicate note pattern.
3. Mobile/Toss capture export rejects three near-identical physical-observation notes.
4. Existing exact duplicate, generic, thin, no-signal, no-fabrication, closeout routing, and no-GO boundaries remain intact.
5. Current state must remain real-evidence pending: release evidence 787/1000, conservative tracking 954/1000, current action `create_bgm_context_export`, Public GO/app GO/release GO/final-goal proof false.

Files to inspect:

- `scripts/write-part1-bgm-listening-console.mjs`
- `scripts/audit-part1-bgm-listening-console.mjs`
- `scripts/import-part1-bgm-context-export.mjs`
- `scripts/write-part1-tts-listening-console.mjs`
- `scripts/audit-part1-tts-listening-console.mjs`
- `scripts/import-part1-tts-listening-export.mjs`
- `scripts/write-part1-mobile-toss-capture-console.mjs`
- `scripts/audit-part1-mobile-toss-capture-console.mjs`
- `scripts/import-part1-mobile-toss-capture-export.mjs`
- `package.json`
- `docs/ops/PART1_*_CONSOLE_AUDIT.json`
- `docs/ops/PART1_*_IMPORTER_STATUS.json`
- `docs/ops/PART1_COMPLETION_PATH_AUDIT.json`
- `docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json`

Local verification already run:

- `npm run ops:part1:bgm-listening-console`
- `npm run ops:part1:tts-listening-console`
- `npm run ops:part1:mobile-toss-capture-console`
- `npm run qa:part1:bgm-listening-console`
- `npm run qa:part1:tts-listening-console`
- `npm run qa:part1:mobile-toss-capture-console`
- `npm run qa:part1:bgm-listening-console-negative`
- `npm run qa:part1:tts-listening-console-negative`
- `npm run qa:part1:mobile-toss-capture-console-negative`
- `npm run qa:part1:bgm-context-importer`
- `npm run qa:part1:tts-listening-importer`
- `npm run qa:part1:mobile-toss-capture-importer`
- `npm run qa:part1:bgm-context-importer-negative`
- `npm run qa:part1:tts-listening-importer-negative`
- `npm run qa:part1:mobile-toss-capture-importer-negative`
- `npm run ops:part1:bgm-evidence-closeout`
- `npm run ops:part1:tts-evidence-closeout`
- `npm run ops:part1:mobile-toss-evidence-closeout`
- `npm run qa:part1:bgm-evidence-closeout`
- `npm run qa:part1:tts-evidence-closeout`
- `npm run qa:part1:mobile-toss-evidence-closeout`
- `npm run qa:part1:sdd-approval`
- `npm run qa:part1:completion-path`
- `node scripts/write-part1-release-candidate-manifest.mjs`
- `npm run qa:part1:release-candidate`

Return:

- Findings first, severity P0/P1/P2/P3.
- For each finding, cite exact file and function/field.
- If no blocking finding, say so clearly and list residual risks.
- Specifically check for threshold false positives, parser gaps for `--self-test-similar-notes`, stale generated docs, and any hidden path that still accepts near-duplicate notes.
