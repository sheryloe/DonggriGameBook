# Part 1 BGM Operator Open Packet Audit

- generated_at: 2026-07-14T07:21:27.237Z
- pass: true
- status: bgm_operator_open_packet_ready
- self_tests: none
- expected_rejected: null
- public_go_allowed: false

| id | status | evidence |
| --- | --- | --- |
| BGM-OPEN-001 | pass | schema=donggrol.part1.bgm_operator_open_packet.v1, status=operator_open_packet_ready_waiting_for_real_bgm_export, operator=true, action=create_bgm_context_export, doctor=create_bgm_context_export |
| BGM-OPEN-002 | pass | public=false, app=false, release=false, proof=false, lift=false, final=false |
| BGM-OPEN-003 | pass | release=787, conservative=954, usage=product_value_tracking_not_release_readiness, all=false |
| BGM-OPEN-004 | pass | packetConsole=2026-07-14T07:21:17.008Z, currentConsole=2026-07-14T07:21:17.008Z |
| BGM-OPEN-005 | pass | tech=true, tracks=8, audio=8, srcs=8, contract=true, sceneFit=true, playback=true |
| BGM-OPEN-006 | pass | targets=operator-open-packet,current-action-cockpit,bgm-evidence-session-launcher,bgm-context-run-sheet,bgm-listening-console |
| BGM-OPEN-007 | pass | npm run ops:part1:bgm-operator-open-packet  npm run qa:part1:bgm-operator-open-packet  npm run ops:part1:bgm-evidence-session  npm run qa:part1:bgm-evidence-session   docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening  npm run qa:part1:bgm-evidence-closeout  |
| BGM-OPEN-008 | pass | mode=static_console_audio_binding_only_no_playwright, playback=false, playwright=false |
| BGM-OPEN-009 | pass | repo=false, downloads=false, closeout=waiting_for_operator_download |
| BGM-OPEN-010 | pass | package script presence |
