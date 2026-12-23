# Part 1 증거 순서 감사

- 생성 시각: 2026-08-12T22:17:55.508Z
- 요약: Part 1 98+ 증거 체인의 생성 순서가 유효하다. 단, 실제 공개 테스트 GO는 사람 TTS 청취와 실제 모바일/audio 증거 이후에만 선언한다.
- 통과: true
- 검사: 11
- 실패: 0

## 평가

| ID | 상태 | 요구사항 | 증거 |
|---|---|---|---|
| ORDER-001 | 통과 (pass) | 수동 증거 패킷은 포함한 모바일/TTS 사전 평가 산출물보다 최신이어야 한다. | packet=2026-08-12T22:15:39.709Z, mobile=2026-08-12T22:15:38.816Z, tts20=2026-08-12T22:15:39.272Z |
| ORDER-002 | 통과 (pass) | 수동 증거 패킷 감사는 감사 대상 패킷보다 최신이어야 한다. | packetAudit=2026-08-12T22:15:39.856Z, packet=2026-08-12T22:15:39.709Z |
| ORDER-003 | 통과 (pass) | 수동 증거 준비도 감사는 패킷 감사, 공개 게이트, 수동 증거 후 상태보다 최신이어야 한다. | manualProof=2026-08-12T22:17:08.524Z, packetAudit=2026-08-12T22:15:39.856Z, publicGates=2026-08-12T22:16:56.413Z, afterManual=2026-08-12T22:16:55.935Z |
| ORDER-003A | 통과 (pass) | 수동 증거 importer 계약 감사가 생성된 뒤 Korean ops 문구 감사가 다시 실행되어야 한다. | koreanOps=2026-08-12T22:15:50.321Z, importerContract=2026-08-12T22:14:54.611Z |
| ORDER-004 | 통과 (pass) | 릴리스 후보 manifest는 해시로 묶은 모든 생성 증거 산출물보다 최신이어야 한다. | manifest=2026-08-12T22:17:25.094Z, hashedGeneratedEvidence=105 |
| ORDER-005 | 통과 (pass) | 릴리스 후보 freshness 감사는 릴리스 후보 manifest보다 최신이어야 한다. | releaseFreshness=2026-08-12T22:17:26.938Z, manifest=2026-08-12T22:17:25.094Z |
| ORDER-006 | 통과 (pass) | 98 완료 증거 감사는 요약 대상 자동/수동 준비 증거와 freshness 감사보다 최신이어야 한다. | completionEvidence=2026-08-12T22:17:48.443Z, releaseFreshness=2026-08-12T22:17:26.938Z, manualProof=2026-08-12T22:17:08.524Z, importerContract=2026-08-12T22:14:54.611Z, geminiUsage=2026-08-12T22:15:05.825Z, evaluationCurrentness=2026-08-12T22:15:50.565Z |
| ORDER-007 | 통과 (pass) | 최종 goal 감사는 현재 98 완료 증거 매트릭스보다 최신이어야 한다. | goalAudit=2026-08-12T22:17:49.203Z, completionEvidence=2026-08-12T22:17:48.443Z |
| ORDER-008 | 통과 (pass) | Release manifest must intentionally exclude self-updating post-manifest closure audit files. | manifestFiles=435, postManifestClosureFiles=16 |
| ORDER-009 | 통과 (pass) | Objective requirements audit must be newer than final goal and release-freshness evidence. | objective=2026-08-12T22:17:51.451Z, goal=2026-08-12T22:17:49.203Z, releaseFreshness=2026-08-12T22:17:26.938Z |
| ORDER-010 | 통과 (pass) | Objective Korean readback audit must be newer than objective requirements evidence. | objectiveKorean=2026-08-12T22:17:53.070Z, objective=2026-08-12T22:17:51.451Z |

## 실패

- 없음
