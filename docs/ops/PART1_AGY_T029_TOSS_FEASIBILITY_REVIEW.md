# Part 1 AGY T-029 Toss Feasibility Review

- generated_at: 2026-07-13T22:20:00+09:00
- reviewer: AGY CLI, model `Gemini 3.1 Pro (High)`
- command_shape: `agy --model "Gemini 3.1 Pro (High)" --print-timeout 5m --print <bounded review prompt>`
- mode: read-only external second opinion

## Prompt Focus

- Check whether T-029 can push all scorecard categories toward 950+ without fabricating manual evidence.
- Review false-positive risk for 970+ or Public GO.
- Review Toss in-app versus web fallback gates.
- Review whether the 10-step real evidence route is operationally sufficient for game-quality release judgment.

## Findings

| severity | finding | response |
| --- | --- | --- |
| high | Runtime Toss-in-app versus ordinary web fallback is not physically proven. | Kept this as a real-evidence gate, not an automatic pass. `950-17` remains pending until physical Toss/sandbox/final Toss-app evidence exists. |
| medium | `vite_config_present=false` was recorded in the Toss audit but was not part of the pass/fail checks. | Fixed. The audit now checks Part 1 Vite config and shared Vite factory readiness through `TOSS-010`, and negative testing rejects a missing Vite config. |
| info | The 10-step real-evidence route is operationally sufficient for game-quality release judgment. | Retained the route: real TTS/BGM listening, real mobile/Toss-like capture, asset hashes, proof sidecars, doctor/import, post-manual review, scorecard, final closure. |

## Verification After Response

- `node --check scripts/audit-part1-toss-inapp-feasibility.mjs`: pass.
- `npm run qa:part1:toss-inapp-feasibility`: pass, checks `10/10`.
- `npm run qa:part1:toss-inapp-feasibility-negative`: pass; missing dependency, missing Vite config, false Public GO, and CDP-only substitution are rejected.

## Current Decision

Part 1 is a Toss in-app candidate at the local SDK/config/WebView lifecycle level. It is not a Toss-proven app. The web path remains the production fallback unless a real Toss sandbox/deeplink/final Toss-app test supplies physical evidence.
