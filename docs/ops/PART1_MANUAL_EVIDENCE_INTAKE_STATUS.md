# Part 1 수동 증거 Intake Status

- generated_at: 2026-08-12T22:15:49.071Z
- status: waiting_for_filled_file
- filled_exists: false
- filled_parse_ok: false
- filled_template_only: null
- source_fingerprint_matches_template: null
- doctor_status: missing_input
- doctor_import_ready: false
- doctor_real_evidence_ready: false
- import_allowed_now: false
- status_headline: RELEASE BLOCKED: 4 manual evidence lanes pending (950-05, 950-14, 950-17, 950-20)
- release_evidence_score: 787/1000
- conservative_total: 954/1000 (product_value_tracking_not_release_readiness)
- 공개 테스트 GO 허용: false
- 수동 점수 자동 채움 허용: false

## 고정 입력 위치

- 실제 수동 증거 파일: `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`
- 입력 템플릿: `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json`
- 워크벤치: `docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html`
- 10단계 실행 런북: `docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.md`

다운로드 폴더는 스캔하지 않습니다. 작업자는 워크벤치에서 내보낸 JSON을 위의 실제 수동 증거 파일 경로에 직접 저장해야 합니다.

## 다음 명령

- `npm run ops:part1:manual-workbench`
- `npm run ops:part1:manual-intake-status`
- `npm run qa:part1:manual-intake-status`
- `npm run ops:part1:manual-evidence-doctor`
- `npm run qa:part1:manual-evidence-doctor`
- `npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`
- `npm run qa:part1:post-manual-98 -- --require-ready`
- `npm run qa:part1:950-scorecard`
- `npm run qa:part1:final-evidence-closure`
- `npm run qa:part1:completion-path`

## 48점 이상 미증명 항목

| id | score | title | next_action |
| --- | ---: | --- | --- |
| 950-05 | 40 | Fairness and trust parity | After BGM, TTS, and Mobile/Toss exports are imported/applied, run npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json, then npm run qa:part1:post-manual-98 -- --require-ready, then npm run qa:part1:950-scorecard. |
| 950-14 | 40 | TTS human listening readiness | After BGM closeout is valid, run npm run ops:part1:tts-evidence-closeout, open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html, human-listen all 20 locked lines, download PART1_TTS_20LINE_COMPARISON_EXPORT.json, then run npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening so the runner checks default download candidates and internally runs npm run ops:part1:import-tts-listening, npm run qa:part1:tts-human-listening-export, npm run ops:part1:apply-tts-comparison, and the real evidence doctor when the export is valid. Use an explicit --input only after intentionally selecting an exact numbered browser download. |
| 950-17 | 47 | Toss/WebView back behavior | After TTS closeout is valid, run npm run ops:part1:mobile-toss-evidence-closeout, open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html, run a real 360-430px physical/Toss-like session, save screenshot/video assets, run npm run ops:part1:evidence-assets, run npm run ops:part1:evidence-asset-proof-bind with the exact asset/challenge transcript after real visual inspection, download PART1_MOBILE_TOSS_CAPTURE_EXPORT.json, then run npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture so the runner checks default download candidates and internally runs npm run ops:part1:import-mobile-toss-capture, npm run qa:part1:mobile-toss-capture-export, npm run ops:part1:apply-mobile-toss-capture, and the real evidence doctor when TTS and Mobile/Toss evidence are valid. Use an explicit --input only after intentionally selecting an exact numbered browser download. |
| 950-20 | 40 | Release evidence and no-false-GO boundary | After all manual lanes are real-proof ready, run npm run qa:part1:950-scorecard, npm run qa:part1:completion-path, node scripts/write-part1-release-candidate-manifest.mjs, and npm run qa:part1:release-candidate before any completion claim. |

## Source Artifacts

| file | exists | sha256 |
| --- | --- | --- |
| docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json | true | d8910fde8f311b0c60c4447601c31acd9e02d99ab89e3dd651a252d1b93ead5c |
| docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json | true | 9be2f4a7d9e7a961367d9d7c81aeadda96040cd16f99403a1ef965f8a77da308 |
| docs/ops/PART1_950_SCORECARD_AUDIT.json | true | 80c629f54d810f8f51cc0557643e73f4db4e9b6415d62c36dc487dbbbef53835 |
| docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html | true | c502a00d3b71a84782cff54611842c5f85c3165a7e4e5d6f76b3dbfead7367df |
| docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.md | true | 50f10b438fce72d24b9da62b8828ddc5a1953495552641e0ef1262b8a552b3f8 |
| docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json | true | 2219b7cea284d539fa85bea9a7efbf7e89b43dcabc21ad2ebbd3ed0d8edb8651 |
| docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json | true | f705973c50a0c8a1804e3e96ce245c8cee9b4de00ad969026910f34a90e68412 |
