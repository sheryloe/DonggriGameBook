# Part 1 수동 증거 후 98+ 리뷰 패킷

- 생성 시각: 2026-09-02T04:26:00.453Z
- 수동 상태: decision=pending, public_test_ready=false, manual=MANUAL-001:pending, MANUAL-002:pending, MANUAL-003:pending
- 릴리스 후보 상태: candidate_fresh=true, core_files_fresh=true, head_fresh=true, git_status_fresh=true, release_go_allowed=false
- 수동 증거 후 리뷰 가능: 아니오
- 리뷰 증거 지문: `dee98b01aaaf...` / `e3f1fbf68ce3...` / `f51298be9f48...`

## 목적

사람 TTS 청취와 실제 모바일/audio 증거가 입력된 뒤 Gemini Flash/Pro 또는 20년차 게임 감독의 재평가를 실행하기 위한 입력 패킷이다.
이 파일 자체는 리뷰 입력물이며 98+ 달성이나 공개 테스트 GO를 선언하지 않는다.

## 실행 조건

- `MANUAL-001`: TTS 20-line 사람 청취 평균 90+ 및 critical defect 0
- `MANUAL-002`: 재생성 후보 선택 또는 명시적 waiver
- `MANUAL-003`: 실제 모바일 360-430px, 첫 3분 90+, audio unlock pass, 실제 기기 시각과 screenshot/video SHA-256 증거
- `RELEASE-002`: release candidate freshness 최신
- `review_source_fingerprint`: 수동 상태, 공개 테스트 게이트, 자산 manifest, release audit의 현재 해시와 일치
- `npm run qa:part1:gates`: `public_test_ready=true`
- `scores`: 정확히 6개 필수 렌즈만 포함, 추가 렌즈 금지
- 각 렌즈 evidence: `PART1_*` 산출물, `AUTO-001`, `MANUAL-001`, `MANUAL-003`, 또는 SHA-256 해시 참조 포함

## Gemini/감독단 요청 프롬프트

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
- review_source_fingerprint: {"manual_public_test_status_sha256":"dee98b01aaaf0e931c4b7b95e1366ce73afa21b36fa7dce46e55995bc2fcbfab","manual_public_test_status_updated_at":"2026-06-06T11:39:21.631Z","public_gate_audit_sha256":"e3f1fbf68ce38b205f3c78f36d66e1b66c51526184cbf09d5f033aff65e4632f","public_gate_audit_generated_at":"2026-08-12T22:16:56.413Z","manual_asset_manifest_sha256":"f51298be9f483cacbabf0668668db64ff49d8238b5dd68142452a5a0587e3d21","manual_asset_manifest_generated_at":"2026-09-02T04:26:00.235Z","release_candidate_audit_sha256":"81b503eabed43c792f117affa85289719cd6a885ab05a3e49f8a0fd6be3f1686","release_candidate_audit_generated_at":"2026-08-12T22:17:26.938Z","current_20year_council_sha256":"53a753b0f74d8eb5431156ed23ae70971e845121d918711dcbb6b05b6d9327c8","current_20year_council_generated_at":"2026-06-06T08:20:03.206Z"}

출력은 `docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json`에 저장 가능한 JSON 구조와 짧은 한국어 판정 요약으로 작성한다. 작성 시작점은 `docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS_TEMPLATE.json`이다.
```

## 기대 출력 JSON

```json
{
  "schema": "donggrol.part1.director_98_post_manual_status.v1",
  "generated_at": "ISO-8601 timestamp",
  "review_source_fingerprint": "copy exactly from this packet's review_source_fingerprint",
  "public_go_status": "all_lenses_98_plus_confirmed | hold_with_findings",
  "all_lenses_98_plus": true,
  "release_go_allowed": true,
  "required_lenses": [
    "executive_game_director",
    "narrative_storyline_director",
    "systems_gameplay_director",
    "ux_mobile_director",
    "release_qa_director",
    "gemini_technical_reviewer"
  ],
  "scores_exactly_required_lenses": "scores must contain exactly these 6 lenses once each",
  "no_additional_lenses": true,
  "scores": [
    {
      "lens": "executive_game_director",
      "flash_score": 98,
      "pro_score": 98,
      "is_98_plus": true,
      "evidence": [
        "현재 20년차 감독단 산출물 docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json",
        "자동 QA/게이트 산출물: docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json 또는 AUTO-001",
        "사람 TTS 청취 산출물: docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json 또는 MANUAL-001",
        "실제 모바일/audio 산출물: docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json, MANUAL-003, screenshot/video SHA-256"
      ],
      "findings": []
    }
  ],
  "p1_findings": [],
  "p2_findings": [],
  "required_follow_up": []
}
```

## 상태 템플릿

- `docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS_TEMPLATE.json`

## 참조 산출물

- docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json
- docs/ops/PART1_GOAL_COMPLETION_AUDIT.json
- docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json
- docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json
- docs/ops/PART1_MANUAL_EVIDENCE_IMPORT_AUDIT.json
- docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json
- docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json
- docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS_TEMPLATE.json
- docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json
- docs/ops/PART1_RELEASE_CANDIDATE_MANIFEST.json
- docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json
