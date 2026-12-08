# Part 1 Post-Manual 98+ Closeout Runbook

- 상태: 수동 증거 입력 이후 실행할 마감 절차
- 범위: DonggrolGameBook Part 1 / CH01~CH05
- 원칙: 자동 점수만으로 Public GO를 선언하지 않는다.

## 1. 수동 증거 workbench 준비

먼저 최신 workbench를 만든다.

```powershell
npm run ops:part1:manual-workbench
npm run qa:part1:manual-workbench
npm run ops:part1:manual-session
npm run qa:part1:manual-session
npm run ops:part1:manual-go-kit
npm run qa:part1:manual-go-kit
```

브라우저에서 `docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html`을 연다.
`docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.md`를 함께 확인하고, TTS/regen/waiver/mobile/audio/Gemini/final chain 순서가 현재 증거 산출물과 일치하는지 확인한다.
`docs/ops/PART1_MANUAL_GO_KIT.html`에서 workbench, TTS comparison, manual packet, 실제 모바일 접속 URL을 한 번에 확인한다.
GO kit은 `manual_score_autofill_allowed=false`여야 하며, 사람 청취 점수나 `firstThreeScore`를 자동 입력하면 안 된다.
GO kit의 실제 모바일 명령은 `npm run dev:part1 -- --host 0.0.0.0`이다.

- MANUAL-001: 20개 TTS 줄에서 runtime 음성과 Chatterbox 후보를 모두 듣는다.
- MANUAL-001: 20/20 청취 점수, 평균 90 이상, critical defect 0이어야 한다.
- MANUAL-002: 각 줄의 runtime 유지, Chatterbox 승격, 재생성 필요, waiver 결정을 모두 채운다.
- MANUAL-002: 결정권자와 결정 근거를 반드시 남긴다.
- MANUAL-003: 실제 기기 360-430px에서 첫 3분을 플레이하고 90 이상 체감 점수를 기록한다.
- MANUAL-003: audio unlock pass, test_started_at, audio_unlock_observed_at, public_test_decision=go, 모바일 notes가 필요하다.
- MANUAL-003: 첫 3분 체감 점수는 사람이 직접 판단해 `firstThreeScore`에 입력한다.
- MANUAL-003: viewport/timestamp/audio helper는 `first_three_minute_score`를 자동 입력하지 않아야 하며, `WORKBENCH-023` 감사가 이 조건을 확인한다.
- MANUAL-003: `document.getElementById("firstThreeScore").value`에 값을 대입하는 helper가 생기면 해당 workbench는 수동 증거용으로 사용하지 않는다.

## 2. 모바일 증거 파일과 SHA-256

실제 기기에서 찍은 스크린샷 또는 3분 플레이 영상을 준비한다.

- workbench의 증거 파일 선택으로 SHA-256을 자동 계산한다.
- 계산된 값은 `mobile.screenshot_sha256` 또는 `mobile.video_sha256`에 들어간다.
- `mobile.evidence_asset_file`에는 `docs/ops/manual-evidence-assets/<filename>` 형식의 경로가 들어간다.
- 같은 파일을 `docs/ops/manual-evidence-assets/` 아래에 둔다.

그 다음 asset manifest를 갱신한다.

```powershell
npm run ops:part1:evidence-assets
npm run qa:part1:evidence-assets
```

`public_test_ready=true`로 import하려면 적어도 하나의 screenshot/video SHA-256이 `docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json`의 asset manifest의 실제 파일 해시와 일치해야 한다.

## 3. 수동 증거 export와 import

workbench에서 `PART1_MANUAL_EVIDENCE_FILLED.json`을 export하고 `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json` 위치에 둔다.

```powershell
npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json
```

성공 후 `docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json`에는 다음이 기록되어야 한다.

- `decision=go`
- `public_test_ready=true`
- MANUAL-001 pass
- MANUAL-002 pass
- MANUAL-003 pass

