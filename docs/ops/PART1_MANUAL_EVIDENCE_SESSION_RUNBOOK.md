# Part 1 950+ 수동 증거 세션 Runbook

- generated_at: 2026-08-12T22:17:20.591Z
- public_go_allowed: false
- scorecard: 954/1000
- floor_proven: 16/20
- all_items_48_plus_proven: false
- pending_scorecard_items: 950-05, 950-14, 950-17, 950-20
- manual_evidence_doctor_status: missing_input
- manual_evidence_field_checklist: 15/15 pending
- pending_blocker_count: 5
- runtime_audio_set_fingerprint: f50b39a7dbdf132df11e3c5e2ddd892a1def802d3a161c353e013ecb12c0d86a

## 목적

이 runbook은 954/1000에서 멈춘 상태를 20/20 항목 48점 이상 증명으로 끌어올리기 위한 10단계 실행 순서다. 자동 점수는 이미 950을 넘었지만, 실제 인간 TTS 청취, 실제 모바일/Toss-like WebView 증거, post-manual review, final closure가 들어오기 전에는 Public GO를 열지 않는다.

## 남은 950 항목

| id | score | title | next_action |
| --- | --- | --- | --- |
| 950-05 | 40 | Fairness and trust parity | After BGM, TTS, and Mobile/Toss exports are imported/applied, run npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json, then npm run qa:part1:post-manual-98 -- --require-ready, then npm run qa:part1:950-scorecard. |
| 950-14 | 40 | TTS human listening readiness | After BGM closeout is valid, run npm run ops:part1:tts-evidence-closeout, open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html, human-listen all 20 locked lines, download PART1_TTS_20LINE_COMPARISON_EXPORT.json, then run npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening so the runner checks default download candidates and internally runs npm run ops:part1:import-tts-listening, npm run qa:part1:tts-human-listening-export, npm run ops:part1:apply-tts-comparison, and the real evidence doctor when the export is valid. Use an explicit --input only after intentionally selecting an exact numbered browser download. |
| 950-17 | 47 | Toss/WebView back behavior | After TTS closeout is valid, run npm run ops:part1:mobile-toss-evidence-closeout, open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html, run a real 360-430px physical/Toss-like session, save screenshot/video assets, run npm run ops:part1:evidence-assets, run npm run ops:part1:evidence-asset-proof-bind with the exact asset/challenge transcript after real visual inspection, download PART1_MOBILE_TOSS_CAPTURE_EXPORT.json, then run npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture so the runner checks default download candidates and internally runs npm run ops:part1:import-mobile-toss-capture, npm run qa:part1:mobile-toss-capture-export, npm run ops:part1:apply-mobile-toss-capture, and the real evidence doctor when TTS and Mobile/Toss evidence are valid. Use an explicit --input only after intentionally selecting an exact numbered browser download. |
| 950-20 | 40 | Release evidence and no-false-GO boundary | After all manual lanes are real-proof ready, run npm run qa:part1:950-scorecard, npm run qa:part1:completion-path, node scripts/write-part1-release-candidate-manifest.mjs, and npm run qa:part1:release-candidate before any completion claim. |

## 필드 체크리스트

