# Part 1 수동 공개 테스트 체크리스트

- 작성일: 2026. 06. 06.
- 상태: 사람 청취와 실제 기기 평가 대기
- 목적: 자동 QA가 대체할 수 없는 공개 테스트 직전 감각 증거를 기록한다.

## 기준 산출물

- `docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html`
- `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html`
- `docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json`
- `docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.md`
- `docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json`
- `docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.md`

## 1. 테스트 환경

| 항목 | 값 |
|---|---|
| 테스트 날짜 |  |
| 담당자 |  |
| 기기 모델 |  |
| OS / 브라우저 |  |
| 화면 폭 | 360-430px, 목표 390px |
| 네트워크 |  |
| 빌드/URL |  |
| 실제 기기 테스트 시작 시각 |  |
| Audio unlock 관찰 시각 |  |
| 스크린샷 SHA-256 |  |
| 영상 SHA-256 |  |

## 2. TTS 20-line 사람 청취 평가

<!-- gate:manual-tts -->

- 원본 템플릿: `docs/ops/PART1_TTS_20LINE_LISTENING_TEMPLATE.md`
- runtime/Chatterbox 비교 청취: `docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html`

| 항목 | 기준 | 결과 |
|---|---|---|
| 20개 전체 청취 | 20/20 |  |
| 평균 점수 | 90/100 이상 |  |
| P0 치명 결함 | 0건 |  |
| 재생성 후보 결정 | 후보 선택 또는 명시적 waiver |  |

<!-- gate:regen-candidates -->

재생성 후보 또는 waiver 메모:

```text

```

## 3. 첫 3분 몰입 평가

<!-- gate:first-3-min -->

| 시간대 | 확인 항목 | 결과 |
|---|---|---|
| 0:00-1:00 | 시작 버튼, audio unlock, 첫 화면 이해 |  |
| 1:00-2:00 | TTS/텍스트/이미지 조합, 몰입 유지 |  |
| 2:00-3:00 | 첫 선택지 반응, 전투/위험 진입 이해 |  |

체감 평점과 근거:

```text

```

## 4. 390px 실제 모바일 UX 평가

<!-- gate:mobile-390 -->

| 항목 | 기준 | 결과 |
|---|---|---|
| 가로 오버플로 | 없음 |  |
| 선택지 위치 | 하단 UI와 겹치지 않음 |  |
| 스크롤 | 주요 버튼이 가려지지 않음 |  |
| Audio unlock | 첫 사용자 제스처 뒤 BGM/SFX/TTS 정상 |  |
| 반복 체감 | 프리뷰 중복과 불쾌한 반복 없음 |  |
| 증거 해시 | 스크린샷 또는 영상 SHA-256 하나 이상 기록 |  |

문제 기록:

```text

```

## 5. 공개 테스트 전환 판정

<!-- gate:public-decision -->

| 조건 | 상태 |
|---|---|
| TTS 20-line 점수 입력 완료 | Pending |
| 재생성 후보 결정 또는 waiver | Pending |
| 첫 3분 몰입 90+ 확인 | Pending |
| 390px 실제 기기 확인 | Pending |
| Mobile audio unlock 확인 | Pending |
| 실제 기기 screenshot/video hash 기록 | Pending |
| Post-manual 98+ 감독단 status 생성 | Pending |

최종 판정:

- [ ] 공개 테스트 GO
- [ ] Public Test NO-GO

판정 근거:

```text

```
