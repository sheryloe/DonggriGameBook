# CHANGELOG

## Unreleased

- Added an open-source Chatterbox Multilingual v2 audition pipeline for Part 1 Korean voice lines, including local setup, queue generation, WAV/MP3 generation, audit, guarded runtime approval, speaker reference profile, and an ops decision note.

- Part 1 수동 게이트 상태 JSON(`docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json`)과 ASCII 앵커 기반 체크를 추가해 Windows 콘솔 인코딩과 무관하게 공개 테스트 게이트를 재검증 가능하게 정리.
- Part 1 목표 완료 감사 스크립트(`npm run qa:part1:goal`)와 감사 보고서(`docs/ops/PART1_GOAL_COMPLETION_AUDIT.md`)를 추가해 목표 범위 완료와 공개 테스트 GO 판정을 분리.
- Gemini CLI 직접 평가 보고서와 10단계 개선안 반영 보고서를 추가하고, Codex 자동 수정 항목(오디오 실패 피드백, 중복 재생 방어, 반응속도 텔레메트리, 수동 상태 동기화)을 구현.

- Part 1 QA 게이트를 강화해 smoke/representative QA가 오류, 오버플로우, 오디오 미동작, 대표 케이스 누락을 만나면 실패하도록 변경.
- Part 1 전투 선택지의 React key 충돌을 수정해 long-route QA 콘솔 경고를 제거.
- Part 1 TTS 144개 기술 감사를 재실행하고 144/144 통과 상태를 문서에 반영.
- Part 1 최종 평가 보고서와 TTS 20-line 청취 템플릿을 공개 테스트 전환 기준에 맞춰 갱신.
- Part 1 공개 전환 게이트 감사 스크립트(`npm run qa:part1:gates`)와 감사 보고서를 추가.
- Part 1 수동 공개 테스트 체크리스트를 추가해 TTS 청취, 첫 3분 몰입, 390px 실기기 UX, 반복 재생 품질을 기록 가능하게 정리.
