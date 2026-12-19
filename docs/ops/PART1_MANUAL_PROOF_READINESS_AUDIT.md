# Part 1 수동 증거 준비도 감사

- 생성 시각: 2026-09-02T04:26:00.887Z
- 감사 통과: false
- 채워진 수동 증거 수신 준비: false
- 공개 테스트 GO 증명: false
- 아직 대기 중인 수동 게이트: MANUAL-001, MANUAL-002, MANUAL-003

## 검사

| ID | 상태 | 요구사항 | 증거 |
|---|---|---|---|
| MANUAL-PROOF-001 | 실패 (fail) | 수동 증거 입력 패킷이 구조적으로 사용 가능하다. | packet=donggrol.part1.manual_evidence_packet.v1, packetAudit=false, tts=20, audio=0, scoreFields=20 |
| MANUAL-PROOF-002 | 통과 (pass) | 수동 증거 importer가 manifest-linked fixture를 받고 invalid, low TTS average, critical TTS defect, regeneration no-notes, unknown regeneration decision, mobile low score, mobile audio fail, mobile viewport out-of-range, unlinked hash, stale packet, future/reverse timestamp fixture를 거부한다. | contractExit=0, assetManifestRequired=true, validReady=true, linkedAssetReady=true, linkedManual003=pass, invalidRejected=true, lowTtsAverageRejected=true, criticalTtsDefectRejected=true, regenerationNoNotesRejected=true, regenerationUnknownDecisionRejected=true, mobileLowScoreRejected=true, mobileAudioFailRejected=true, mobileViewportRejected=true, unlinkedAssetRejected=true, stalePacketRejected=true, futureTimestampRejected=true, reverseTimestampRejected=true |
| MANUAL-PROOF-003 | 통과 (pass) | 현재 수동 상태는 MANUAL-001/002/003을 pending으로 추적하고 있다. | decision=pending, publicReady=false, gates=MANUAL-001:pending,MANUAL-002:pending,MANUAL-003:pending |
| MANUAL-PROOF-004 | 통과 (pass) | 실제 수동 증거 전까지 공개 테스트 GO가 열리지 않으며, forged manual pass 상태도 public gate verifier가 거부한다. | publicReady=false, postManual98=false, forgedManualRejected=true, forgedPublicReady=false |
| MANUAL-PROOF-005 | 통과 (pass) | 수동 증거 후 98+ 감독단 status 계약이 점수, 렌즈, 수동 증거 필드를 명확히 요구한다. | contractExit=0, schema=donggrol.part1.director_98_post_manual_status.v1, lenses=6, minFlash=98, minPro=98, staleFingerprintRejected=true |
| MANUAL-PROOF-006 | 통과 (pass) | 수동 증거 후 status 템플릿은 실제 status로 오사용해도 verifier가 거부한다. | templateAudit=true, target=docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json, misuseRejected=pass |
| MANUAL-PROOF-007 | 통과 (pass) | 실제 모바일 screenshot/video SHA-256 해시를 계산하는 manifest 도구가 준비되어 있다. | assetAuditExit=0, assetAudit=true, files=0, readyForHashEntry=false, publicGo=false |
| MANUAL-PROOF-008 | 통과 (pass) | 수동 증거 후 review packet이 verifier와 같은 구체 산출물 증거 계약을 요구한다. | packetExit=0, packetSchema=donggrol.part1.post_manual_98_review_packet.v2, packetReady=false, auditExit=0, auditPass=true, checks=9, failed=0 |
| MANUAL-PROOF-009 | 통과 (pass) | 실제 증거 후속 명령은 존재하는 npm script 또는 script 파일을 참조한다. | commands=37, missing=none |
| MANUAL-PROOF-010 | 통과 (pass) | legacy release-review importer는 manifest-linked 모바일 asset 증거 없이는 공개 테스트 GO를 열 수 없다. | contractExit=0, schema=donggrol.part1.release_review_results.v2, assetManifestRequired=true, linkedReady=true, linkedManual003=pass, unlinkedRejected=true, legacyRejected=true |
| MANUAL-PROOF-011 | 통과 (pass) | 실제 증거 후속 명령은 evidence-assets, import, gates, 수동 증거 후 review, 수동 증거 후 98, final completion-path 순서를 유지한다. | sequence=37, audited=37, failures=none |

## 필수 수동 게이트

| 게이트 | 상태 | 산출물 | 입력 필드 |
|---|---|---|---|
| MANUAL-001 | 대기 (pending) | docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md | listener, device_or_headphones, score_total, score_average, critical_defect_count, regeneration_notes |
| MANUAL-002 | 대기 (pending) | docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html; docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md | candidate_count, selected_line_ids, waiver_reason, decision_owner |
| MANUAL-003 | 대기 (pending) | docs/ops/PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md | device_model, os_browser, viewport_width, first_three_minute_score, test_started_at, audio_unlock_observed_at, screenshot_sha256, video_sha256, audio_unlock_result, public_test_decision, notes |

## 실제 증거 입력 후

