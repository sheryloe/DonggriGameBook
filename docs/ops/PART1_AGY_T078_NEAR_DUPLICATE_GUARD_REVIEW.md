# PART1 AGY T078 Near-Duplicate Guard Review

- date: 2026-07-14
- repo: `G:\Donggri_DevDrive\repos\DonggrolGameBook`
- prompt: `docs/ops/PART1_AGY_T078_NEAR_DUPLICATE_GUARD_REVIEW_PROMPT.md`
- tool: `agy` 1.1.2
- model: `Gemini 3.1 Pro (High)`
- exit_code: 0
- mode: read-only second-opinion review

## AGY Findings

- P0: The first near-duplicate parser skipped notes with fewer than six meaningful tokens, so short rubber-stamp notes could bypass similarity checks.
- P1: A Jaccard-only threshold allowed one-token variations to slip through when the note was long enough.
- P2: The first similar-note self-tests were too close to exact duplicate tests because ignored filler and numeric suffixes collapsed too much of the sample.

## Codex Fixes

- Replaced the short-token bypass with a coverage-based `nearDuplicateMatch` that evaluates notes with four or more meaningful tokens.
- Added overlap coverage to the Jaccard test so one-token or tiny-suffix variations are rejected across BGM, TTS, and Mobile/Toss.
- Updated negative fixtures so the similar-note cases are not exact duplicates, including a 20-row TTS fixture with unique suffixes.
- Kept the normal valid fixtures distinct so real, row-specific operator notes still pass.

## Verification

- `node --check` passed for the changed BGM, TTS, Mobile/Toss console/audit/importer scripts.
- `npm run qa:part1:bgm-context-importer-negative` rejected `similar-notes` with `similar_note_rows must be 0`.
- `npm run qa:part1:tts-listening-importer-negative` rejected `similar-notes` with `similar_note_rows must be 0` and no exact duplicate rows in that case.
- `npm run qa:part1:mobile-toss-capture-importer-negative` rejected `similar-notes` with `similar_note_fields must be 0`.
- `npm run qa:part1:bgm-listening-console-negative`, `npm run qa:part1:tts-listening-console-negative`, and `npm run qa:part1:mobile-toss-capture-console-negative` passed their note-quality contract checks.
- BGM/TTS/Mobile importer positive paths still pass and remain in waiting/no-GO state because no real operator export exists.

## Boundary

This review did not create or claim real BGM listening proof, human TTS proof, physical Mobile/Toss proof, screenshot/video assets, proof sidecars, filled evidence, score lift, Public GO, app GO, release GO, or final-goal proof.
