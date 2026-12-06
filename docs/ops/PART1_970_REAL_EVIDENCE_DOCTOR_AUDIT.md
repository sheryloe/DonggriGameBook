# Part 1 970 Real Evidence Doctor Audit

- generated_at: 2026-07-14T23:10:50.967Z
- pass: true
- status: doctor_ready_real_evidence_pending
- public_go_allowed: false
- manual_score_autofill_allowed: false

| id | status | evidence |
| --- | --- | --- |
| DOCTOR-001 | pass | schema=donggrol.part1.970_real_evidence_doctor.v1, public=false, app=false, release=false, autofill=false, goal=false |
| DOCTOR-002 | pass | current=954, floor=16, all=false |
| DOCTOR-003 | pass | lanes=950-05,950-14,950-17,950-20 |
| DOCTOR-004 | pass | exports=BGM,MOBILE_TOSS,TTS |
| DOCTOR-005 | pass | commands=22/22 |
| DOCTOR-006 | pass | next=create_bgm_context_export, command=run npm run ops:part1:bgm-operator-open-packet, open docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html, run npm run qa:part1:bgm-operator-open-packet, then run npm run ops:part1:bgm-evidence-session, open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html, run npm run qa:part1:bgm-evidence-session, then open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, run npm run qa:part1:bgm-technical-preflight, open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, export/download PART1_BGM_CHRONO_LISTENING_EXPORT.json, then run npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening so the closeout runner checks default download candidates, imports the real export, audits it, and reruns the real evidence doctor, then npm run qa:part1:bgm-evidence-closeout |
| DOCTOR-007 | pass | doctorKickoff=2026-07-13T19:07:03.702Z, kickoff=2026-07-13T19:07:03.702Z |
| DOCTOR-008 | pass | policy=This doctor only diagnoses current evidence state.
It must not create or alter BGM/TTS/Mobile operator exports.
It must not lift scores, fill manual evidence, or mark Public GO/app GO/release GO.
It must keep completion false until scorecard, final closure, release freshness, and completion path prove the goal. |
| DOCTOR-009 | pass | assetHash=4, assetBind=5, mobileImport=6 |
| DOCTOR-010 | pass | next=run npm run ops:part1:bgm-operator-open-packet, open docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html, run npm run qa:part1:bgm-operator-open-packet, then run npm run ops:part1:bgm-evidence-session, open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html, run npm run qa:part1:bgm-evidence-session, then open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, run npm run qa:part1:bgm-technical-preflight, open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, export/download PART1_BGM_CHRONO_LISTENING_EXPORT.json, then run npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening so the closeout runner checks default download candidates, imports the real export, audits it, and reruns the real evidence doctor, then npm run qa:part1:bgm-evidence-closeout, ladder=npm run ops:part1:bgm-operator-open-packet, then open docs/ops/PART1_BGM_OPERATOR_OPEN_PACKET.html, then npm run qa:part1:bgm-operator-open-packet, then npm run ops:part1:bgm-evidence-session, then open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html, then npm run qa:part1:bgm-evidence-session, then open docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html, then npm run qa:part1:bgm-technical-preflight, then open docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html, then npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening, then npm run qa:part1:bgm-evidence-closeout |
| DOCTOR-011 | pass | next=, ladder=npm run ops:part1:tts-evidence-closeout, then open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html, then npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening, which internally runs npm run ops:part1:import-tts-listening, npm run qa:part1:tts-human-listening-export, and npm run ops:part1:apply-tts-comparison when the real export is valid, then npm run qa:part1:tts-evidence-closeout |
| DOCTOR-012 | pass | next=, ladder=npm run ops:part1:mobile-toss-evidence-closeout, then open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html, then npm run ops:part1:evidence-assets, then npm run ops:part1:evidence-asset-proof-bind with the real asset/challenge transcript, then npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture, which internally runs npm run ops:part1:import-mobile-toss-capture, npm run qa:part1:mobile-toss-capture-export, and npm run ops:part1:apply-mobile-toss-capture when TTS and Mobile/Toss evidence are valid, then npm run qa:part1:mobile-toss-evidence-closeout |