- `npm run ops:part1:manual-workbench`
- `npm run qa:part1:manual-workbench`
- `npm run qa:part1:manual-workbench-session`
- `npm run ops:part1:tts-export-template`
- `npm run qa:part1:tts-export-template`
- `npm run qa:part1:tts-export-template-negative`
- `npm run ops:part1:manual-session`
- `npm run qa:part1:manual-session`
- `npm run ops:part1:manual-go-kit`
- `npm run qa:part1:manual-go-kit`
- `npm run ops:part1:evidence-assets`
- `npm run qa:part1:evidence-assets`
- `npm run ops:part1:evidence-asset-proof-templates`
- `npm run qa:part1:evidence-asset-proof-templates`
- `npm run ops:part1:evidence-asset-proof-bind`
- `npm run qa:part1:evidence-asset-proof-bind`
- `npm run qa:part1:evidence-asset-proof-bind-negative`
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
- `npm run qa:part1:gates`
- `node scripts/write-part1-release-candidate-manifest.mjs`
- `npm run qa:part1:release-candidate`
- `npm run qa:part1:98-evidence`
- `npm run qa:part1:goal`
- `npm run qa:part1:completion-path`

## 후속 명령 감사

| 명령 | 유형 | 대상 | 존재 |
|---|---|---|---|
| npm run ops:part1:manual-workbench | npm | ops:part1:manual-workbench | 통과 (true) |
| npm run qa:part1:manual-workbench | npm | qa:part1:manual-workbench | 통과 (true) |
| npm run qa:part1:manual-workbench-session | npm | qa:part1:manual-workbench-session | 통과 (true) |
| npm run ops:part1:tts-export-template | npm | ops:part1:tts-export-template | 통과 (true) |
| npm run qa:part1:tts-export-template | npm | qa:part1:tts-export-template | 통과 (true) |
| npm run qa:part1:tts-export-template-negative | npm | qa:part1:tts-export-template-negative | 통과 (true) |
| npm run ops:part1:manual-session | npm | ops:part1:manual-session | 통과 (true) |
| npm run qa:part1:manual-session | npm | qa:part1:manual-session | 통과 (true) |
| npm run ops:part1:manual-go-kit | npm | ops:part1:manual-go-kit | 통과 (true) |
| npm run qa:part1:manual-go-kit | npm | qa:part1:manual-go-kit | 통과 (true) |
| npm run ops:part1:evidence-assets | npm | ops:part1:evidence-assets | 통과 (true) |
| npm run qa:part1:evidence-assets | npm | qa:part1:evidence-assets | 통과 (true) |
| npm run ops:part1:evidence-asset-proof-templates | npm | ops:part1:evidence-asset-proof-templates | 통과 (true) |
| npm run qa:part1:evidence-asset-proof-templates | npm | qa:part1:evidence-asset-proof-templates | 통과 (true) |
| npm run ops:part1:evidence-asset-proof-bind | npm | ops:part1:evidence-asset-proof-bind | 통과 (true) |
| npm run qa:part1:evidence-asset-proof-bind | npm | qa:part1:evidence-asset-proof-bind | 통과 (true) |
| npm run qa:part1:evidence-asset-proof-bind-negative | npm | qa:part1:evidence-asset-proof-bind-negative | 통과 (true) |
| npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json | npm | ops:part1:import-evidence | 통과 (true) |
| npm run qa:part1:gates | npm | qa:part1:gates | 통과 (true) |
| npm run ops:part1:수동 증거 후-template | npm | ops:part1:수동 증거 후-template | 통과 (true) |
| npm run qa:part1:수동 증거 후-template | npm | qa:part1:수동 증거 후-template | 통과 (true) |
| node scripts/write-part1-release-candidate-manifest.mjs | node | scripts/write-part1-release-candidate-manifest.mjs | 통과 (true) |
| npm run qa:part1:release-candidate | npm | qa:part1:release-candidate | 통과 (true) |
| npm run qa:part1:수동 증거 후-contract | npm | qa:part1:수동 증거 후-contract | 통과 (true) |
| npm run ops:part1:수동 증거 후-review-packet | npm | ops:part1:수동 증거 후-review-packet | 통과 (true) |
| npm run qa:part1:수동 증거 후-review-packet | npm | qa:part1:수동 증거 후-review-packet | 통과 (true) |
| npm run ops:part1:수동 증거 후-gemini-prompt | npm | ops:part1:수동 증거 후-gemini-prompt | 통과 (true) |
| npm run qa:part1:수동 증거 후-gemini-prompt | npm | qa:part1:수동 증거 후-gemini-prompt | 통과 (true) |
| create docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json from the template using real reviewer evidence | operator-action |  | 통과 (true) |
| node scripts/verify-part1-수동 증거 후-98-status.mjs --self-test-stale-review-fingerprint | node | scripts/verify-part1-수동 증거 후-98-status.mjs | 통과 (true) |
| npm run qa:part1:수동 증거 후-98 -- --require-ready | npm | qa:part1:수동 증거 후-98 | 통과 (true) |
| npm run qa:part1:gates | npm | qa:part1:gates | 통과 (true) |
| node scripts/write-part1-release-candidate-manifest.mjs | node | scripts/write-part1-release-candidate-manifest.mjs | 통과 (true) |
| npm run qa:part1:release-candidate | npm | qa:part1:release-candidate | 통과 (true) |
| npm run qa:part1:98-evidence | npm | qa:part1:98-evidence | 통과 (true) |
| npm run qa:part1:goal | npm | qa:part1:goal | 통과 (true) |
| npm run qa:part1:completion-path | npm | qa:part1:completion-path | 통과 (true) |

현재는 수동 증거를 받을 준비만 되어 있으며, 실제 사람 청취와 실기기 모바일/audio 증거가 들어오기 전까지 공개 테스트 GO는 열리지 않는다.
