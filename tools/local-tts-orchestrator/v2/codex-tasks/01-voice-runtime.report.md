구현 완료했습니다. 음성 파일 생성이나 공개 자산 변경은 하지 않았고, `docs/ops`는 감사 전후 706개 파일의 경로와 SHA-256이 완전히 동일합니다.

변경 파일

- [EventScreen.tsx](G:/Donggri_DevDrive/repos/DonggrolGameBook/apps/part1/src/screens/EventScreen.tsx:16)
  - 430–478: 내레이션 설정, 현재 음성 줄까지의 공개 순서 상태 추가
  - 527–536: 이벤트 전환 시 화자·음성 공개 상태 초기화
  - 576–629: 화면 블록/줄 순서 재정렬, 숨겨진 블록 제외, 내레이션 설정 필터 적용
  - 609–610: 내레이션·시스템 음성 재생 시 대화 화자 강조 해제
  - 727–730: CH01 패널에서도 중립 화자 상태 유지
  - 861: 클립 시작 전 해당 줄과 앞선 줄을 즉시 완전 공개
  - 선택 시 기존 `cancelNarration()` → `stopActiveVoiceLine()` 경로 유지·검증

- [contentLoader.ts](G:/Donggri_DevDrive/repos/DonggrolGameBook/apps/part1/src/loaders/contentLoader.ts:3)
  - 244–270: 현재 이벤트와 직접 연결된 다음 이벤트별로 장면 순서상 첫 2개 음성만 선로딩
  - 챕터 전체 선로딩은 하지 않음

- [test-part1-voice-v2-runtime-order.ts](G:/Donggri_DevDrive/repos/DonggrolGameBook/scripts/test-part1-voice-v2-runtime-order.ts:1)
  - 1–28: 섞인 대사·내레이션·시스템 큐의 장면 순서 및 `narrationVoice=false` 필터 2개 assertion

이미 완료돼 있던 `approvedVoiceManifest.ts`, `playerSettings.ts`, `App.tsx`의 10월 3일 변경은 그대로 보존했습니다. `audio.ts`, `narration.ts`, 프롤로그 호출은 수정하지 않았습니다.

핵심 검증

- PASS — `npx tsc -p apps/part1 --noEmit`
- PASS — `npx tsx scripts/test-part1-voice-v2-runtime-order.ts`
- PASS — `node scripts/audit-part1-voice-direction.mjs`
- PASS — `node scripts/test-part1-toss-approved-voice-closure.mjs`
- PASS — `node scripts/audit-apr031-part1-audio-urgency.mjs`
- FAIL(기존 상태) — `node scripts/audit-part1-cinematic-prologue.mjs`
  - `audio_mixer_not_gated`
  - 이번 변경과 무관한 기존 `audio.ts` 계약 상태

grep로 발견한 추가 검사

- PASS: `node scripts/audit-apr031-p1-toss-blackout.mjs`
- PASS: `node scripts/audit-part1-bgm-system.mjs`
- PASS: `node scripts/audit-part1-gameplay-finish.mjs`
- PASS: `node scripts/audit-part1-mobile-lifecycle.mjs`
- PASS: `node scripts/audit-part1-outcome-presentation.mjs`
- PASS: `node scripts/audit-part1-speaker-visual-authority.mjs`
- PASS: `node scripts/audit-part1-step04-media-boundary.mjs`
- PASS: `node scripts/audit-part1-web-media-deploy-closure.mjs`
- PASS: `node scripts/story/verify-choice-receipts.mjs`
- PASS: `node scripts/story/verify-npc-scene-cast.mjs`
- PASS: `node scripts/test-p1-conditional-scene-blocks.mjs`
- PASS: `npx tsx scripts/test-part1-immutable-media-index.ts`
- PASS: `npx tsx scripts/verify-part1-ch01-exchange-state.ts`

기존 데이터·점수·freshness 계약 때문에 실패한 검사:

- `node scripts/audit-part1-4-full-campaign-regression.mjs`
- `node scripts/audit-part1-950-scorecard.mjs`
- `node scripts/audit-part1-bgm-loop-fitness.mjs`
- `node scripts/audit-part1-bounded-state-reachability.mjs`
- `node scripts/audit-part1-remaining-storyline-slice.mjs`
- `node scripts/audit-part1-step06-vertical-slice.mjs`
- `node scripts/audit-part1-step13-editorial.mjs`
- `node scripts/audit-part1-step13-editorial-v2.mjs`
- `node scripts/audit-part1-step14-pacing.mjs`
- `node scripts/audit-part1-step14-pacing-contract.mjs`
- `node scripts/audit-part1-toss-inapp-feasibility.mjs`
- `node scripts/audit-part1-web-local-closeout.mjs`
- `node scripts/audit-wave12-part-completion-seals.mjs`
- `node scripts/story/verify-v001-document-contracts.mjs`
- `node scripts/story/verify-voice-rules.mjs`
- `npx tsx scripts/test-apr029-p1-readback-runtime.tsx` — 기존 mock가 `response.text()`를 제공하지 않음
- `npx tsx scripts/story/verify-s13-narration-selector.ts` — 기존 selector 기대 목록 불일치

`node scripts/audit-part1-visual-payload.mjs`는 2분 30초 이상 출력 없이 지속되어 중단했습니다. 변경·운영용 `apply-*`, `ops-*`, `promote-*`, `write-*` 스크립트는 검사 대상이 아니며 금지된 상태 변경을 피하려고 실행하지 않았습니다.

현재 경로는 `G:\Donggri_DevDrive\repos\DonggrolGameBook`입니다. 저장소는 기존부터 `main...origin/main [ahead 2]` 및 광범위한 dirty 상태였으며 이를 보존했습니다. commit/push/delete/deploy는 없고, 허용 범위 밖 handoff/evidence 문서도 갱신하지 않았습니다.

