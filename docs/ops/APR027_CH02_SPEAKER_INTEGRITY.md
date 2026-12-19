# APR-027 CH02 Speaker Integrity

- pass: true
- approved corrections: 3
- source/runtime.events/runtime.events_by_id speaker rows: 33/33/33
- issue counts: 0/0/0

| Check | Pass | Detail |
| --- | --- | --- |
| CH02-SPEAKER-001 | true | registry resolves npc_jung_noah=정노아/CH02 and npc_han_somyeong=한소명/CH04 |
| CH02-SPEAKER-002 | true | source speaker metadata registry match 33/33; expected rows=33 |
| CH02-SPEAKER-003 | true | source Jung Noah canonical blocks 5/5 |
| CH02-SPEAKER-004 | true | exactly the three approved blocks use npc_jung_noah and CH02 has zero npc_han_somyeong speaker bindings |
| CH02-SPEAKER-005 | true | runtime.events speaker metadata registry match 33/33 |
| CH02-SPEAKER-006 | true | runtime.events_by_id speaker metadata registry/key match 33/33 |
| CH02-SPEAKER-007 | true | private CH02 events and runtime.events are exact semantic peers |
| CH02-SPEAKER-008 | true | private CH02 events derive the exact runtime.events_by_id map |
| CH02-SPEAKER-009 | true | runtime Jung Noah blocks events/events_by_id=5/5 |

