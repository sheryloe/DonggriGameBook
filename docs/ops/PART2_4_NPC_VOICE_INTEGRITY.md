# P2-P4 NPC Voice Integrity Audit

- pass: true
- fallback speaker rows: 0
- final casting / human voice quality: pending
- release GO: false

| Check | Pass | Detail |
| --- | --- | --- |
| NPC-VOICE-001 | true | dialogue blocks=299 |
| NPC-VOICE-002 | true | unregistered non-empty speaker IDs=0 |
| NPC-VOICE-003 | true | speaker label/registry drift=0 |
| NPC-VOICE-004 | true | private/runtime dialogue speaker rows are hash-identical |
| NPC-VOICE-P2 | true | P2 invalid=0 fallback=0 |
| NPC-VOICE-P3 | true | P3 invalid=0 fallback=0 |
| NPC-VOICE-P4 | true | P4 invalid=0 fallback=0 |
| NPC-VOICE-008 | true | empty speaker IDs remain explicit fallback rows; final casting still requires human approval |
