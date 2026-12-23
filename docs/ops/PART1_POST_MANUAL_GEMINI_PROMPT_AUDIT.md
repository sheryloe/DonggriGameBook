# Part 1 Post-Manual Gemini Prompt Audit

- generated_at: 2026-08-12T22:17:18.904Z
- pass: true
- ready_for_post_manual_review: false

| ID | status | requirement | evidence |
| --- | --- | --- | --- |
| GEMINI-PROMPT-001 | pass | plan schema, packet 입력, status 출력, usage log 대상이 고정되어 있다. | schema=donggrol.part1.post_manual_gemini_prompt_plan.v1, input=docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json, output=docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json |
| GEMINI-PROMPT-002 | pass | Flash, fallback, Pro 모델 명령이 있으며 plan approval과 skip-trust를 사용한다. | gemini -m gemini-3-flash-preview --approval-mode plan --skip-trust < docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.md > docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.md 2> docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.err.txt
# If the CLI rejects gemini-3-flash-preview, retry with gemini-2.5-flash and record the fallback in the usage log.
gemini -m gemini-3.1-pro-preview --approval-mode plan --skip-trust < docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.md > docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.md 2> docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.err.txt |
| GEMINI-PROMPT-003 | pass | 출력 산출물 목록에 Flash, Pro, meta, error, final status 파일이 모두 포함되어 있다. | files=7 |
| GEMINI-PROMPT-004 | pass | usage log 계약이 run metadata, artifacts, CLI version, exit code, usage를 요구한다. | fields=run_id,model,prompt_scope,input_artifact,output_artifact,error_artifact,meta_artifact,started_at,ended_at,cli_version,exit_code,usage, usageUnavailable=true |
| GEMINI-PROMPT-005 | pass | 수동 증거 장벽이 실제 증거 준비 전 post-manual Gemini 리뷰 실행을 막는다. | ready=false, packetReady=false |
| GEMINI-PROMPT-006 | pass | 정확한 6개 lens 정책과 추가 lens 금지 규칙이 Gemini plan에 포함되어 있다. | lenses=6, noAdditional=true |
| GEMINI-PROMPT-007 | pass | review source fingerprint와 evidence anchor가 자동 QA, TTS, mobile/audio, director, release freshness를 포함한다. | fingerprintMatch=true |

이 감사는 post-manual Gemini prompt/usage 계약 준비 상태만 증명한다. 수동 증거가 pending인 동안 Public GO를 증명하지 않는다.
