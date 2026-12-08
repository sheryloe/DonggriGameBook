# Part 1 Post-Manual Gemini/Director 98+ Prompt Plan

- generated_at: 2026-08-12T22:17:18.672Z
- ready_for_post_manual_review: false
- input_packet: `docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json`
- required_output: `docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json`
- usage_log: `docs/ops/PART1_GEMINI_USAGE_LOG.json`

## Hard Stop

If ready_for_post_manual_review is false, do not run Gemini Flash/Pro post-manual final review and do not claim Public GO.

## Commands

Flash quick scan:

```powershell
gemini -m gemini-3-flash-preview --approval-mode plan --skip-trust < docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.md > docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.md 2> docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.err.txt
# If the CLI rejects gemini-3-flash-preview, retry with gemini-2.5-flash and record the fallback in the usage log.
```

Pro final review:

```powershell
gemini -m gemini-3.1-pro-preview --approval-mode plan --skip-trust < docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.md > docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.md 2> docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.err.txt
```

## Required Output Artifacts

- `docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.md`
- `docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.err.txt`
- `docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.meta.json`
- `docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.md`
- `docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.err.txt`
- `docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.meta.json`
- `docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json`

## Usage Log Contract

Each Gemini run must append one entry to `docs/ops/PART1_GEMINI_USAGE_LOG.json` with:

- `run_id`
- `model`
- `prompt_scope`
- `input_artifact`
- `output_artifact`
- `error_artifact`
- `meta_artifact`
- `started_at`
- `ended_at`
- `cli_version`
- `exit_code`
- `usage`

If the Gemini CLI does not expose token usage, record usage.status as usage_unavailable while preserving run_id, model, prompt_scope, artifacts, times, cli_version, and exit_code.

## Required Lenses

- `executive_game_director`
- `narrative_storyline_director`
- `systems_gameplay_director`
- `ux_mobile_director`
- `release_qa_director`
- `gemini_technical_reviewer`

## Evidence Anchors

- automatic QA: PART1_PUBLIC_TEST_GATE_AUDIT.json, PART1_COMPLETION_PATH_AUDIT.json, AUTO-001 references
- human TTS: MANUAL-001 in PART1_MANUAL_PUBLIC_TEST_STATUS.json with 20/20 scores, average >= 90, critical defect 0
- TTS regen/waiver: MANUAL-002 and workbench/export/import decision rows
- physical mobile/audio: MANUAL-003, 360-430px first-three-minute score, audio unlock pass, screenshot/video SHA-256
- current director/council review: PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json
- release freshness: PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json

## Review Source Fingerprint

```json
{
  "manual_public_test_status_sha256": "dee98b01aaaf0e931c4b7b95e1366ce73afa21b36fa7dce46e55995bc2fcbfab",
  "manual_public_test_status_updated_at": "2026-06-06T11:39:21.631Z",
  "public_gate_audit_sha256": "e3f1fbf68ce38b205f3c78f36d66e1b66c51526184cbf09d5f033aff65e4632f",
  "public_gate_audit_generated_at": "2026-08-12T22:16:56.413Z",
  "manual_asset_manifest_sha256": "7b09c88b20ad9b51ea1ce81ca5f381298b21d2e18479437eeba554b38dab5b66",
  "manual_asset_manifest_generated_at": "2026-08-12T22:17:15.682Z",
  "release_candidate_audit_sha256": "34425512c5ec9a2828e63d9c43a40eac17e1b318c16b21e682fbb019ae21cdf5",
  "release_candidate_audit_generated_at": "2026-08-12T22:16:27.155Z",
  "current_20year_council_sha256": "53a753b0f74d8eb5431156ed23ae70971e845121d918711dcbb6b05b6d9327c8",
  "current_20year_council_generated_at": "2026-06-06T08:20:03.206Z"
}
```

## Prompt

