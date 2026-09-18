# Part 1 Post-Manual Status Template Audit

- 생성 시각: 2026-08-12T22:17:18.023Z
- 통과: true
- 템플릿: `docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS_TEMPLATE.json`
- 실제 대상: `docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json`

## Checks

| id | status | requirement | evidence |
|---|---|---|---|
| TEMPLATE-001 | pass | 템플릿 래퍼는 실제 post-manual status가 아니라는 표시를 갖는다. | schema=donggrol.part1.director_98_post_manual_status_template.v1, template_only=true, must_not=true, target=docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json |
| TEMPLATE-002 | pass | 템플릿은 계약의 6개 렌즈를 모두 포함한다. | contractLenses=6, templateScores=6 |
| TEMPLATE-003 | pass | 템플릿의 기본 점수는 hold/non-GO라서 그대로는 98+ 통과가 될 수 없다. | public_go_status=hold_with_findings, all98=false, release=false, placeholdersSafe=true |
| TEMPLATE-004 | pass | 각 렌즈 evidence placeholder는 자동 QA, 사람 TTS/audio, 실제 모바일/audio 증거 세 축을 모두 요구한다. | scores=6, evidenceShape=true |
| TEMPLATE-005 | pass | 템플릿 파일을 실제 status 입력으로 오사용하면 verifier가 비파괴 모드에서 거부한다. | exit=1, pass=false, json=null, markdown=null |
| TEMPLATE-006 | pass | 구체 산출물 없이 좋은 말만 적은 generic evidence는 post-manual verifier에서 거부한다. | exit=0, pass=false, expectedRejected=true |
| TEMPLATE-007 | pass | 템플릿은 최종 post-manual status가 현재 manual/gate/asset/release 증거 지문과 묶이도록 review_source_fingerprint를 포함한다. | manual=sha256, gate=sha256, asset=sha256, release=sha256, council=sha256 |
| TEMPLATE-008 | pass | 현재 증거 지문과 다른 post-manual 98+ status는 점수와 evidence가 좋아도 verifier에서 거부된다. | exit=0, pass=false, expectedRejected=true |
| TEMPLATE-009 | pass | 템플릿은 정확히 6개 필수 렌즈만 허용하고 추가 렌즈/별도 점수 섹션을 금지하는 정책을 명시한다. | schemaRequired=6, noAdditional=true, rule=true |

## 판정

- 템플릿은 실제 status가 아니며, 그대로 verifier에 넣으면 비파괴 모드에서 거부된다.
