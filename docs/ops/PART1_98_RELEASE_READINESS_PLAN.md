# Part 1 98점 릴리스 준비도 계획

## 현재 상태

- 전체 Part 1 릴리스 준비도: 94.2/100
- 자동화 가능 준비도: 97.2/100
- 공개 테스트 상태: NO-GO
- 이유: 수동 voice 청취와 실기기 모바일 검증이 아직 입력되지 않음

## 98점 도달 조건

98점은 다음 조건이 모두 충족될 때만 유효하다.

1. TTS 20-line human listening 평균이 90점 이상
2. TTS 20-line critical defect가 0개
3. TTS regeneration decision이 `waive_no_regeneration_needed`이거나 재생성 후보가 명시됨
4. 실제 모바일 기기 첫 3분 체감 점수가 90점 이상
5. 모바일 audio unlock 결과가 pass
6. public test decision이 `go`
7. `npm run qa:part1:gates`가 pass/tracked가 아니라 public test ready까지 pass
8. `npm run qa:part1:score`의 `whole_part1_score`가 98.0 이상

## 추가된 도구

### 리뷰 페이지 생성

```powershell
npm run ops:part1:review-page
```

출력:

- `apps/part1/part1-release-review.html`
- `docs/ops/PART1_RELEASE_REVIEW_RESULTS.example.json`

로컬 확인 URL:

```text
http://127.0.0.1:4189/part1-release-review.html
```

### 리뷰 결과 적용

리뷰 페이지에서 저장한 결과 JSON을 다음 경로에 둔다.

```text
docs/ops/PART1_RELEASE_REVIEW_RESULTS.json
```

그 다음 실행한다.

```powershell
npm run ops:part1:apply-review
npm run qa:part1:gates
npm run qa:part1:score
```

## Gemini 재평가

Gemini CLI read-only 재평가 결과:

- 새 98점 달성 경로는 정직하고 충분함
- 수동 입력 전 현재 전체 점수는 94.2/100
- 리뷰 페이지에서 20개 voice 평균 90점 이상, 모바일 첫 3분 점수 90점 이상, public test decision `go`가 기록되면 98/100 목표는 유효함

## 현재 남은 작업

| 항목 | 상태 | 담당 |
|---|---|---|
| 20개 voice 실제 청취 | pending | human reviewer |
| 실제 모바일 첫 3분 체감 | pending | human reviewer |
| 결과 JSON 저장 | pending | human reviewer |
| 적용 스크립트 실행 | pending | Codex/user |
| 최종 점수 재산정 | pending | Codex |

## 주의

Codex는 음성을 실제 인간처럼 청취하거나 물리적 모바일 기기를 체감할 수 없다. 따라서 현재 상태에서 98점을 선언하면 품질 기록상 허위가 된다. 98점은 위 수동 증거가 입력된 뒤에만 선언한다.