```text
각 렌즈 evidence는 현재 20년차 감독단 98+ 산출물 `PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json`을 구체 참조로 포함해야 한다.
DonggrolGameBook Part 1 CH01~CH05를 수동 증거 후 공개 테스트 GO 직전 관점으로 재평가한다.
목표는 모든 렌즈 98점 이상이다. 자동 점수만으로 GO를 선언하지 않는다.

평가 렌즈:
- executive_game_director
- narrative_storyline_director
- systems_gameplay_director
- ux_mobile_director
- release_qa_director
- gemini_technical_reviewer

필수 전제:
- `scores`는 위 6개 평가 렌즈를 각각 한 번씩만 포함해야 하며, 추가 렌즈나 별도 점수 섹션은 허용하지 않는다.
- MANUAL-001은 TTS 20-line 사람 청취 20/20 채점, 평균 90/100 이상, critical defect 0이어야 한다.
- MANUAL-002는 TTS 재생성 후보 선택 또는 명시적 waiver가 있어야 한다.
- MANUAL-003은 실제 모바일 360-430px, 첫 3분 90/100 이상, audio unlock pass, GO 판정, test_started_at, audio_unlock_observed_at, screenshot/video SHA-256 중 1개 이상이 있어야 한다.
- RELEASE-002는 release candidate freshness가 최신이어야 한다.
- `npm run qa:part1:gates` 결과가 `public_test_ready=true`여야 한다.
- 수동 증거 후 상태의 `generated_at`은 현재 수동 상태와 공개 테스트 게이트 감사보다 늦어야 한다.
- 수동 증거 후 상태의 `review_source_fingerprint`는 이 패킷의 `review_source_fingerprint`와 정확히 같아야 한다.
- 수동 증거 후 상태는 `release_go_allowed=true`를 명시해야 한다.
- 각 렌즈의 evidence는 자동 QA/게이트 근거, 사람 TTS 청취 근거, 실제 모바일/audio 근거를 모두 포함해야 한다.
- 각 evidence는 좋은 말이나 점수 주장만 적으면 안 되며, `PART1_*` 산출물, `AUTO-001`, `MANUAL-001`, `MANUAL-003`, 또는 SHA-256 파일 해시처럼 verifier가 확인할 수 있는 구체 참조를 포함해야 한다.

판정 규칙:
- 위 전제 중 하나라도 빠지면 UX/mobile/audio와 release/QA 렌즈를 98+로 확정하지 않는다.
- P1 finding이 하나라도 있거나 어떤 렌즈가 98 미만이면 `all_lenses_98_plus=false`와 `public_go_status=hold_with_findings`로 둔다.
- 추가 렌즈가 있거나 6개 렌즈 외부에 P1/critical/blocker가 있으면 `all_lenses_98_plus=false`와 `public_go_status=hold_with_findings`로 둔다.
- 모든 렌즈가 98+이고 P1 0이며 수동 증거가 모두 통과한 경우에만 `public_go_status=all_lenses_98_plus_confirmed`를 허용한다.

참조 상태:
- 수동 상태: decision=pending, public_test_ready=false, manual=MANUAL-001:pending, MANUAL-002:pending, MANUAL-003:pending
- 공개 테스트 게이트 상태: incomplete, public_test_ready=false
- 목표 상태: goal_achieved=false, public_test_ready=false
- 릴리스 상태: candidate_fresh=true, core_files_fresh=true, head_fresh=true, git_status_fresh=true, release_go_allowed=false
- 현재 20년차 감독단: average=98.5, min=98, all_lenses_98_plus=true
- review_source_fingerprint: {"manual_public_test_status_sha256":"dee98b01aaaf0e931c4b7b95e1366ce73afa21b36fa7dce46e55995bc2fcbfab","manual_public_test_status_updated_at":"2026-06-06T11:39:21.631Z","public_gate_audit_sha256":"e3f1fbf68ce38b205f3c78f36d66e1b66c51526184cbf09d5f033aff65e4632f","public_gate_audit_generated_at":"2026-08-12T22:16:56.413Z","manual_asset_manifest_sha256":"7b09c88b20ad9b51ea1ce81ca5f381298b21d2e18479437eeba554b38dab5b66","manual_asset_manifest_generated_at":"2026-08-12T22:17:15.682Z","release_candidate_audit_sha256":"34425512c5ec9a2828e63d9c43a40eac17e1b318c16b21e682fbb019ae21cdf5","release_candidate_audit_generated_at":"2026-08-12T22:16:27.155Z","current_20year_council_sha256":"53a753b0f74d8eb5431156ed23ae70971e845121d918711dcbb6b05b6d9327c8","current_20year_council_generated_at":"2026-06-06T08:20:03.206Z"}

출력은 `docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json`에 저장 가능한 JSON 구조와 짧은 한국어 판정 요약으로 작성한다. 작성 시작점은 `docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS_TEMPLATE.json`이다.
```
