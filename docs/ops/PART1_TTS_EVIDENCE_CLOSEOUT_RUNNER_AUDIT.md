# Part 1 TTS Evidence Closeout Runner Audit

- generated_at: 2026-07-14T07:18:21.579Z
- pass: true
- report_pass: true
- status: tts_evidence_closeout_runner_ready
- expected_rejected: null
- public_go_allowed: false
- manual_score_autofill_allowed: false

## Checks

| id | status | evidence |
| --- | --- | --- |
| TTS-CLOSEOUT-001 | pass | schema=donggrol.part1.tts_evidence_closeout_runner_status.v1, status=waiting_for_bgm_context |
| TTS-CLOSEOUT-002 | pass | ops:part1:tts-listening-console  qa:part1:tts-listening-console  ops:part1:import-tts-listening  qa:part1:tts-human-listening-export  ops:part1:970-real-evidence-doctor  qa:part1:970-real-evidence-doctor  ops:part1:tts-listening-console  qa:part1:tts-listening-console  |
| TTS-CLOSEOUT-003 | pass | public=false, app=false, release=false, autofill=false, lift=false, substitute=false |
| TTS-CLOSEOUT-004 | pass | status=waiting_for_bgm_context, bgm=false, ttsReady=false, apply=false, doctorNext=create_bgm_context_export |
| TTS-CLOSEOUT-005 | pass | bgm=false, target=false, status=waiting_for_bgm_context |
| TTS-CLOSEOUT-006 | pass | present=0, checked=6 |

## Errors

- none
