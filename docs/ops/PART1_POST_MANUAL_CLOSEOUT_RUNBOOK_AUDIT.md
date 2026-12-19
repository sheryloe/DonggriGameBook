# Part 1 Post-Manual Closeout Runbook Audit

- 생성 시각: 2026-09-02T04:25:59.022Z
- 결과: 통과
- 필수 문구: 55/55
- 금지 문구 발견: 0
- 깨진 표면 문구: 없음
- Public GO 허용: false

## 필수 문구

| snippet | pass |
| --- | --- |
| docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html | true |
| runtime 음성과 Chatterbox 후보를 모두 듣는다 | true |
| 증거 파일 선택으로 SHA-256을 자동 계산한다 | true |
| docs/ops/manual-evidence-assets/ | true |
| npm run ops:part1:manual-workbench | true |
| npm run qa:part1:manual-workbench | true |
| npm run ops:part1:manual-session | true |
| npm run qa:part1:manual-session | true |
| docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.md | true |
| npm run ops:part1:manual-go-kit | true |
| npm run qa:part1:manual-go-kit | true |
| docs/ops/PART1_MANUAL_GO_KIT.html | true |
| manual_score_autofill_allowed=false | true |
| npm run dev:part1 -- --host 0.0.0.0 | true |
| npm run ops:part1:evidence-assets | true |
| npm run qa:part1:evidence-assets | true |
| docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json | true |
| mobile.evidence_asset_file | true |
| mobile.screenshot_sha256 | true |
| mobile.video_sha256 | true |
| firstThreeScore | true |
| first_three_minute_score | true |
| WORKBENCH-023 | true |
| document.getElementById("firstThreeScore").value | true |
| asset manifest의 실제 파일 해시와 일치 | true |
| npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json | true |
| decision=go | true |
| public_test_ready=true | true |
| npm run qa:part1:gates | true |
| npm run qa:part1:manual-proof | true |
| npm run qa:part1:goal-blockers | true |
| Public GO를 선언하지 않는다 | true |
| npm run ops:part1:post-manual-review-packet | true |
| npm run ops:part1:post-manual-gemini-prompt | true |
| npm run qa:part1:post-manual-gemini-prompt | true |
| npm run qa:part1:post-manual-gemini-review-runner | true |
| docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.md | true |
| usage_unavailable | true |
| docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json | true |
| review_source_fingerprint | true |
| PART1_MANUAL_PUBLIC_TEST_STATUS.json | true |
| PART1_PUBLIC_TEST_GATE_AUDIT.json | true |
| PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json | true |
| PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json | true |
| npm run qa:part1:post-manual-template | true |
| node scripts/verify-part1-post-manual-98-status.mjs --self-test-stale-review-fingerprint | true |
| npm run qa:part1:post-manual-98 | true |
| npm run qa:part1:post-manual-closeout-chain | true |
| npm run ops:part1:post-manual-closeout-chain -- --execute --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json | true |
| npm run qa:part1:98-chain | true |
| npm run qa:part1:completion-path | true |
| completion_proven=true | true |
| goal_achieved=true | true |
| real_goal_achieved=true | true |
| Git commit, push, reset, stash, clean, delete, deploy | true |

## 금지 문구

| snippet | hit |
| --- | --- |
| none | false |

## 판정

- closeout runbook은 workbench-first 수동 증거 입력, asset hash handoff, post-manual 98+ 재판정, 최종 QA 체인, Public GO 금지선을 정상 한국어로 설명한다.
