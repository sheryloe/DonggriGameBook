# P1 narrative-system authority review

You are an external senior narrative director and systems designer reviewing the current local implementation of DonggrolGameBook Part 1 (CH01-CH05). Work read-only. Do not edit files, do not invent evidence, and do not use prior conversation state.

## Goal

Establish a coherent P1 concept and implementation contract that can safely become the foundation for P2-P4. Review story, items, quests, decision topology, end-to-end choice lines, endings, NPC personality/voice/arcs, and NPC relationship structure as one system rather than isolated prose.

## Hard boundaries

- P1 only for proposed implementation. You may read P2-P4 canon solely to test forward compatibility.
- Preserve existing chapter IDs, event IDs, order, and locked scripts unless a concrete contradiction is proven.
- Do not recommend fake choice previews or cosmetic branches represented as meaningful consequences.
- Do not recommend regenerating TTS when the script is unchanged.
- Findings first, with exact file and JSON ID evidence.
- Distinguish: implemented fact, documented intention, contradiction, missing contract, and creative recommendation.
- If multiple legitimate creative directions exist, present 2-3 mutually exclusive options and identify the minimum user decision required. Do not silently choose a franchise-defining premise.

## Primary current authority to inspect

Read these files completely where relevant:

1. `private/story/concept_arc_01_05/MASTER_PACK_01_05.md`
2. `private/story/concept_arc_01_05/NPC_BIBLE_01_05.md`
3. all five chapter concept files under `private/story/concept_arc_01_05/`
4. `private/story/world/story-bible/PART_BIBLE_P1.md`
5. `private/story/world/story-bible/ARC_MASTER_01_20.md`
6. `private/story/world/story-bible/CHARACTER_NETWORK_01_20.md`
7. `private/story/world/story-bible/CHAPTER_IMPLEMENTATION_CONTRACT.md`
8. `private/story/world/story-bible/chapters/CHAPTER_BLUEPRINT_CH01.md` through `CHAPTER_BLUEPRINT_CH05.md`
9. `private/story/world/design/sidequest-expansion-p1-p4.md`
10. `private/story/world/design/items-defense-recovery-50.md`
11. `private/story/world/presentation/PLAYTIME_ENDINGS_BRANCHING_SLIDES.md`
12. `private/content/data/chapters/ch01.json` through `ch05.json`
13. `private/content/data/npc.registry.json`
14. `private/content/data/inventory.items.json`
15. `private/content/data/stats.registry.json`
16. `private/content/ui/ch01.ui_flow.json` through `ch05.ui_flow.json`
17. current audits: `docs/ops/STORY_STRUCTURE_AUDIT.json`, `docs/ops/PART1_CHOICE_TRUTH.json`, `docs/ops/PART1_COMPLETION_PATH_AUDIT.json`

For P2-P4 compatibility only, consult `private/story/world/story-bible/PART_BIBLE_P2.md`, `PART_BIBLE_P3.md`, `PART_BIBLE_P4.md`, and `private/story/world/part2-4-ending-matrix-v1.md`. Do not propose edits to them.

## Required review

### A. Current-state diagnosis

Identify the top coherence failures or missing contracts, ordered by player impact. Every finding must cite exact files and, for chapter data, event/choice/item/NPC IDs. Explicitly test whether the many branches create durable consequences or merely converge cosmetically.

### B. P1 master concept

Propose a concise creative north star: genre promise, player fantasy, core dramatic question, moral axis, tonal boundaries, mystery policy, and what P1 resolves versus deliberately carries into P2. Show how each CH01-CH05 advances it and avoids episodic repetition.

### C. NPC character system

For every P1-relevant named NPC, provide a compact contract:

- identity and role
- personality type/archetype (use a practical writing taxonomy; MBTI may be optional metadata, never the sole characterization)
- public mask, private need, fear, lie/bias, non-negotiable value
- speech rhythm and forbidden voice drift
- relationship to the player at entry and possible exit states
- chapter function and forward arc into P2-P4

Then provide a relationship graph or matrix: trust, debt, ideological conflict, concealed information, dependence, and possible fracture. Flag registry/story-name mismatches.

### D. Items and quests

Classify current P1 items by mechanical use and narrative meaning. Identify decorative/dead items, redundant currencies, and items that should carry evidence, obligation, access, survival, or relationship consequences. Define a minimal quest model (main objective, optional obligation, discovery/evidence thread, extraction condition) that fits the existing data-driven runtime. Do not propose an MMO-style quest log unless evidence supports it.

### E. Branch and ending topology

Map at least three honest end-to-end P1 play lines from CH01 entry to CH05 ending using current flags/stats/items/NPC states. For each line show:

- defining decisions
- immediate cost
- delayed callback
- NPC relationship movement
- item/evidence movement
- final ending qualification
- exact weak or missing link in current data

Audit the five P1 endings for distinct meaning, earned setup, exclusivity/priority behavior, and P2 handoff. Recommend the smallest structural changes needed to make choices legible and consequences durable.

### F. P2-P4 foundation contract

Define the exact state P1 must hand off: route axes, NPC states, evidence/items, debts, settlement or faction reputation, unresolved mysteries, and outcome receipt. Keep the state set minimal and explain which values are canonical versus optional flavor.

### G. Decision packet

End with a short list of only the franchise-level decisions that require the user. For each, give 2-3 options, consequences, and your recommendation. Separate these from implementation details Codex can decide safely.

## Output format

Write in Korean. Use these sections:

1. 판정 요약
2. 현재 구현에서 확인된 사실
3. 치명도 순 발견사항 (file/ID evidence)
4. 권장 P1 마스터 콘셉트
5. CH01-CH05 드라마 기능표
6. NPC 성격/음성/관계 계약
7. 아이템/퀘스트 계약
8. 3개 이상 종단 선택 라인
9. 엔딩 및 P2-P4 전달 계약
10. 최소 수정 우선순위
11. 사용자 결정이 필요한 분기점

Be concrete enough that a subsequent implementation spec can be written from the report, but do not edit implementation files.
