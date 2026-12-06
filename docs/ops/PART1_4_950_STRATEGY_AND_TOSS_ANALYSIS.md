# Part 1-4 950+ Strategy And Toss Analysis

- Date: 2026-07-13
- Scope: DonggrolGameBook Part 1-4, CH01-CH20
- Current Korean-context gate: `critical 0 / major 0 / minor 0`
- Public release GO: `false`

## Current Reading

Part 1-4 Korean copy is now objectively clean for the current audit surface: broken Korean, mojibake, generic navigation labels, weak template previews, malformed particle patterns, and exact repetition backlog are all at zero.

This does not mean the whole product is automatically 970+/1000. It means the Korean context/copy pillar can now be treated as a 950+ candidate gate, while mobile/TTS/listening/manual play evidence remains separate.

## 20 Score Items

| Item | Target | Current Strategy |
| --- | ---: | --- |
| Structural integrity | 48+ | Keep `private:check`, export, and part builds as mandatory gates. |
| Runtime content sync | 48+ | Run `private:export` after every content edit. |
| Korean integrity | 48+ | Keep `qa:part1-4:korean-context` at C0/M0/m0. |
| Prose naturalness | 48+ | Use review ledger plus spot read for title-prefixed result lines. |
| Repetition control | 48+ | Count repetition by player exposure, not raw storage duplication. |
| Choice label agency | 48+ | Labels must say the action, not generic movement. |
| Choice preview clarity | 48+ | Preview = immediate pressure and cost, not duplicate quest text. |
| Condition hint clarity | 48+ | Condition hints stay functional but are context-labeled. |
| Emphasis restraint | 48+ | Emphasis must be event-specific and non-template. |
| Quest/summary separation | 48+ | Quest = goal, Summary = result, Preview = pressure. |
| Character voice consistency | 48+ | Keep NPC/result lines bound to chapter-specific actors. |
| Stakes readability | 48+ | Every route choice should show who gains, who pays. |
| Sensory immersion | 48+ | Preserve concrete sound, water, rust, gate, signal, crowd cues. |
| Pacing | 48+ | Result scenes need concise consequence lines. |
| Replay value | 48+ | Route/result text should make alternate choices feel meaningfully different. |
| Mobile readability | 48+ | Requires real viewport playthrough; not proven by text audit alone. |
| TTS readiness | 48+ | Requires listening pass; text is cleaner but audio is separate. |
| BGM fit | 48+ | Use opt-in audio and scene-specific loops; avoid autoplay assumptions. |
| Evidence freshness | 48+ | Keep audit, ledger, export, and build timestamps aligned. |
| Release confidence | 48+ | Only after manual mobile/TTS evidence; current GO remains false. |

## 10-Step Execution Strategy

1. Lock current Korean-context gate as baseline: C0/M0/m0.
2. Preserve route IDs, effects, conditions, and chapter order during future copy edits.
3. Use the review ledger as the CH01-CH20 coverage proof.
4. Before any new prose generation, run the audit and reject generic navigation or template emphasis.
5. Keep Summary/Preview/Quest roles separate.
6. Run a mobile viewport playthrough for Part 2-4, not only Part 1.
7. Run TTS/listening samples on changed high-impact lines.
8. Add BGM only as user-initiated opt-in playback.
9. Re-export runtime content and rebuild all parts after every content pass.
10. Re-score 20 items only from fresh evidence, not from aspiration.

## Toss In-App Feasibility

Current full CH01-CH20 gamebook is not a good first Toss in-app target. The game asks for longer reading sessions, saved state, optional audio, and atmosphere. Toss is better for short, utility-adjacent micro-sessions.

Recommended path:

- Web/PWA first for the full gamebook.
- Toss only if repackaged as a 1-3 minute daily choice, short episode, or lightweight teaser.
- BGM/TTS must be opt-in; autoplay audio is a mobile webview and finance-app UX risk.
- If Toss is pursued, ship a tiny vertical slice rather than the whole Part 1-4 structure.

## Antigravity Review Use

Five `agy` review passes were used as external advice:

- `PART1_4_AGY_REVIEW_01_PROSE.md`
- `PART1_4_AGY_REVIEW_02_SCORE.md`
- `PART1_4_AGY_REVIEW_03_CHOICE_UX.md`
- `PART1_4_AGY_REVIEW_04_10STEP.md`
- `PART1_4_AGY_REVIEW_05_TOSS.md`

External claims were not treated as truth unless verified by local audit/build evidence.
