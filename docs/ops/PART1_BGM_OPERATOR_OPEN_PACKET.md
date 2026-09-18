# Part 1 BGM Operator Open Packet

- generated_at: 2026-07-14T07:21:26.185Z
- status: operator_open_packet_ready_waiting_for_real_bgm_export
- operator_can_start: true
- release_evidence_score: 787/1000
- conservative_total: 954/1000
- items_floor_proven: 16/20
- current_action: create_bgm_context_export
- browser_playback_proven: false
- public_go_allowed: false

## Open Targets

| id | path | file URL | why |
| --- | --- | --- | --- |
| operator-open-packet | `docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html` | file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html | Start here so the BGM listening/export work has one visible cockpit. |
| current-action-cockpit | `docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.html` | file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/docs/ops/PART1_REAL_EVIDENCE_CURRENT_ACTION.html | Confirms the single allowed next action and score boundary. |
| bgm-evidence-session-launcher | `docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html` | file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html | Shows BGM readiness, command order, and no-fabrication rules. |
| bgm-context-run-sheet | `docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html` | file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html | Gives the chronological context before scoring the music. |
| bgm-listening-console | `docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html` | file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html | The only place to human-listen the 8 tracks and download the real BGM export. |

## Command Order

1. `npm run ops:part1:bgm-operator-open-packet` - This packet is refreshed from the current scorecard, BGM console audit, launcher, technical preflight, closeout runner, and current-action cockpit.
2. `npm run qa:part1:bgm-operator-open-packet` - The packet proves it did not claim browser playback, score lift, or GO.
3. `npm run ops:part1:bgm-evidence-session` - BGM session launcher and listening console are refreshed.
4. `npm run qa:part1:bgm-evidence-session` - Launcher routing and BGM evidence session guards pass.
5. `open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html` - The operator listens to all 8 tracks until playback, scene-fit rationale, and all fields pass, then downloads PART1_BGM_CHRONO_LISTENING_EXPORT.json.
6. `npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening` - Only after the real browser export exists, the closeout runner may import context and advance to TTS.
7. `npm run qa:part1:bgm-evidence-closeout` - The closeout runner status is audited before any TTS step starts.

## Hard Stops

- Do not claim all-items 48+/50 until the scorecard says all_items_48_plus_proven=true.
- Do not treat conservative_total as release readiness.
- Do not claim browser playback proof from this static packet.
- Do not create or edit BGM/TTS/Mobile/manual operator exports without real operator action.
- Do not mark Public GO, app GO, release GO, or goal completion from this packet.
