# Part 1 Gemini CLI 10단계 개선안 및 Codex 반영 보고서

작성일: 2026-05-10  
범위: Part 1 / CH01~CH05  
Gemini 평가 원문: `docs/ops/PART1_GEMINI_CLI_EVALUATION.md`

## 1. Gemini CLI 실행 결과

- 실행 도구: Gemini CLI 0.41.2
- 실행 방식: read-only 평가자 모드
- 산출물: `docs/ops/PART1_GEMINI_CLI_EVALUATION.md`
- Gemini 판정:
  - 완성도: 85/100
  - Private Test: GO
  - Public Test: NO-GO
  - Release Test: NO-GO

## 2. 10단계 개선안 처리 상태

| 단계 | 개선 항목 | 처리 상태 | Codex 조치 | 검증 |
|---:|---|---|---|---|
| 1 | TTS 20-line 청취 평가 및 점수 입력 | 수동 대기 | 기존 템플릿 유지 | `PART1_TTS_20LINE_LISTENING_TEMPLATE.md` |
| 2 | P0 + P1 재생성 후보 확정 | 수동 대기 | 수동 상태 JSON으로 추적 | `PART1_MANUAL_PUBLIC_TEST_STATUS.json` |
| 3 | 모바일 실기기 390px 3분 몰입 테스트 | 수동 대기 | 체크리스트 유지 | `PART1_MANUAL_PUBLIC_TEST_CHECKLIST.md` |
| 4 | 브라우저 Audio Unlock/재생 실패 테스트 | 부분 자동 보강 | 오디오 실패 기록, 안내 배너, gate 실패 조건 추가 | `npm run qa:part1` |
| 5 | 선택지 터치/전투 렌더링 체감 속도 로깅 | 자동 반영 | `__part1Telemetry.interactions` 추가 | `npm run build:part1` |
| 6 | TTS/SFX 연속 재생 중복 방어 | 자동 반영 | one-shot throttle, voice line overlap pause 추가 | `npm run qa:part1` |
| 7 | 확정 TTS 후보군 재생성 스크립트 실행 | 수동 대기 | 후보 확정 전 실행 보류 | 수동 점수 입력 후 진행 |
| 8 | 수동/자동 상태 통합 산출물 갱신 | 자동 반영 | `ops:part1:manual-sync` 추가 | `npm run ops:part1:manual-sync` |
| 9 | Safari / Chrome 모바일 브라우저 평가 | 수동 대기 | 실기기 체크리스트로 추적 | 실기기 테스트 필요 |
| 10 | Public Test GO 선언 및 릴리즈 브랜치 태깅 | 수동 대기 | `public_test_ready=false` 유지 | 수동 게이트 pass 후 진행 |

## 3. Codex 반영 내용

- `apps/part1/src/utils/audio.ts`
  - 오디오 재생 실패를 `__part1AudioDebug.failures`와 `lastError`에 기록.
  - `part1-audio-state` 이벤트를 발생시켜 UI에서 사용자에게 안내 가능하게 변경.
  - 짧은 시간 안에 같은 SFX/TTS가 중복 재생되는 상황을 throttle로 방어.
  - 새 음성 라인이 시작될 때 이전 음성 라인을 정지해 겹침을 줄임.
- `apps/part1/src/App.tsx`
  - 오디오 실패 안내 배너 추가.
  - 모바일 주소창 환경 대응을 위해 로딩/오류 화면 높이를 `100dvh`로 변경.
- `apps/part1/src/utils/narration.ts`
  - 브라우저 TTS fallback의 rate/pitch를 낮춰 과하게 밝은 기본 음성 톤을 줄임.
- `apps/part1/src/utils/telemetry.ts`
  - 선택지, 지도 노드, 전투 패턴 입력 반응 시간을 `window.__part1Telemetry.interactions`로 기록.
- `apps/part1/src/index.css`
  - `100dvh` 기반 높이와 최소 44px 터치 타깃을 보강.
- `scripts/sync-part1-manual-status.mjs`
  - TTS 20-line 채점표를 읽어 `PART1_MANUAL_PUBLIC_TEST_STATUS.json`의 MANUAL-001 상태와 evidence를 동기화.
- `scripts/qa-part1-playtest.mjs`, `scripts/verify-part1-public-gates.mjs`
  - 오디오 실패 수가 0이 아니면 smoke/public gate가 실패하도록 강화.

## 4. 검증 결과

```powershell
npm run build:part1
npm run ops:part1:manual-sync
npm run qa:part1 -- http://127.0.0.1:4188/
npm run qa:part1:gates
npm run qa:part1:goal
```

- build: pass
- manual-sync: MANUAL-001 pending, unscoredRows=20, publicTestReady=false
- smoke QA: pass, audioFailures=0
- public gates: pass, automatic_gates_passed=true, manual_gates_tracked=true
- goal audit: pass, goal_achieved=true, public_test_ready=false

## 5. 남은 항목

- 실제 TTS 20-line 청취 점수 입력.
- 점수 기반 P0/P1 재생성 후보 확정.
- iOS/Android 실기기 390px 평가.
- 첫 3분 몰입, 선택지 반응 속도, 반복 재생 피로 체감 기록.
- 위 항목이 pass로 닫힌 뒤에만 Public Test GO로 전환.
