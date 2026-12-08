# Part 1 수동 증거 패킷 감사

- 생성 시각: 2026-09-02T03:38:31.908Z
- 통과: 실패
- TTS 라인: 20
- 오디오 태그: 20
- 존재하는 오디오 파일: 0/20
- 채점 필드 세트: 20/20

## 검사

| 검사 | 상태 | 증거 |
|---|---|---|
| PACKET-001 | 통과 | schema=donggrol.part1.manual_evidence_packet.v1 |
| PACKET-002 | 통과 | ttsLines=20 |
| PACKET-003 | 실패 | audioSources=20, existing=0 |
| PACKET-004 | 통과 | total=20, acting=20, korean=20, scene=20, technical=20, runtime=20, note=20 |
| PACKET-005 | 통과 | all mobile/regeneration fields present |
| PACKET-006 | 통과 | export buttons/output/download filename present |
| PACKET-007 | 통과 | conditions=11/11 |
| PACKET-008 | 통과 | markdown includes import and gate follow-up commands |
| PACKET-009 | 통과 | HTML/JSON/MD have no replacement or CJK mojibake codepoints |
| PACKET-010 | 통과 | inlineScripts=1, syntaxErrors=0 |
| PACKET-011 | 통과 | uniqueAudioSources=20, packetMatches=20/20 |
| PACKET-012 | 실패 | packetGenerated=2026-08-12T22:15:39.709Z, packetTts=2026-08-12T22:15:39.272Z, currentTts=2026-08-12T22:15:39.272Z, packetMobile=2026-08-12T22:15:38.816Z, currentMobile=2026-09-01T14:04:27.416Z, gates=2026-08-12T22:14:59.967Z, goal=2026-07-14T07:23:52.116Z |
| PACKET-013 | 실패 | packetLock=8eee3517f0d3bb2a60c4c95226daadfc99899bdc4b9652ebd6d037f15d03f9d6, currentLock=8eee3517f0d3bb2a60c4c95226daadfc99899bdc4b9652ebd6d037f15d03f9d6, exportIncludesFingerprint=true, markdownIncludesFingerprint=true |

## 해석

- 증거 패킷 구조에 문제가 있다. 수동 리뷰 전에 먼저 고쳐야 한다.
