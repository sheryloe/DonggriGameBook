# Part 1 AGY T-045 Evidence Importer Review

- model: `Gemini 3.1 Pro (High)`
- command_shape: `agy --model "Gemini 3.1 Pro (High)" --print <bounded prompt> --print-timeout 300s`
- exit_status: `0`
- scope: review the current 950+/970+ false-assumption strategy, BGM/TTS importers, real evidence doctor, scorecard state, and Toss app-vs-web decision. No file edits were delegated to AGY.

## Findings

- P1: TTS importer had a release-path misuse risk because `--allow-before-bgm` could be interpreted as a way to bypass the BGM-before-TTS order. Follow-up fix: `--allow-before-bgm` is now diagnostic-only, requires `--dry-run`, and cannot write the repo export.
- P2: The doctor relies on status JSON accuracy for handoff decisions, so the safest workflow is to rerun the importer audit, doctor, scorecard, completion path, and release freshness after every real operator export.

## Review Judgment

AGY judged the false-proof defense as strong overall: no default proof generation, no import without an operator-created JSON input and explicit `--confirm-real-listening`, Public GO/app GO/release GO false, and self-tests separated from real evidence writes.

## Top Actions Toward 970+

1. Produce and import the real BGM chronological context export.
2. Produce and import the real 20-line TTS listening export to unlock `950-14`.
3. Produce and validate the real physical Mobile/Toss capture export to unlock `950-17` and feed `950-20`.
4. Apply validated TTS/Mobile evidence into filled manual evidence and import it.
5. Run post-manual review, 950 scorecard, completion path, and release candidate freshness from the real evidence set.

## Toss Decision

AGY agrees with web-first until proof: use mobile browser or Toss-like WebView capture evidence first. Native/Toss in-app work should wait until the 950+/970+ evidence path is closed.