이 조건 중 하나라도 빠지면 Public GO를 선언하지 않는다.

## 4. 공개 테스트 게이트 재검증

```powershell
npm run qa:part1:gates
npm run qa:part1:manual-proof
npm run qa:part1:goal-blockers
```

이 단계에서 `public_test_ready=true`가 아니면 Public GO를 선언하지 않는다.

## 5. Post-Manual 98+ 감독단/Gemini 재판정

```powershell
npm run ops:part1:post-manual-review-packet
npm run ops:part1:post-manual-gemini-prompt
npm run qa:part1:post-manual-gemini-prompt
npm run qa:part1:post-manual-gemini-review-runner
```

`docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json`와 `docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.md`의 `ready_for_post_manual_review=true`일 때만 post-manual 감독단/Gemini 재판정을 진행한다.
Gemini Flash/Pro 실행 기록은 `docs/ops/PART1_GEMINI_USAGE_LOG.json`에 남긴다. CLI가 token usage를 제공하지 않으면 `usage_unavailable`로 기록하되, run id, model, prompt scope, input/output/error/meta artifact, started/ended time, CLI version, exit code는 반드시 남긴다.

재판정 결과는 `docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json`에 둔다. 이 파일은 다음 조건을 모두 만족해야 한다.

- schema: `donggrol.part1.director_98_post_manual_status.v1`
- `review_source_fingerprint`가 현재 `PART1_MANUAL_PUBLIC_TEST_STATUS.json`, `PART1_PUBLIC_TEST_GATE_AUDIT.json`, `PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json`, `PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json` 증거 지문과 일치
- `all_lenses_98_plus=true`
- `release_go_allowed=true`
- 필수 렌즈 6개가 모두 Flash/Pro 98 이상
- P1/critical/blocker finding 0
- 각 렌즈 evidence에 자동 QA, 사람 TTS 청취, 실제 모바일/audio 증거가 모두 포함
- 점수 문장만 좋고 `review_source_fingerprint`가 현재 증거와 다르면 Public GO로 보지 않는다.

검증:

```powershell
npm run qa:part1:post-manual-template
node scripts/verify-part1-post-manual-98-status.mjs --self-test-stale-review-fingerprint
npm run qa:part1:post-manual-98
```

## 6. 최종 98+ 체인 재실행

실제 수동 증거와 post-manual 감독단/Gemini status가 모두 준비된 뒤에는 아래 runner로 전체 순서를 한 번에 점검할 수 있다. 기본 실행은 dry-run/audit이며, 실제 import와 QA chain 실행은 `--execute`를 붙였을 때만 진행한다.

```powershell
npm run qa:part1:post-manual-closeout-chain
npm run ops:part1:post-manual-closeout-chain -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json
npm run ops:part1:post-manual-closeout-chain -- --execute --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json
```

```powershell
npm run qa:part1:98-chain
npm run qa:part1:completion-path
```

최종 GO 선언은 다음이 모두 true일 때만 가능하다.

- `docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json`: `public_test_ready=true`, `release_go_pass=true`
- `docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json`: `pass=true`
- `docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json`: `completion_proven=true`
- `docs/ops/PART1_GOAL_COMPLETION_AUDIT.json`: `goal_achieved=true`
- `docs/ops/PART1_COMPLETION_PATH_AUDIT.json`: `real_goal_achieved=true`

## 7. 금지선

- 수동 증거가 없으면 Public GO를 선언하지 않는다.
- 실제 모바일/audio 증거 없이 CDP 자동 증거만 있으면 Public GO를 선언하지 않는다.
- post-manual 98+ status가 템플릿이거나 수동 증거보다 오래됐으면 Public GO를 선언하지 않는다.
- post-manual 98+ status의 `review_source_fingerprint`가 현재 manual/gate/asset/release 증거 지문과 다르면 Public GO를 선언하지 않는다.
- Git commit, push, reset, stash, clean, delete, deploy는 별도 승인 없이 하지 않는다.
