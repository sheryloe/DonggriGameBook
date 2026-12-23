# Part 1 Toss In-App Feasibility Audit

- generated_at: 2026-08-15T04:18:02.861Z
- pass: false
- status: local_readiness_gap
- toss_inapp_candidate: false
- physical_toss_proven: false
- public_go_allowed: false
- manual_score_autofill_allowed: false
- scorecard_950_17_status: pending_manual

## Official Source Anchors

- apps_in_toss_webview_tutorial: https://developers-apps-in-toss.toss.im/tutorials/webview.html - The official Apps in Toss developer tutorial describes adding @apps-in-toss/web-framework to an existing web project and requires sandbox/real-device/Toss-app testing before release request.
- apps_in_toss_examples: https://github.com/toss/apps-in-toss-examples - The official examples repository includes WebView mini-app examples, including a game-oriented example and platform feature examples.
- apps_in_toss_ax: https://github.com/toss/apps-in-toss-ax - The Toss AppsInToss AX repository describes AppsInToss as a mini-app platform supporting WebView development.

## Checks

| id | status | evidence |
| --- | --- | --- |
| TOSS-001 | pass | @apps-in-toss/web-framework=2.10.8, locked=2.10.8 |
| TOSS-002 | pass | {"imports_web_framework":true,"app_name":true,"display_name":true,"vite_commands":true,"outdir_part1":true,"webview_game_type":true,"inline_media":true,"overscroll_disabled":true} |
| TOSS-010 | pass | {"present":true,"uses_shared_game_config":true,"part_id_p1":true,"app_id_p1":true,"out_dir_part1":true,"shared_factory_present":true,"shared_factory_define_config":true,"shared_factory_react_plugin":true} |
| TOSS-003 | pass | {"history_guard":true,"popstate_handler":true,"modal_boundary":true,"resume_gate":true} |
| TOSS-004 | pass | {"visibilitychange":true,"pagehide":true,"pageshow":true,"user_gesture_resume":true,"audio_debug":true} |
| TOSS-011 | fail | {"prologue_gate_attr":true,"initial_gesture_prime":true,"gesture_before_bgm_and_transition":false,"debug_event_contract":true} |
| TOSS-005 | pass | cdp=true, width=390, unlock=true, blocking=0, final=RESULT |
| TOSS-006 | pass | status=pending_manual, score=47, floor_proven=false |
| TOSS-007 | pass | pending=950-05/950-14/950-17/950-20, boardPublicGo=false |
| TOSS-008 | pass | public_go_allowed=false, manual_score_autofill_allowed=false |
| TOSS-009 | pass | physical_toss_proven=false, source=missing_real_device_or_sandbox_evidence, manual003=pending |

## Manual Proof Still Required

- Run a real 360-430px physical phone or Apps in Toss sandbox/Toss-like WebView session.
- Record first-three-minute score >= 90, back gesture behavior, scroll behavior, and audio unlock pass.
- Bind screenshot/video SHA-256 to the current manual-session challenge phrase through the asset manifest and proof sidecar.
- Import real PART1_MANUAL_EVIDENCE_FILLED.json only after the doctor reports import_ready=true.

## Reading

- Toss in-app readiness has a local evidence gap. Fix the failing check before the real sandbox/phone pass.
