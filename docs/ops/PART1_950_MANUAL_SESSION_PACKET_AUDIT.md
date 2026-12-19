# Part 1 950 Manual Session Packet Audit

- generated_at: 2026-07-13T22:34:19.414Z
- pass: true
- public_go_allowed: false
- self_test_false_go: false
- self_test_missing_phase: false

| id | status | requirement | evidence |
| --- | --- | --- | --- |
| PACKET-950-001 | pass | Packet must be generated from the current scorecard and keep Public GO closed. | packetPass=true, publicGo=false, readyPublic=false |
| PACKET-950-002 | pass | Packet must cover every current unproven scorecard item. | scorecardPending=950-05,950-14,950-17,950-20, packetItems=950-05,950-14,950-17,950-20 |
| PACKET-950-003 | pass | Current pending items must be the four known manual-only gaps. | known=950-05,950-14,950-17,950-20, pending=950-05,950-14,950-17,950-20 |
| PACKET-950-004 | pass | Operator phases must include MANUAL-001/002/003, RELEASE-001, and GOAL-001. | gates=GOAL-001,MANUAL-001,MANUAL-002,MANUAL-003,RELEASE-001 |
| PACKET-950-005 | pass | Every operator phase must include artifacts, commands, checklist, fail-stop rules, and owner input fields. | phases=4 |
| PACKET-950-006 | pass | Run order and phase commands must include TTS comparison refresh, manual TTS, physical mobile, import, post-manual review, scorecard, final closure, and completion path. | missingFragments=none |
| PACKET-950-007 | pass | All npm commands referenced by the packet must exist in package.json. | missingCommands=none |
| PACKET-950-008 | pass | No-fabrication guards must block auto-filled scores, desktop-only mobile proof, premature review, premature GO, and goal closure from total alone. | guardTextLength=1690 |
| PACKET-950-009 | pass | Packet must align with closeout board readiness and Manual GO Kit no-autofill boundary. | boardPass=true, boardReadyManual=true, goKitPublic=false, autofill=false |
| PACKET-950-010 | pass | Scorecard must have no automatic item below floor but still require manual proof before completion. | automaticBelow=0, manualOnly=4, allProven=false |
| PACKET-950-011 | pass | Filled manual evidence template must be current with the manual evidence packet and audited before the manual session packet can be trusted. | packetGenerated=2026-07-13T22:15:18.342Z, templateGenerated=2026-07-13T22:15:18.342Z, templateAudit=true, packetCurrent=true |
| PACKET-950-012 | pass | TTS comparison packet, export template, and listening console must be refreshed/audited before manual evidence import, and the filled template must reference the same comparison packet. | ttsFresh=true, templateCurrent=true, consoleFresh=true, packetAt=2026-07-13T22:15:18.202Z, consoleAt=2026-07-13T22:15:18.202Z, templateComparisonAt=2026-07-13T22:15:18.202Z, order=0/1/2/13/15/17/18 |
| PACKET-950-012A | pass | Mobile/Toss capture console must be refreshed/audited with the current challenge before manual evidence import. | consoleFresh=true, current=true, primary=http://192.168.219.108:5173/?manualCapture=1, order=8/9/13 |
| PACKET-950-012B | pass | Mobile/Toss capture export audit must run after the capture console and before filled manual evidence import. | exportReady=true, packetStatus=waiting_for_operator_export, present=false, order=9/11/12/13 |
| PACKET-950-012C | pass | Mobile/Toss capture apply guard must run after TTS human export audit and before manual evidence import. | applyReady=true, packetStatus=waiting_for_operator_export, export=false, writes=false, order=20/21/22/23/31 |
| PACKET-950-013 | pass | Manual evidence doctor must run after asset hashing and before manual evidence import. | order=28/29/30/31 |