| id | gate | status | target | ready_when |
| --- | --- | --- | --- | --- |
| FIELD-001 | MANUAL-001 | pending | tts.rows_detail[0..19].total | 20 human listening scores exist and average is >= 90 |
| FIELD-002 | MANUAL-001 | pending | tts.rows_detail[0..19].acting/korean/scene/technical/runtime | all reviewer sub-scores are filled from real listening, not autofill |
| FIELD-003 | MANUAL-001 | pending | tts.critical_defect_count and rows_detail[].note | critical_defect_count is 0 and every risk note is resolved |
| FIELD-004 | MANUAL-002 | pending | regeneration.keep_runtime_rows/promote_chatterbox_rows/regen_candidate_rows/waiver_rows | exactly 20 runtime/Chatterbox decisions are present |
| FIELD-005 | MANUAL-002 | pending | regeneration.decision_owner and regeneration.notes | owner and notes explain every regen or waiver decision |
| FIELD-006 | MANUAL-002 | pending | tts.runtime_audio_set_fingerprint and rows_detail[].runtime_sha256 | fingerprint and row hashes match the current comparison packet |
| FIELD-007 | MANUAL-003 | pending | mobile.device_model, mobile.os_browser, mobile.viewport_width | physical phone or Toss-like WebView is 360-430px wide |
| FIELD-008 | MANUAL-003 | pending | mobile.first_three_minute_score | first-three-minute human score is >= 90 |
| FIELD-009 | MANUAL-003 | pending | mobile.test_started_at, mobile.audio_unlock_observed_at, mobile.first_three_minute_completed_at | timestamps are ISO-like; completion is at least 180 seconds after session start |
| FIELD-010 | MANUAL-003 | pending | mobile.screenshot_sha256 or mobile.video_sha256 | at least one SHA-256 matches docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json |
| FIELD-011 | MANUAL-003 | pending | mobile.audio_unlock_result, mobile.public_test_decision, mobile.notes | audio_unlock_result=pass, public_test_decision=go, notes include concrete audio/navigation/scroll/viewport/hash observations |
| FIELD-012 | IMPORT | pending | template_only=false and public_test_ready=true | all MANUAL gates pass; otherwise keep Public GO closed |
| FIELD-013 | MANUAL-003 | pending | manual_session_challenge.* and mobile notes | current challenge phrase is visible in screenshot/video and repeated in filled JSON notes |
| FIELD-014 | MANUAL-003 | pending | asset_manifest.files[].visible_text_transcript | matched screenshot/video asset sidecar transcript contains the current challenge phrase with operator_visual_ack=true |
| FIELD-015 | MANUAL-003 | pending | docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json | challenge nonce, phrase, and source hash match the current packet, TTS comparison, and 950 scorecard |

## 입력 산출물

| artifact | exists | sha256 |
| --- | --- | --- |
| docs/ops/PART1_950_SCORECARD_AUDIT.json | true | 80c629f54d810f8f51cc0557643e73f4db4e9b6415d62c36dc487dbbbef53835 |
| docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.json | true | 0b203550b02e0e98b0fb96d470ed2fe42fbfc448136d6e6da436071af1bb49f9 |
| docs/ops/PART1_950_MANUAL_SESSION_PACKET.json | true | b08059876375ae2008c1298aed2481eb0880d9f88e71deee4874a1d1f8000558 |
| docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json | true | 73a115d250a1c6bb7de58f4327304c75bac7e45db46133e6ac1abb95e4a96935 |
| docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json | true | 2219b7cea284d539fa85bea9a7efbf7e89b43dcabc21ad2ebbd3ed0d8edb8651 |
| docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json | true | bc4ba257069ee9130855fe56c6da3834f8902823f993e677979bf8ad2b070525 |
| docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.json | true | d5a06aa6da52efb4c88129d61ab5cca7b6612801bba21f4f6f03d7b108b6bf38 |
| docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json | true | 9be2f4a7d9e7a961367d9d7c81aeadda96040cd16f99403a1ef965f8a77da308 |
| docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json | true | c703cbd06924449fcc2ed563d2672ed454ef5b23831e6e9e934a3724f7669bcf |
| docs/ops/PART1_MANUAL_GO_KIT.json | true | fab435f40aaa76e1e8c07b99336bf7e0156f306357e4eb6e32b39e97dc60df7c |
| docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.json | true | 8cc3b30f42cbdaf4221aaa11a5ad1caac391cc02517cdb323a7b5c5fe40dfddb |
| docs/ops/PART1_GOAL_BLOCKER_AUDIT.json | true | d1e4afff1ba04b01c2be7496ab0ea190c978d0881252ed0a4340b415495a3dbb |

## 10단계 해결 순서

1. Refresh the 950 scorecard and open the run surfaces
   - Confirm conservative_total >= 950, floor_proven is still 16/20 until real evidence, then open the Manual GO Kit, session packet, doctor, workbench, and TTS comparison packet.
2. Verify TTS source fingerprint before listening
   - Confirm runtime_audio_set_fingerprint matches the current TTS comparison packet and filled template source fingerprint.
3. Score all 20 TTS lines by human listening
   - Fill acting, Korean, scene, technical, runtime, total, and note fields for all 20 rows; average must be >=90 and critical defects must be 0.
