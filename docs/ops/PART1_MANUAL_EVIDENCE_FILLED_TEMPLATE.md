# Part 1 수동 증거 입력 템플릿

- generated_at: 2026-08-12T22:15:44.021Z
- source_packet_generated_at: 2026-08-12T22:15:39.709Z
- tts_comparison_packet_generated_at: 2026-08-12T22:15:39.419Z
- manual_session_challenge_phrase: DGB-P1-31983E35192E8AF8
- template_json: `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json`
- target_json: `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`

## 사용 순서

1. 템플릿 JSON을 `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`으로 복사한다.
2. 실제 증거 입력을 시작할 때 `template_only=false`로 바꾼다. `source_fingerprint` 값은 그대로 둔다. packet 또는 TTS lock을 다시 만들었다면 템플릿도 다시 생성한다.
3. `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html`을 열어 runtime 후보와 Chatterbox 후보를 비교 청취한다.
4. 20개 TTS 행의 `acting`, `korean`, `scene`, `technical`, `runtime`, `total`, `note`를 실제 청취 결과로 채운다.
5. 비교 결과 HTML에서 export한 JSON이 있으면 `npm run ops:part1:apply-tts-comparison -- --owner <이름>`로 병합한다.
6. 20개 행 모두를 `keep_runtime_rows`, `promote_chatterbox_rows`, `regen_candidate_rows`, `waiver_rows` 중 하나에 넣고 `comparison_decided_rows=20`을 맞춘다.
7. 재생성 후보가 있으면 `regeneration.decision=selected`, 후보가 없고 승인자가 면제하면 `regeneration.decision=waived`로 기록한다. 두 경우 모두 `decision_owner`와 `notes`가 필요하다.
8. 실제 360-430px 모바일 또는 Toss-like WebView에서 첫 3분을 플레이하고 `device_model`, `os_browser`, `viewport_width`, `first_three_minute_score`, `test_started_at`, `audio_unlock_observed_at`, `first_three_minute_completed_at`, `audio_unlock_result`, `public_test_decision`, `notes`를 채운다.
   `first_three_minute_completed_at`은 `test_started_at`보다 최소 180초 뒤여야 하며, `notes`에는 audio unlock, back/scroll/touch, viewport, BGM/TTS, screenshot/video hash 같은 실제 관찰을 구체적으로 적는다.
9. screenshot/video 파일은 `docs/ops/manual-evidence-assets/` 아래에 두고 `npm run ops:part1:evidence-assets`로 manifest를 갱신한다. manifest 안의 파일 경로와 해시를 `evidence_asset_file`, `screenshot_sha256` 또는 `video_sha256`에 넣는다.
10. 모든 MANUAL gate가 통과할 때만 `public_test_ready=true`로 바꾼다. 그 전에는 false를 유지한다.

## Session Challenge

- challenge_packet: `docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json`
- current_phrase: `DGB-P1-31983E35192E8AF8`
- `manual_session_challenge.operator_ack=true` after the operator starts the real physical session.
- `manual_session_challenge.visible_in_screenshot_or_video=true` only when the phrase is visible in a screenshot or video asset.
- `manual_session_challenge.mobile_capture_note` must include the exact phrase above.
- The matching screenshot/video hash in `PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json` must have a proof sidecar transcript containing the same phrase.
- Proof sidecar contract: `<asset>.proof.json` with `challenge_phrase_visible=true`, `operator_visual_ack=true`, and `visible_text_transcript` containing the current phrase.
- The same phrase must also appear in `mobile.notes`; otherwise importer/doctor will reject public-ready evidence.

## Import

```powershell
npm run ops:part1:manual-evidence-doctor
npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json
```

이 템플릿 자체는 Public GO 증거가 아니다. 실제 증거가 채워지고 doctor가 `import_ready=true`를 보고한 뒤에만 import한다.
