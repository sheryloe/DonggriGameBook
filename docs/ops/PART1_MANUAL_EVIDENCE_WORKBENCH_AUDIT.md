# Part 1 수동 증거 Workbench 감사

- 생성 시각: 2026-08-12T22:15:44.496Z
- 결과: 통과
- TTS 줄: 20
- audio 태그: 40
- 존재하는 audio 파일: 40/40
- export schema: donggrol.part1.manual_evidence_export.v1

## 검사

| ID | 상태 | 증거 |
|---|---|---|
| WORKBENCH-001 | 통과 | schema=donggrol.part1.manual_evidence_workbench.v1 |
| WORKBENCH-002 | 통과 | workbenchPacket=2026-08-12T22:15:39.709Z, currentPacket=2026-08-12T22:15:39.709Z, fingerprint=true |
| WORKBENCH-003 | 통과 | workbenchComparison=2026-08-12T22:15:39.419Z, currentComparison=2026-08-12T22:15:39.419Z |
| WORKBENCH-004 | 통과 | lines=20 |
| WORKBENCH-005 | 통과 | audio=40, runtime=20, chatterbox=20 |
| WORKBENCH-006 | 통과 | existing=40/40 |
| WORKBENCH-007 | 통과 | runtime_score=20, chatterbox_score=20, acting=20, korean=20, scene=20, technical=20, runtime=20, decision=20, note=20 |
| WORKBENCH-008 | 통과 | decisionOptions=4/4 |
| WORKBENCH-009 | 통과 | all owner/mobile/export controls present |
| WORKBENCH-010 | 통과 | schema=donggrol.part1.manual_evidence_export.v1, htmlIncludes=true |
| WORKBENCH-011 | 통과 | export includes template_only=false, comparison buckets, and asset manifest field |
| WORKBENCH-012 | 통과 | follow-up commands present |
| WORKBENCH-013 | 통과 | inlineScripts=1, errors=0 |
| WORKBENCH-014 | 통과 | HTML/MD/JSON generated surface has no mojibake codepoints |
| WORKBENCH-015 | 통과 | public_go_allowed=false |
| WORKBENCH-016 | 통과 | comparisonIds=20, workbenchIds=20, duplicate=0, missing=none, extra=none |
| WORKBENCH-017 | 통과 | importerAlignment=12/12 |
| WORKBENCH-018 | 통과 | browserHash=8/8, markdown=true |
| WORKBENCH-019 | 통과 | workbench=f50b39a7dbdf132df11e3c5e2ddd892a1def802d3a161c353e013ecb12c0d86a, comparison=f50b39a7dbdf132df11e3c5e2ddd892a1def802d3a161c353e013ecb12c0d86a |
| WORKBENCH-020 | 통과 | runtimeHashes=20/20, exportHashField=true, exportFingerprint=true |
| WORKBENCH-021 | 통과 | listeningSession=10/10 |
| WORKBENCH-022 | 통과 | mobileHelpers=13/13 |
| WORKBENCH-023 | 통과 | firstThreeScoreAssignments=0, exportReadsHumanInput=true |
| WORKBENCH-024 | 통과 | proofPanel=10/10 |

## 해석

- workbench 구조는 실제 청취와 실제 모바일 증거를 import 가능한 JSON으로 옮길 준비가 되어 있다. 아직 실제 증거 자체를 대체하지 않는다.
