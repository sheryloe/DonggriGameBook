# Part 1 TTS 20-line 사람 청취 템플릿

- 작성일: 2026. 06. 06.
- 상태: 사람 청취 점수 입력 대기
- 기준: 평균 90/100 이상, critical defect 0, 20/20 라인 모두 채점

## 사용 원칙

- 이 문서는 공개 테스트 GO 직전의 수동 청취 증거를 기록하기 위한 템플릿이다.
- 자동 QA 점수만으로는 공개 테스트 GO를 선언하지 않는다.
- `critical`, `fatal`, `p0_fail`, `fail`, `치명`, `실패`, `재생성` 신호가 메모에 있으면 해당 라인은 통과로 보지 않는다.
- 재생성 후보를 고르지 않는 경우에도 명시적인 waiver 사유를 적는다.
- runtime 음성과 Chatterbox 후보 비교는 `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html`에서 수행한다.

## 5단계 실청취 게이트

- 청취 전 `docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.md`의 오디오 세트 fingerprint와 실제 파일 세트가 같은지 확인한다.
- 20개 라인을 아래 순서 그대로 듣고, 한 라인도 건너뛰지 않는다.
- 통과 기준은 20/20 채점 완료, 평균 90/100 이상, critical defect 0, 재생성 후보 또는 waiver 사유 기록이다.
- `regen_needed`, `critical`, `fatal`, `p0_fail`, `치명`, `재생성` 메모가 있으면 공개 GO로 올리지 않는다.
- 자동 점수 입력은 금지다. 이 템플릿과 workbench는 기록 도구이며 사람 청취를 대체하지 않는다.

## 청취 대상 20개 라인

- [x] 1. P1-CH01-EV_CH01_BRIEFING / CH01 / 출격 브리핑
- [x] 2. P1-CH01-EV_CH01_BOSS_BROADCAST / CH01 / 보스 방송
- [x] 3. P1-CH01-EV_CH01_EXTRACTION / CH01 / 철수 판단
- [x] 4. P1-CH01-EV_CH01_EXTRACTION_PREP / CH01 / 철수 준비
- [x] 5. P1-CH02-EV_CH02_ENTRY / CH02 / 수문 진입
- [x] 6. P1-CH02-EV_CH02_SLUICE_BOSS / CH02 / 수문 보스
- [x] 7. P1-CH02-EV_CH02_EXTRACTION / CH02 / 철수
- [x] 8. P1-CH02-EV_CH02_EXTRACTION_PREP / CH02 / 철수 준비
- [x] 9. P1-CH03-EV_CH03_ENTRY / CH03 / 정원 진입
- [x] 10. P1-CH03-EV_CH03_BOSS_GARDEN / CH03 / 정원 보스
- [x] 11. P1-CH03-EV_CH03_EXTRACTION / CH03 / 철수
- [x] 12. P1-CH03-EV_CH03_EXTRACTION_PRESSURE / CH03 / 철수 압박
- [x] 13. P1-CH04-EV_CH04_ENTRY / CH04 / 분류장 진입
- [x] 14. P1-CH04-EV_CH04_BOSS_PICKER / CH04 / 분류기 보스
- [x] 15. P1-CH04-EV_CH04_EXTRACTION / CH04 / 철수
- [x] 16. P1-CH04-EV_CH04_PRE_BOSS_CHECK / CH04 / 보스 전 점검
- [x] 17. P1-CH04-EV_CH04_EXTRACTION_PREP / CH04 / 철수 준비
- [x] 18. P1-CH05-EV_CH05_ENTRY / CH05 / 종착역 진입
- [x] 19. P1-CH05-EV_CH05_BOSS_LINES / CH05 / 보스 대사
- [x] 20. P1-CH05-EV_CH05_EXTRACTION / CH05 / 철수 엔딩

## 채점표

| No | 우선순위 | Event ID | 설명 | 총점(100) | 연기(10) | 한국어(10) | 음량감(10) | 기술 노이즈(10) | 후속조치(10) | 메모 |
|---:|---|---|---|---:|---:|---:|---:|---:|---:|---|
| 1 | P0 | P1-CH01-EV_CH01_BRIEFING | CH01 출격 브리핑 |  |  |  |  |  |  |  |
| 2 | P0 | P1-CH01-EV_CH01_BOSS_BROADCAST | CH01 보스 방송 |  |  |  |  |  |  |  |
| 3 | P0 | P1-CH01-EV_CH01_EXTRACTION | CH01 철수 판단 |  |  |  |  |  |  |  |
| 4 | P0 | P1-CH01-EV_CH01_EXTRACTION_PREP | CH01 철수 준비 |  |  |  |  |  |  |  |
| 5 | P0 | P1-CH02-EV_CH02_ENTRY | CH02 수문 진입 |  |  |  |  |  |  |  |
| 6 | P0 | P1-CH02-EV_CH02_SLUICE_BOSS | CH02 수문 보스 |  |  |  |  |  |  |  |
| 7 | P0 | P1-CH02-EV_CH02_EXTRACTION | CH02 철수 |  |  |  |  |  |  |  |
| 8 | P0 | P1-CH02-EV_CH02_EXTRACTION_PREP | CH02 철수 준비 |  |  |  |  |  |  |  |
| 9 | P0 | P1-CH03-EV_CH03_ENTRY | CH03 정원 진입 |  |  |  |  |  |  |  |
| 10 | P0 | P1-CH03-EV_CH03_BOSS_GARDEN | CH03 정원 보스 |  |  |  |  |  |  |  |
| 11 | P0 | P1-CH03-EV_CH03_EXTRACTION | CH03 철수 |  |  |  |  |  |  |  |
| 12 | P0 | P1-CH03-EV_CH03_EXTRACTION_PRESSURE | CH03 철수 압박 |  |  |  |  |  |  |  |
| 13 | P0 | P1-CH04-EV_CH04_ENTRY | CH04 분류장 진입 |  |  |  |  |  |  |  |
| 14 | P0 | P1-CH04-EV_CH04_BOSS_PICKER | CH04 분류기 보스 |  |  |  |  |  |  |  |
| 15 | P0 | P1-CH04-EV_CH04_EXTRACTION | CH04 철수 |  |  |  |  |  |  |  |
| 16 | P0 | P1-CH04-EV_CH04_PRE_BOSS_CHECK | CH04 보스 전 점검 |  |  |  |  |  |  |  |
| 17 | P0 | P1-CH04-EV_CH04_EXTRACTION_PREP | CH04 철수 준비 |  |  |  |  |  |  |  |
| 18 | P0 | P1-CH05-EV_CH05_ENTRY | CH05 종착역 진입 |  |  |  |  |  |  |  |
| 19 | P0 | P1-CH05-EV_CH05_BOSS_LINES | CH05 보스 대사 |  |  |  |  |  |  |  |
| 20 | P0 | P1-CH05-EV_CH05_EXTRACTION | CH05 철수 엔딩 |  |  |  |  |  |  |  |

## 판정

| 항목 | 기준 | 결과 |
|---|---|---|
| 채점 완료 | 20/20 |  |
| 평균 점수 | 90/100 이상 |  |
| Critical defect | 0 |  |
| 재생성 후보 또는 waiver | 기록 필요 |  |

재생성 후보 또는 waiver 메모:

```text

```
