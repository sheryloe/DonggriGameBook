# Part 1 TTS 20-line 오디오 준비도 감사

- 생성 시각: 2026-09-02T04:31:31.185Z
- 대상: 20개 P0 청취 라인
- 판정: 검토 필요
- 파일 준비: 0/20
- 기술 통과: 0/20
- 사람 청취 필요: 20/20
- 오디오 세트 fingerprint: `70cf685547622ec8d6859fb5e2988b6ebb97ccb19b6e285b5010172d851ef6c4`
- 청취 유의: 0개는 96kbps 미만이지만 기존 144개 기술 감사 기준은 통과

이 감사는 MP3 파일 존재, 파싱, 길이, 비트레이트, 채널, SHA-256만 확인한다. 한국어 억양, 연기, 호흡, 장면 적합성은 사람 청취 점수로만 통과시킬 수 있다.

## 5단계 실청취 게이트

- 청취 전 오디오 세트 fingerprint가 `70cf685547622ec8d6859fb5e2988b6ebb97ccb19b6e285b5010172d851ef6c4`와 같은지 확인한다.
- 20개 라인을 아래 순서 그대로 듣고, 각 라인별 총점과 critical defect 여부를 사람이 입력한다.
- 통과 기준은 20/20 채점 완료, 평균 90/100 이상, critical defect 0, 재생성 후보 또는 waiver 사유 기록이다.
- `regen_needed`, `critical`, `fatal`, `p0_fail`, `치명`, `재생성` 메모가 있으면 공개 GO로 올리지 않는다.
- 이 단계는 자동 점수 입력 금지다. workbench와 template은 기록 도구일 뿐 사람 청취를 대체하지 않는다.

## 청취 순서

| No | Chapter | Event | Label | 상태 | Duration | Bitrate | Channels | SHA-256 | File |
|---:|---|---|---|---|---:|---:|---:|---|---|
| 1 | CH01 | EV_CH01_BRIEFING | CH01 출격 브리핑 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH01/EV_CH01_BRIEFING.mp3` |
| 2 | CH01 | EV_CH01_BOSS_BROADCAST | CH01 보스 방송 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH01/EV_CH01_BOSS_BROADCAST.mp3` |
| 3 | CH01 | EV_CH01_EXTRACTION | CH01 철수 판단 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH01/EV_CH01_EXTRACTION.mp3` |
| 4 | CH01 | EV_CH01_EXTRACTION_PREP | CH01 철수 준비 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH01/EV_CH01_EXTRACTION_PREP.mp3` |
| 5 | CH02 | EV_CH02_ENTRY | CH02 수문 진입 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH02/EV_CH02_ENTRY.mp3` |
| 6 | CH02 | EV_CH02_SLUICE_BOSS | CH02 수문 보스 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH02/EV_CH02_SLUICE_BOSS.mp3` |
| 7 | CH02 | EV_CH02_EXTRACTION | CH02 철수 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH02/EV_CH02_EXTRACTION.mp3` |
| 8 | CH02 | EV_CH02_EXTRACTION_PREP | CH02 철수 준비 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH02/EV_CH02_EXTRACTION_PREP.mp3` |
| 9 | CH03 | EV_CH03_ENTRY | CH03 정원 진입 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH03/EV_CH03_ENTRY.mp3` |
| 10 | CH03 | EV_CH03_BOSS_GARDEN | CH03 정원 보스 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH03/EV_CH03_BOSS_GARDEN.mp3` |
| 11 | CH03 | EV_CH03_EXTRACTION | CH03 철수 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH03/EV_CH03_EXTRACTION.mp3` |
| 12 | CH03 | EV_CH03_EXTRACTION_PRESSURE | CH03 철수 압박 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH03/EV_CH03_EXTRACTION_PRESSURE.mp3` |
| 13 | CH04 | EV_CH04_ENTRY | CH04 분류장 진입 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH04/EV_CH04_ENTRY.mp3` |
| 14 | CH04 | EV_CH04_BOSS_PICKER | CH04 분류기 보스 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH04/EV_CH04_BOSS_PICKER.mp3` |
| 15 | CH04 | EV_CH04_EXTRACTION | CH04 철수 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH04/EV_CH04_EXTRACTION.mp3` |
| 16 | CH04 | EV_CH04_PRE_BOSS_CHECK | CH04 보스 전 점검 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH04/EV_CH04_PRE_BOSS_CHECK.mp3` |
| 17 | CH04 | EV_CH04_EXTRACTION_PREP | CH04 철수 준비 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH04/EV_CH04_EXTRACTION_PREP.mp3` |
| 18 | CH05 | EV_CH05_ENTRY | CH05 종착역 진입 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH05/EV_CH05_ENTRY.mp3` |
| 19 | CH05 | EV_CH05_BOSS_LINES | CH05 보스 대사 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH05/EV_CH05_BOSS_LINES.mp3` |
| 20 | CH05 | EV_CH05_EXTRACTION | CH05 철수 엔딩 | 누락 | 0s | 0kbps | 0 | `` | `public/generated/audio/tts/P1/CH05/EV_CH05_EXTRACTION.mp3` |

## 다음 수동 단계

1. 위 순서대로 20개 MP3를 실제로 청취한다.
2. `docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md` 또는 workbench에 총점, 연기, 한국어, 장면감, 기술 안전, 흐름 적합성, 메모를 채운다.
3. 청취자가 들은 파일 세트가 이 fingerprint와 같은지 확인한 뒤 evidence import와 수동 증거 이후 리뷰를 진행한다.
