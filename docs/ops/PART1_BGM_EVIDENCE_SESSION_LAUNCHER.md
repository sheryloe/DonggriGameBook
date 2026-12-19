# Part 1 BGM Evidence Session Launcher

- generated_at: 2026-07-14T07:21:24.689Z
- status: ready_to_start_bgm_evidence_session
- release_evidence_score: 787/1000
- conservative_total: 954/1000
- conservative_total_usage: product_value_tracking_not_release_readiness
- items_floor_proven: 16/20
- pending_manual_ids: 950-05, 950-14, 950-17, 950-20
- public_go_allowed: false
- app_go_allowed: false
- release_go_allowed: false
- manual_score_autofill_allowed: false

## Open First

- `docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html`: Start here to see score meaning, current BGM state, and the exact guarded command order.
- `docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html`: Check all 8 track context fields before listening.
- `docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html`: Human-listen the 8 tracks and download the real export JSON.

## Command Order

1. `npm run ops:part1:bgm-evidence-session` - Launcher artifacts are refreshed from the latest scorecard, doctor, preflight, importer, run sheet, and console.
2. `npm run qa:part1:bgm-evidence-session` - Launcher routing, score semantics, and no-fabrication guards pass before the operator starts listening.
3. `npm run qa:part1:bgm-technical-preflight` - All 8 MP3 assets pass technical preflight before human listening.
4. `docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html` - The operator listens to all 8 tracks, fills scores/enums/notes, and downloads PART1_BGM_CHRONO_LISTENING_EXPORT.json.
5. `npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening` - The closeout runner checks default browser download candidates, imports only a valid operator-created BGM export, audits it, and reruns the doctor.
6. `npm run qa:part1:bgm-evidence-closeout` - The closeout runner contract proves BGM remains context-only and Public/App/Release GO stay closed.
7. `npm run qa:part1:bgm-listening-console` - BGM export validates as context-only.
8. `npm run ops:part1:970-real-evidence-doctor` - Doctor advances the next real action to create_tts_human_export.

## Command Notes

- The default BGM closeout command intentionally omits --input so duplicate-download inspection runs first.
- Use --input on the closeout runner only after intentionally selecting an exact numbered browser download reported by the runner.
- Use --replace-existing only for an intentional replacement of an existing canonical BGM export.
- BGM context is ordered before TTS to catch mood, loop, masking, and mobile-start risks.

## Strategy Reading

- actual_game_design_flaw_now: not proven by current evidence
- current_blocker: real BGM export first, then TTS human listening, physical Mobile/Toss proof, filled manual evidence, post-manual review, and completion freshness
- AGY review 1 and audio review agreed the main gap is real emotional/evidence validation, not broad code rewrites.
- AGY Toss/WebView review agreed physical/Toss-like capture is required before app/in-app confidence.
- AGY no-false-GO review correctly highlighted score-assumption risk, but it misread some lane titles; local scorecard remains authoritative.
- AGY narrative review said broad story rewrite before manual evidence is not warranted.
