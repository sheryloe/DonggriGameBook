# Part 1 수동 증거 입력 템플릿 감사

- generated_at: 2026-08-12T22:15:44.264Z
- pass: true
- failed: 0
- 공개 테스트 GO 허용: false

| ID | 요구사항 | 상태 | 증거 |
|---|---|---|---|
| TEMPLATE-001 | 템플릿 schema, source packet, source fingerprint가 importer 계약과 일치한다. | 통과 (true) | schema=donggrol.part1.manual_evidence_export.v1, source=docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html, generatedMatches=true, fingerprintMatches=true |
| TEMPLATE-002 | TTS 20개 행은 준비되어 있지만 실제 점수는 비어 있다. | 통과 (true) | rows=20, scored=0 |
| TEMPLATE-003 | 재생성 결정과 모바일 실증거는 pending/blank 상태라 GO로 오인되지 않는다. | 통과 (true) | regen=pending, assetManifest=docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json, assetFile=, firstThreeCompleted=, audio=pending, decision=pending, ready=false |
| TEMPLATE-003A | Manual session challenge fields must be copied from the current challenge packet but remain operator-locked. | 통과 (true) | nonce=31983E35192E8AF8, phrase=DGB-P1-31983E35192E8AF8, ack=false, visible=false, sidecar=true |
| TEMPLATE-004 | 가이드는 복사, template_only 전환, fingerprint 보존, 청취 점수, 비교 병합, asset manifest, doctor, import, 템플릿 금지선을 설명한다. | 통과 (true) | guideBytes=3618, missing= |
| TEMPLATE-005 | importer는 실제처럼 채워져도 template_only=true 입력을 거부한다. | 통과 (true) | exit=0, expectedRejected=true, valid=false, errors=3 |
| TEMPLATE-006 | 템플릿은 현재 TTS 비교 packet을 참조하고 20/20 결정 입력을 요구한다. | 통과 (true) | comparisonPacket=docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html, generatedMatches=true, decidedRows=0 |
| TEMPLATE-007 | 사용자-facing 템플릿 안내와 JSON 안전 문구는 한국어로 읽히고 깨진 이전 문구를 포함하지 않는다. | 통과 (true) | importCommand=복사본을 docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json으로 저장한 뒤 npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json, safetyNote=이 파일은 입력 템플릿이다. 실제 인간 청취 점수, 실제 모바일 오디오 증거, 증거 파일 SHA-256, 수동 증거 후 리뷰가 채워지기 전에는 공개 테스트 GO 증거가 아니다., mojibakeSentinelsChecked=3 |

- 템플릿은 실제 증거 입력용이며, 그 자체로는 공개 테스트 GO 증거가 아니다.
