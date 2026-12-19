# Part 1 수동 증거 Importer 계약 감사

- 생성 시각: 2026-08-12T22:14:54.611Z
- 결과: true
- 이 감사는 수동 증거를 만들지 않는다. importer가 사람이 채운 TTS 청취, 비교 결정, 모바일/audio, asset hash 증거만 GO 증거로 받아들이는지 dry-run self-test로 확인한다.

## 검사 항목

| ID | 상태 | 요구사항 | 증거 |
|---|---|---|---|
| IMPORTER-001 | 통과 (pass) | 수동 증거 importer 계약은 TTS, runtime-vs-Chatterbox 비교 결정, regeneration, 실제 모바일/audio, asset manifest 조건을 명시한다. | schema=donggrol.part1.manual_evidence_export.v1, hasTtsComparison=true, hasRuntimeFingerprint=true, hasRuntimeHash=true, hasSubstance=true, hasChallenge=true, hasAssetTranscript=true, hasMobileManifest=true, hasMobileCompletion=true |
| IMPORTER-002 | 통과 (pass) | 완전한 self-test fixture는 dry-run에서 public_test_ready=true와 MANUAL-001/002/003 pass를 만든다. | ready=true, dryRun=true, challenge=true, gates={"MANUAL-001":"pass","MANUAL-002":"pass","MANUAL-003":"pass"} |
| IMPORTER-003 | 통과 (pass) | asset manifest에 연결된 모바일 screenshot/video hash fixture는 MANUAL-003 pass를 만든다. | ready=true, manual003=pass |
| IMPORTER-004 | 통과 (pass) | 불완전/템플릿/미연결 asset/TTS 비교 결정 누락/TTS fingerprint 불일치/stale/future/reverse timestamp fixture는 모두 거부된다. | invalid:exit=0,rejected=true,errors=6; templateOnly:exit=0,rejected=true,errors=3; unlinkedAsset:exit=0,rejected=true,errors=5; ttsComparisonMissing:exit=0,rejected=true,errors=2; ttsFingerprintMismatch:exit=0,rejected=true,errors=2; rubberStampedTts:exit=0,rejected=true,errors=2; rubberStampedMobile:exit=0,rejected=true,errors=2; shortMobileSession:exit=0,rejected=true,errors=3; missingChallenge:exit=0,rejected=true,errors=2; staleChallenge:exit=0,rejected=true,errors=2; staleChallengePacket:exit=0,rejected=true,errors=2; challengeNotVisible:exit=0,rejected=true,errors=2; challengeAssetMissing:exit=0,rejected=true,errors=2; stalePacket:exit=0,rejected=true,errors=2; futureTimestamp:exit=0,rejected=true,errors=4; reverseTimestamp:exit=0,rejected=true,errors=4 |

## 판정

- importer 계약과 거부 self-test가 통과했다. 실제 GO는 여전히 사람이 채운 수동 증거와 asset hash가 들어온 뒤에만 가능하다.