4. Record runtime versus Chatterbox decisions
   - Choose keep_runtime, promote_chatterbox, regen_candidate, or waiver for exactly 20 rows and add owner notes for regen or waiver.
5. Run physical mobile or Toss-like WebView playthrough
   - Use a real 360-430px phone/WebView, play the first 3 minutes, record score >=90, back/scroll behavior, and audio unlock pass.
6. Capture and hash screenshot or video proof
   - Place screenshot/video under docs/ops/manual-evidence-assets, run the asset manifest, and link at least one SHA-256 from the filled evidence JSON.
7. Run the manual evidence doctor before import
   - Run ops and QA doctor commands; import only when status is import_ready, real_evidence_ready is true, and field_checklist_pending is 0.
8. Import the filled evidence and rerun public gates
   - Import docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json, then rerun gates and manual proof audits; keep Public GO closed if any gate is pending.
9. Run post-manual Gemini and director review
   - Generate the post-manual review packet and Gemini prompt only after imported real evidence is ready, then create the director status JSON from real reviewer evidence.
10. Rerun 950 scorecard, final closure, and completion path
   - Require 20/20 floor-proven scorecard, fresh release candidate, passing final evidence closure, and completion path before declaring the goal done.

## 수동 증거 후속 명령

- `npm run ops:part1:manual-workbench`
- `npm run qa:part1:manual-workbench`
- `npm run qa:part1:manual-workbench-session`
- `npm run ops:part1:manual-session`
- `npm run qa:part1:manual-session`
- `npm run ops:part1:manual-go-kit`
- `npm run qa:part1:manual-go-kit`
- `npm run ops:part1:evidence-assets`
- `npm run qa:part1:evidence-assets`
- `npm run ops:part1:manual-evidence-doctor`
- `npm run qa:part1:manual-evidence-doctor`
- `npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`
- `npm run qa:part1:gates`
- `npm run ops:part1:post-manual-template`
- `npm run qa:part1:post-manual-template`
- `node scripts/write-part1-release-candidate-manifest.mjs`
- `npm run qa:part1:release-candidate`
- `npm run qa:part1:post-manual-contract`
- `npm run ops:part1:post-manual-review-packet`
- `npm run qa:part1:post-manual-review-packet`
- `npm run ops:part1:post-manual-gemini-prompt`
- `npm run qa:part1:post-manual-gemini-prompt`
- `create docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json from the template using real reviewer evidence`
- `node scripts/verify-part1-post-manual-98-status.mjs --self-test-stale-review-fingerprint`
- `npm run qa:part1:post-manual-98 -- --require-ready`
- `npm run qa:part1:950-scorecard`
- `npm run qa:part1:98-evidence`
- `npm run qa:part1:goal`
- `npm run qa:part1:final-evidence-closure`
- `npm run qa:part1:completion-path`
- `npm run ops:part1:tts-export-template`
- `npm run qa:part1:tts-export-template`
- `npm run qa:part1:tts-export-template-negative`
- `npm run ops:part1:evidence-asset-proof-templates`
- `npm run qa:part1:evidence-asset-proof-templates`
- `npm run ops:part1:evidence-asset-proof-bind`
- `npm run qa:part1:evidence-asset-proof-bind`
- `npm run qa:part1:evidence-asset-proof-bind-negative`

## 판정 기준

- TTS selected average는 90 이상이어야 한다.
- TTS critical defect는 0이어야 한다.
- regen_needed 또는 waive 선택 시 owner와 근거 note가 필요하다.
- 실제 모바일 viewport는 360-430px이어야 한다.
- mobile first-three-minute score는 90 이상이어야 한다.
- mobile audio unlock은 pass여야 한다.
- screenshot/video 증거가 있으면 SHA-256과 manifest link가 있어야 한다.
- post-manual Gemini/director review는 실제 수동 증거 fingerprint를 사용해야 한다.
- 모든 조건이 닫힌 뒤에만 950 scorecard, final evidence closure, completion path를 다시 실행한다.

## 현재 판정

현재 runbook은 증거 입력 준비 상태만 증명한다. Public GO를 증명하지 않는다.
