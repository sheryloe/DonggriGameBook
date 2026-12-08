# Part 1 수동 증거 패킷

- 생성 시각: 2026-08-12T22:15:39.709Z
- HTML: `docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html`
- TTS 준비도: 20/20 통과, 3.42분
- CDP 모바일/audio: width 390, unlock 18/18
- TTS 텍스트 잠금: 8eee3517f0d3...
- Fingerprint: TTS lock 2026-08-08T09:28:11.484Z, TTS 20-line 2026-08-12T22:15:39.272Z, mobile CDP 2026-08-12T22:15:38.816Z

## 사용법

1. `docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html`을 브라우저에서 연다.
2. `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html`에서 runtime 음성과 Chatterbox 후보를 비교 청취한다.
3. 20개 TTS를 실제로 듣고 점수를 입력한다.
4. 실제 모바일 390px 근처 기기로 첫 3분을 플레이하고 모바일 섹션을 입력한다.
5. JSON을 export한다.
6. export JSON을 `docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`로 둔다.
7. `npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json`로 검증/반영한다.
8. `npm run qa:part1:gates`와 `npm run qa:part1:goal`로 GO 여부를 다시 감사한다.

이 패킷은 입력 도구다. 사람 청취와 실기기 확인 전에는 공개 테스트 GO 증거가 아니다.
export JSON은 위 fingerprint와 현재 패킷이 일치해야 import된다. 패킷이나 TTS lock이 갱신되면 다시 export해야 한다.
