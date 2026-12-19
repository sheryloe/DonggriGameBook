# Part 1 목표 범위 커버리지 감사

- 생성 시각: 2026-10-02T22:00:00.729Z
- 통과: false
- 공개 테스트 GO 허용: false
- 수동 증거 필요: true

## 목표

DonggrolGameBook Part 1 CH01~CH05의 Gemini/20년차 감독단 평가 98+ 목표와 CH01 반복, same-next, 보스 aftermath, 잠금 조건 안내, release/mobile/audio 증거 경계 고도화 범위를 감사한다.

## 커버리지

| ID | 요구사항 | 상태 | 증거 | 산출물 |
|---|---|---|---|---|
| SCOPE-001 | CH01 첫 10분 반복 피로를 자동 반복 감사 기준으로 막는다. | 통과 (pass) | flowPass=true, ch01First10=true, focused=10/10, choices=19, lowSignal=0, truncatedLabels=0, repeatedLabels=0, repeatedPreviews=0, repeatedNarrative=0 | output/part1-flow-audit/result.json; docs/ops/PART1_CH01_FIRST10_AUDIT.json |
| SCOPE-002 | same-next 체감 분기 문제를 stat-only 합류와 미해결 합류 0으로 추적한다. | 통과 (pass) | pass=true, agencyOutcomes=true, p0=0, p1=0, sameNextMulti=2, sameNextResolved=2, sameNextUnresolved=0, sameNextStatOnly=0, splitChoices=213, splitSourceEvents=96, sameNextGroups=2, resolvedSameNextGroups=2, unresolvedSameNextGroups=0 | docs/ops/PART1_EXTRACTION_QUALITY_AUDIT.json; docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json |
| SCOPE-003 | 보스 aftermath와 carry-line은 챕터별 결과감이 생기도록 director polish evidence를 유지한다. | 통과 (pass) | bossLines=5, rewrittenOutcomeEvents=211, rewrittenChoices=21, bossLock=true, mainBossEvents=5, aftermathTargets=10 | docs/ops/PART1_DIRECTOR_98_POLISH.json; docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json |
| SCOPE-004 | 잠금 조건 안내는 map UI와 eventRunner 양쪽 조건 평가, 모바일 locked hint 관찰로 확인한다. | 통과 (pass) | requiresConnections=11, conditionSafety=true, unknownConditions=0, eventRunnerRequires=true, mapRequires=true, lockedHintCount=4, bossLock=true, conditionalChoices=100, directRequires=11 | docs/ops/PART1_CONDITION_SAFETY_AUDIT.json; docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json; apps/part1/src/engine/eventRunner.ts; apps/part1/src/screens/ChapterMapScreen.tsx; output/part1-mobile-cdp/summary.json |
| SCOPE-005 | release/mobile/audio 증거 경계는 자동 통과와 공개 테스트 GO를 분리한다. | 실패 (fail) | cdpAudioPass=true, tts20=0/20, humanListeningRequired=20, publicReady=false, goalAchieved=false, postManualPass=false, releaseGoAllowed=false | output/part1-mobile-cdp/summary.json; docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json; docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json; docs/ops/PART1_GOAL_COMPLETION_AUDIT.json |
| SCOPE-006 | Gemini/20년차 감독단 내부 렌즈 98+ 근거를 유지하되 공개 테스트 GO는 수동 증거 전까지 닫아 둔다. | 통과 (pass) | internalAllLenses=true, lenses98=true, publicGoProven=false | docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json |
| SCOPE-007 | 목표 감사는 한국어 ops 증거와 게임 산출물을 반복 가능하게 검증한다. | 통과 (pass) | goalAuditPresent=true, goalChecks=14, goalValid=false, koreanOps=true, koreanFiles=74, releaseFresh=true | docs/ops/PART1_GOAL_COMPLETION_AUDIT.json; docs/ops/PART1_KOREAN_OPS_TEXT_AUDIT.json; docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json |
| SCOPE-008 | 98-chain and completion-path must both include the post-manifest closure negative guard. | 통과 (pass) | qaChainScript=true, qaChainIncludesNegative=true, completionPath024B=true, selfTestFlag=true | package.json; scripts/verify-part1-completion-path.mjs; scripts/audit-part1-evidence-order.mjs |
| SCOPE-009 | 98-chain and completion-path must both include the manual-proof follow-up missing-command and wrong-order negative guards. | 통과 (pass) | manualProofNegativeScript=true, manualProofWrapperIncludesNegative=true, completionPath019D=true, completionPath019E=true, completionPath028E=true, completionPath028F=true, missingFlag=true, wrongOrderFlag=true | package.json; scripts/verify-part1-completion-path.mjs; scripts/audit-part1-manual-proof-readiness.mjs |
| SCOPE-010 | release candidate freshness must guard objective Korean readback outputs and drift self-test. | 통과 (pass) | packageSelfTest=true, manifestExcludesJson=true, manifestExcludesMd=true, freshnessJson=true, freshnessMd=true, freshnessPostManifest=true, freshnessGuardian=true, freshnessSelfTest=true, freshnessSwitch=true, evidenceOrderClosure=true | package.json; scripts/write-part1-release-candidate-manifest.mjs; scripts/verify-part1-release-candidate-freshness.mjs; docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json |
| SCOPE-011 | mobile/CDP automated evidence must prove app-server self-start and Chrome ownership boundary fields, while release freshness guards summary drift. | 통과 (pass) | summaryPass=true, schema=donggrol.part1.mobile_cdp_audio_summary.v1, appServerStartedType=boolean, chromeStartedType=boolean, ensureServer=true, stopServer=true, stopChrome=true, cleanup=true, summaryDriftGuard=true, semanticGuard=true, qaChainMobile=true | scripts/qa-part1-cdp-mobile-audio.mjs; output/part1-mobile-cdp/summary.json; scripts/verify-part1-release-candidate-freshness.mjs; package.json |
| SCOPE-012 | 98+ goal execution board must be regenerated, Korean-audited, objective-readback audited, and guarded without creating a release-manifest self-reference loop. | 통과 (pass) | boardVerdict=automatic_work_pending, automaticDone=false, publicGoDone=false, blockers=5, opsScript=true, qaChain=true, manifestScript=true, manifestExcludesGenerated=true, freshnessScript=true, koreanOps=true/74, objectiveReadback=true/13 | docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json; scripts/write-part1-98-goal-execution-board.mjs; scripts/audit-part1-korean-ops-text.mjs; scripts/audit-part1-objective-korean-readback.mjs; scripts/write-part1-release-candidate-manifest.mjs; scripts/verify-part1-release-candidate-freshness.mjs; package.json |

## 판정

- 목표 범위 자동 증거에 실패 항목이 있다. 실패 항목을 먼저 보강해야 한다.
