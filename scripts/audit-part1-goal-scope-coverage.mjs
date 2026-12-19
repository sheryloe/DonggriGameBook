import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_GOAL_SCOPE_COVERAGE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_GOAL_SCOPE_COVERAGE_AUDIT.md");
const selfTestCh01First10Repeat = process.argv.includes("--self-test-ch01-first10-repeat");
const selfTestSameNextScopeRegression = process.argv.includes("--self-test-same-next-scope-regression");
const selfTestMissingBossAftermath = process.argv.includes("--self-test-missing-boss-aftermath");
const selfTestMissingLockedRouteTeaching = process.argv.includes("--self-test-missing-locked-route-teaching");
const selfTestMissingQaSpine = process.argv.includes("--self-test-missing-qa-spine");

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

async function readText(relativePath) {
  return readFile(path.join(root, relativePath), "utf8");
}

function row(id, requirement, status, evidence, artifact) {
  return { id, requirement, status, evidence, artifact };
}

function passIf(condition) {
  return condition ? "pass" : "fail";
}

function statusKo(value) {
  if (value === "pass") return "통과 (pass)";
  if (value === "fail") return "실패 (fail)";
  return String(value ?? "");
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

const [
  flow,
  ch01First10,
  agencyOutcomes,
  bossLockTeaching,
  extraction,
  directorPolish,
  directorStatus,
  mobileCdp,
  tts20,
  gates,
  goal,
  koreanOps,
  objectiveReadback,
  goalBoard,
  postManual,
  releaseFreshness,
  conditionSafety,
  eventRunnerSource,
  chapterMapSource,
  packageSource,
  completionPathSource,
  manifestWriterSource,
  releaseCandidateFreshnessSource,
  evidenceOrderSource,
  mobileCdpSource,
  koreanOpsSource,
  objectiveReadbackSource,
  goalBoardSource,
] = await Promise.all([
  readJson("output/part1-flow-audit/result.json"),
  readJson("docs/ops/PART1_CH01_FIRST10_AUDIT.json"),
  readJson("docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json"),
  readJson("docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json"),
  readJson("docs/ops/PART1_EXTRACTION_QUALITY_AUDIT.json"),
  readJson("docs/ops/PART1_DIRECTOR_98_POLISH.json"),
  readJson("docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json"),
  readJson("output/part1-mobile-cdp/summary.json"),
  readJson("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json"),
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"),
  readJson("docs/ops/PART1_GOAL_COMPLETION_AUDIT.json"),
  readJson("docs/ops/PART1_KOREAN_OPS_TEXT_AUDIT.json"),
  readJson("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json"),
  readJson("docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json"),
  readJson("docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json"),
  readJson("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json"),
  readJson("docs/ops/PART1_CONDITION_SAFETY_AUDIT.json"),
  readText("apps/part1/src/engine/eventRunner.ts"),
  readText("apps/part1/src/screens/ChapterMapScreen.tsx"),
  readText("package.json"),
  readText("scripts/verify-part1-completion-path.mjs"),
  readText("scripts/write-part1-release-candidate-manifest.mjs"),
  readText("scripts/verify-part1-release-candidate-freshness.mjs"),
  readText("scripts/audit-part1-evidence-order.mjs"),
  readText("scripts/qa-part1-cdp-mobile-audio.mjs"),
  readText("scripts/audit-part1-korean-ops-text.mjs"),
  readText("scripts/audit-part1-objective-korean-readback.mjs"),
  readText("scripts/write-part1-98-goal-execution-board.mjs"),
]);

let repeatedLabels = Number(flow.summary?.globalRepeatedLabelsOverLimit ?? 999);
let repeatedPreviews = Number(flow.summary?.globalRepeatedPreviewsOverLimit ?? 999);
let repeatedNarrative = Number(flow.summary?.globalRepeatedNarrativeLinesOverLimit ?? 999);
const requiredConnections = (extraction.chapters ?? []).reduce(
  (sum, chapter) => sum + Number(chapter.requiresConnections ?? 0),
  0,
);
const allDirectorLenses98 =
  (directorStatus.scores ?? []).length >= 6 &&
  directorStatus.scores.every(
    (item) => item.is_98_plus === true && Number(item.flash_score ?? 0) >= 98 && Number(item.pro_score ?? 0) >= 98,
  );
const cdpAudioPass = Boolean(
  mobileCdp.pass === true &&
    mobileCdp.viewportWidth === 390 &&
    mobileCdp.horizontalOverflow === false &&
    Number(mobileCdp.audio?.unlockSuccesses ?? 0) >= 1 &&
    (mobileCdp.audioUnlockProven === true || Number(mobileCdp.audio?.unlockSuccesses ?? 0) >= 1) &&
    (mobileCdp.audioContextProvenRunning === true || mobileCdp.audio?.contextState === "running"),
);
const manualEvidenceBoundaryHeld = Boolean(
  gates.public_test_ready === false &&
    gates.release_go_pass === false &&
    goal.goal_achieved === false &&
    postManual.pass === false &&
    directorStatus.public_go_proven === false &&
    releaseFreshness.release_go_allowed === false,
);
const qaSpinePackageSource = selfTestMissingQaSpine
  ? packageSource.replaceAll("npm run qa:part1:evidence-order-negative", "")
  : packageSource;
const qaSpineCompletionPathSource = selfTestMissingQaSpine
  ? completionPathSource.replaceAll("PATH-024B", "")
  : completionPathSource;
const manualProofSpinePackageSource = selfTestMissingQaSpine
  ? packageSource
      .replaceAll("npm run qa:part1:manual-proof-negative", "")
      .replaceAll('"qa:part1:manual-proof-negative"', "")
      .replaceAll("--self-test-missing-follow-up-command", "")
      .replaceAll("--self-test-wrong-follow-up-order", "")
  : packageSource;
const manualProofSpineCompletionPathSource = selfTestMissingQaSpine
  ? completionPathSource
      .replaceAll("PATH-019D", "")
      .replaceAll("PATH-019E", "")
      .replaceAll("PATH-028E", "")
      .replaceAll("PATH-028F", "")
      .replaceAll("--self-test-missing-follow-up-command", "")
      .replaceAll("--self-test-wrong-follow-up-order", "")
  : completionPathSource;
const objectiveReadbackSpinePackageSource = selfTestMissingQaSpine
  ? packageSource.replaceAll("--self-test-objective-readback-drift", "")
  : packageSource;
const objectiveReadbackManifestWriterSource = selfTestMissingQaSpine
  ? manifestWriterSource
      .replaceAll("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json", "")
      .replaceAll("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.md", "")
  : manifestWriterSource;
const objectiveReadbackFreshnessSource = selfTestMissingQaSpine
  ? releaseCandidateFreshnessSource
      .replaceAll("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json", "")
      .replaceAll("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.md", "")
      .replaceAll("--self-test-objective-readback-drift", "")
  : releaseCandidateFreshnessSource;
const mobileCdpOwnershipPackageSource = selfTestMissingQaSpine
  ? packageSource.replaceAll("npm run qa:part1:mobile-cdp", "").replaceAll("--self-test-mobile-cdp-summary-drift", "")
  : packageSource;
const mobileCdpOwnershipFreshnessSource = selfTestMissingQaSpine
  ? releaseCandidateFreshnessSource
      .replaceAll("output/part1-mobile-cdp/summary.json", "")
      .replaceAll("--self-test-mobile-cdp-summary-drift", "")
      .replaceAll("--self-test-mobile-cdp-semantic-drift", "")
  : releaseCandidateFreshnessSource;
const mobileCdpOwnershipSource = selfTestMissingQaSpine
  ? mobileCdpSource
      .replaceAll("let chromeStarted = false", "")
      .replaceAll("function stopChrome()", "")
      .replaceAll("function cleanupStartedProcesses()", "")
      .replaceAll("chromeStarted,", "")
  : mobileCdpSource;
const goalBoardPackageSource = selfTestMissingQaSpine
  ? packageSource.replaceAll("npm run ops:part1:goal-board", "").replaceAll('"ops:part1:goal-board"', "")
  : packageSource;
const goalBoardManifestWriterSource = selfTestMissingQaSpine
  ? manifestWriterSource
      .replaceAll("scripts/write-part1-98-goal-execution-board.mjs", "")
      .replaceAll("docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json", "")
      .replaceAll("docs/ops/PART1_98_GOAL_EXECUTION_BOARD.md", "")
  : manifestWriterSource;
const goalBoardFreshnessSource = selfTestMissingQaSpine
  ? releaseCandidateFreshnessSource
      .replaceAll("scripts/write-part1-98-goal-execution-board.mjs", "")
      .replaceAll("docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json", "")
      .replaceAll("docs/ops/PART1_98_GOAL_EXECUTION_BOARD.md", "")
  : releaseCandidateFreshnessSource;
const goalBoardKoreanOpsSource = selfTestMissingQaSpine
  ? koreanOpsSource
      .replaceAll("scripts/write-part1-98-goal-execution-board.mjs", "")
      .replaceAll("docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json", "")
      .replaceAll("docs/ops/PART1_98_GOAL_EXECUTION_BOARD.md", "")
      .replaceAll("Part 1 98+ 목표 실행판", "")
      .replaceAll("자동 98+ 완료", "")
      .replaceAll("공개 GO 완료", "")
  : koreanOpsSource;
const goalBoardObjectiveReadbackSource = selfTestMissingQaSpine
  ? objectiveReadbackSource
      .replaceAll("scripts/write-part1-98-goal-execution-board.mjs", "")
      .replaceAll("docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json", "")
      .replaceAll("자동 98+", "")
      .replaceAll("공개 GO", "")
      .replaceAll("외부 증거", "")
      .replaceAll("completion-path", "")
  : objectiveReadbackSource;
const qaSpineBoundaryHeld = Boolean(
  qaSpinePackageSource.includes('"qa:part1:evidence-order-negative"') &&
    qaSpinePackageSource.includes("--self-test-post-manifest-closure-in-manifest") &&
    qaSpinePackageSource.includes("npm run qa:part1:evidence-order-negative") &&
    qaSpineCompletionPathSource.includes("PATH-024B") &&
    qaSpineCompletionPathSource.includes("--self-test-post-manifest-closure-in-manifest"),
);
const manualProofSpineBoundaryHeld = Boolean(
  manualProofSpinePackageSource.includes('"qa:part1:manual-proof-negative"') &&
    manualProofSpinePackageSource.includes("npm run qa:part1:manual-proof-negative") &&
    manualProofSpinePackageSource.includes("--self-test-missing-follow-up-command") &&
    manualProofSpinePackageSource.includes("--self-test-wrong-follow-up-order") &&
    manualProofSpineCompletionPathSource.includes("PATH-019D") &&
    manualProofSpineCompletionPathSource.includes("PATH-019E") &&
    manualProofSpineCompletionPathSource.includes("PATH-028E") &&
    manualProofSpineCompletionPathSource.includes("PATH-028F") &&
    manualProofSpineCompletionPathSource.includes("--self-test-missing-follow-up-command") &&
    manualProofSpineCompletionPathSource.includes("--self-test-wrong-follow-up-order"),
);
const objectiveReadbackReleaseCandidateBoundaryHeld = Boolean(
  objectiveReadbackSpinePackageSource.includes("--self-test-objective-readback-drift") &&
    !objectiveReadbackManifestWriterSource.includes('"docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json"') &&
    !objectiveReadbackManifestWriterSource.includes('"docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.md"') &&
    objectiveReadbackFreshnessSource.includes("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json") &&
    objectiveReadbackFreshnessSource.includes("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.md") &&
    objectiveReadbackFreshnessSource.includes("postManifestGuardianFiles") &&
    objectiveReadbackFreshnessSource.includes("objectiveReadbackGuardianFresh") &&
    objectiveReadbackFreshnessSource.includes("--self-test-objective-readback-drift") &&
    objectiveReadbackFreshnessSource.includes("selfTestObjectiveReadbackDrift") &&
    evidenceOrderSource.includes("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json") &&
    evidenceOrderSource.includes("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.md"),
);
const mobileCdpOwnershipBoundaryHeld = Boolean(
  mobileCdp.pass === true &&
    mobileCdp.schema === "donggrol.part1.mobile_cdp_audio_summary.v1" &&
    typeof mobileCdp.appServerStarted === "boolean" &&
    typeof mobileCdp.chromeStarted === "boolean" &&
    mobileCdpOwnershipSource.includes("let appServerStarted = false") &&
    mobileCdpOwnershipSource.includes("let chromeStarted = false") &&
    mobileCdpOwnershipSource.includes("function ensurePart1Server()") &&
    mobileCdpOwnershipSource.includes("function stopPart1Server()") &&
    mobileCdpOwnershipSource.includes("function stopChrome()") &&
    mobileCdpOwnershipSource.includes("function cleanupStartedProcesses()") &&
    mobileCdpOwnershipSource.includes("taskkill") &&
    mobileCdpOwnershipSource.includes("appServerStarted,") &&
    mobileCdpOwnershipSource.includes("chromeStarted,") &&
    mobileCdpOwnershipFreshnessSource.includes("output/part1-mobile-cdp/summary.json") &&
    mobileCdpOwnershipFreshnessSource.includes("--self-test-mobile-cdp-summary-drift") &&
    mobileCdpOwnershipFreshnessSource.includes("--self-test-mobile-cdp-semantic-drift") &&
    mobileCdpOwnershipPackageSource.includes("npm run qa:part1:mobile-cdp") &&
    mobileCdpOwnershipPackageSource.includes("--self-test-mobile-cdp-summary-drift") &&
    mobileCdpOwnershipPackageSource.includes("--self-test-mobile-cdp-semantic-drift")
);
const goalBoardSteps = Array.isArray(goalBoard.steps) ? goalBoard.steps : [];
const goalBoardStepIds = new Set(goalBoardSteps.map((step) => step.id));
const goalBoardBlockedExternalIds = new Set(
  goalBoardSteps.filter((step) => step.status === "blocked_external").map((step) => step.id),
);
const goalBoardCoverageHeld = Boolean(
  goalBoard.schema === "donggrol.part1.98_goal_execution_board.v1" &&
    typeof goalBoard.verdict === "string" &&
    typeof goalBoard.automatic_done === "boolean" &&
    goalBoard.public_go_done === false &&
    Number(goalBoard.pending_blocker_count ?? 0) === 5 &&
    ["STEP-01", "STEP-02", "STEP-03", "STEP-04", "STEP-05", "STEP-06"].every((id) => goalBoardStepIds.has(id)) &&
    goalBoardBlockedExternalIds.has("STEP-05") &&
    goalBoardBlockedExternalIds.has("STEP-06") &&
    goalBoardSource.includes("automatic_98_done_public_go_external_evidence_pending") &&
    goalBoardSource.includes("자동 98+") &&
    goalBoardSource.includes("공개 GO") &&
    goalBoardSource.includes("외부 증거") &&
    goalBoardSource.includes("TTS 20-line") &&
    goalBoardSource.includes("실제 모바일 360-430px") &&
    goalBoardSource.includes("completion-path") &&
    goalBoardPackageSource.includes('"ops:part1:goal-board"') &&
    goalBoardPackageSource.includes("npm run ops:part1:goal-board") &&
    goalBoardManifestWriterSource.includes("scripts/write-part1-98-goal-execution-board.mjs") &&
    !goalBoardManifestWriterSource.includes('"docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json"') &&
    !goalBoardManifestWriterSource.includes('"docs/ops/PART1_98_GOAL_EXECUTION_BOARD.md"') &&
    goalBoardFreshnessSource.includes("scripts/write-part1-98-goal-execution-board.mjs") &&
    !goalBoardFreshnessSource.includes('"docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json"') &&
    !goalBoardFreshnessSource.includes('"docs/ops/PART1_98_GOAL_EXECUTION_BOARD.md"') &&
    koreanOps.pass === true &&
    Number(koreanOps.summary?.files_checked ?? 0) >= 74 &&
    goalBoardKoreanOpsSource.includes("scripts/write-part1-98-goal-execution-board.mjs") &&
    goalBoardKoreanOpsSource.includes("docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json") &&
    goalBoardKoreanOpsSource.includes("docs/ops/PART1_98_GOAL_EXECUTION_BOARD.md") &&
    goalBoardKoreanOpsSource.includes("Part 1 98+ 목표 실행판") &&
    objectiveReadback.pass === true &&
    Number(objectiveReadback.files_checked ?? 0) >= 13 &&
    goalBoardObjectiveReadbackSource.includes("scripts/write-part1-98-goal-execution-board.mjs") &&
    goalBoardObjectiveReadbackSource.includes("docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json") &&
    goalBoardObjectiveReadbackSource.includes("자동 98+") &&
    goalBoardObjectiveReadbackSource.includes("completion-path")
);

if (selfTestMissingBossAftermath) {
  directorPolish.bossLines = 0;
  directorPolish.rewrittenOutcomeEvents = 0;
  directorPolish.rewrittenChoices = 0;
  bossLockTeaching.pass = false;
  bossLockTeaching.totals.mainBossEvents = 0;
  bossLockTeaching.totals.aftermathTargets = 0;
}

if (selfTestCh01First10Repeat) {
  repeatedPreviews = 1;
  ch01First10.pass = false;
  ch01First10.duplicate_previews = [{ preview: "self-test-repeat", count: 2 }];
}

if (selfTestSameNextScopeRegression) {
  extraction.sameNextMulti = 1;
  extraction.sameNextResolved = 0;
  extraction.sameNextUnresolved = 1;
  extraction.sameNextStatOnly = 1;
  agencyOutcomes.pass = false;
  agencyOutcomes.totals.sameNextGroups = 1;
  agencyOutcomes.totals.resolvedSameNextGroups = 0;
  agencyOutcomes.totals.unresolvedSameNextGroups = 1;
}

if (selfTestMissingLockedRouteTeaching) {
  conditionSafety.pass = false;
  conditionSafety.unknown_condition_count = 1;
  mobileCdp.lockedHintCount = 0;
  bossLockTeaching.pass = false;
  bossLockTeaching.totals.conditionalChoices = 0;
  bossLockTeaching.totals.requiredConnections = 0;
}

const checks = [
  row(
    "SCOPE-001",
    "CH01 첫 10분 반복 피로를 자동 반복 감사 기준으로 막는다.",
    passIf(
      flow.pass === true &&
        ch01First10.pass === true &&
        Number(flow.issueCount ?? 999) === 0 &&
        repeatedLabels === 0 &&
        repeatedPreviews === 0 &&
        repeatedNarrative === 0 &&
        Number(ch01First10.focused_events_found ?? 0) >= 10 &&
        Number(ch01First10.choice_count ?? 0) >= 15 &&
        Number(ch01First10.low_signal_choices?.length ?? 999) === 0 &&
        Number(ch01First10.truncated_labels?.length ?? 999) === 0
    ),
    `flowPass=${flow.pass}, ch01First10=${ch01First10.pass}, focused=${ch01First10.focused_events_found}/${ch01First10.focused_event_ids?.length}, choices=${ch01First10.choice_count}, lowSignal=${ch01First10.low_signal_choices?.length}, truncatedLabels=${ch01First10.truncated_labels?.length}, repeatedLabels=${repeatedLabels}, repeatedPreviews=${repeatedPreviews}, repeatedNarrative=${repeatedNarrative}`,
    "output/part1-flow-audit/result.json; docs/ops/PART1_CH01_FIRST10_AUDIT.json",
  ),
  row(
    "SCOPE-002",
    "same-next 체감 분기 문제를 stat-only 합류와 미해결 합류 0으로 추적한다.",
    passIf(
      extraction.pass === true &&
        agencyOutcomes.pass === true &&
        extraction.p0Count === 0 &&
        extraction.p1Count === 0 &&
        extraction.sameNextUnresolved === 0 &&
        extraction.sameNextStatOnly === 0 &&
        Number(agencyOutcomes.totals?.splitChoices ?? 0) >= Number(agencyOutcomes.thresholds?.minSplitChoices ?? 50) &&
        Number(agencyOutcomes.totals?.unresolvedSameNextGroups ?? 999) === 0
    ),
    `pass=${extraction.pass}, agencyOutcomes=${agencyOutcomes.pass}, p0=${extraction.p0Count}, p1=${extraction.p1Count}, sameNextMulti=${extraction.sameNextMulti}, sameNextResolved=${extraction.sameNextResolved}, sameNextUnresolved=${extraction.sameNextUnresolved}, sameNextStatOnly=${extraction.sameNextStatOnly}, splitChoices=${agencyOutcomes.totals?.splitChoices}, splitSourceEvents=${agencyOutcomes.totals?.splitSourceEvents}, sameNextGroups=${agencyOutcomes.totals?.sameNextGroups}, resolvedSameNextGroups=${agencyOutcomes.totals?.resolvedSameNextGroups}, unresolvedSameNextGroups=${agencyOutcomes.totals?.unresolvedSameNextGroups}`,
    "docs/ops/PART1_EXTRACTION_QUALITY_AUDIT.json; docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json",
  ),
  row(
    "SCOPE-003",
    "보스 aftermath와 carry-line은 챕터별 결과감이 생기도록 director polish evidence를 유지한다.",
    passIf(
      Number(directorPolish.bossLines ?? 0) >= 5 &&
        Number(directorPolish.rewrittenOutcomeEvents ?? 0) >= 100 &&
        bossLockTeaching.pass === true &&
        Number(bossLockTeaching.totals?.mainBossEvents ?? 0) >= 5 &&
        Number(bossLockTeaching.totals?.aftermathTargets ?? 0) >= 5
    ),
    `bossLines=${directorPolish.bossLines}, rewrittenOutcomeEvents=${directorPolish.rewrittenOutcomeEvents}, rewrittenChoices=${directorPolish.rewrittenChoices}, bossLock=${bossLockTeaching.pass}, mainBossEvents=${bossLockTeaching.totals?.mainBossEvents}, aftermathTargets=${bossLockTeaching.totals?.aftermathTargets}`,
    "docs/ops/PART1_DIRECTOR_98_POLISH.json; docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json",
  ),
  row(
    "SCOPE-004",
    "잠금 조건 안내는 map UI와 eventRunner 양쪽 조건 평가, 모바일 locked hint 관찰로 확인한다.",
    passIf(
      requiredConnections >= 10 &&
        conditionSafety.pass === true &&
        Number(conditionSafety.unknown_condition_count ?? 999) === 0 &&
        eventRunnerSource.includes("connection?.requires?.length") &&
        eventRunnerSource.includes("describeConditions") &&
        chapterMapSource.includes("checkConditions(connection.requires") &&
        Number(mobileCdp.lockedHintCount ?? 0) >= 1 &&
        bossLockTeaching.pass === true &&
        Number(bossLockTeaching.totals?.conditionalChoices ?? 0) >= 40 &&
        Number(bossLockTeaching.totals?.requiredConnections ?? 0) >= 10,
    ),
    `requiresConnections=${requiredConnections}, conditionSafety=${conditionSafety.pass}, unknownConditions=${conditionSafety.unknown_condition_count}, eventRunnerRequires=${eventRunnerSource.includes("connection?.requires?.length")}, mapRequires=${chapterMapSource.includes("checkConditions(connection.requires")}, lockedHintCount=${mobileCdp.lockedHintCount}, bossLock=${bossLockTeaching.pass}, conditionalChoices=${bossLockTeaching.totals?.conditionalChoices}, directRequires=${bossLockTeaching.totals?.requiredConnections}`,
    "docs/ops/PART1_CONDITION_SAFETY_AUDIT.json; docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json; apps/part1/src/engine/eventRunner.ts; apps/part1/src/screens/ChapterMapScreen.tsx; output/part1-mobile-cdp/summary.json",
  ),
  row(
    "SCOPE-005",
    "release/mobile/audio 증거 경계는 자동 통과와 공개 테스트 GO를 분리한다.",
    passIf(cdpAudioPass && tts20.pass === true && tts20.summary?.human_listening_required === 20 && manualEvidenceBoundaryHeld),
    `cdpAudioPass=${cdpAudioPass}, tts20=${tts20.summary?.pass}/${tts20.summary?.total}, humanListeningRequired=${tts20.summary?.human_listening_required}, publicReady=${gates.public_test_ready}, goalAchieved=${goal.goal_achieved}, postManualPass=${postManual.pass}, releaseGoAllowed=${releaseFreshness.release_go_allowed}`,
    "output/part1-mobile-cdp/summary.json; docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json; docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json; docs/ops/PART1_GOAL_COMPLETION_AUDIT.json",
  ),
  row(
    "SCOPE-006",
    "Gemini/20년차 감독단 내부 렌즈 98+ 근거를 유지하되 공개 테스트 GO는 수동 증거 전까지 닫아 둔다.",
    passIf(directorStatus.internal_all_lenses_98_plus === true && allDirectorLenses98 && directorStatus.public_go_proven === false),
    `internalAllLenses=${directorStatus.internal_all_lenses_98_plus}, lenses98=${allDirectorLenses98}, publicGoProven=${directorStatus.public_go_proven}`,
    "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json",
  ),
  row(
    "SCOPE-007",
    "목표 감사는 한국어 ops 증거와 게임 산출물을 반복 가능하게 검증한다.",
    passIf(
      Array.isArray(goal.checklist) &&
        goal.checklist.length >= 10 &&
        koreanOps.pass === true &&
        releaseFreshness.candidate_fresh === true,
    ),
    `goalAuditPresent=${Array.isArray(goal.checklist)}, goalChecks=${goal.checklist?.length ?? 0}, goalValid=${goal.automation_valid}, koreanOps=${koreanOps.pass}, koreanFiles=${koreanOps.summary?.files_checked}, releaseFresh=${releaseFreshness.candidate_fresh}`,
    "docs/ops/PART1_GOAL_COMPLETION_AUDIT.json; docs/ops/PART1_KOREAN_OPS_TEXT_AUDIT.json; docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
  ),
  row(
    "SCOPE-008",
    "98-chain and completion-path must both include the post-manifest closure negative guard.",
    passIf(qaSpineBoundaryHeld),
    `qaChainScript=${qaSpinePackageSource.includes('"qa:part1:evidence-order-negative"')}, qaChainIncludesNegative=${qaSpinePackageSource.includes("npm run qa:part1:evidence-order-negative")}, completionPath024B=${qaSpineCompletionPathSource.includes("PATH-024B")}, selfTestFlag=${qaSpinePackageSource.includes("--self-test-post-manifest-closure-in-manifest") && qaSpineCompletionPathSource.includes("--self-test-post-manifest-closure-in-manifest")}`,
    "package.json; scripts/verify-part1-completion-path.mjs; scripts/audit-part1-evidence-order.mjs",
  ),
  row(
    "SCOPE-009",
    "98-chain and completion-path must both include the manual-proof follow-up missing-command and wrong-order negative guards.",
    passIf(manualProofSpineBoundaryHeld),
    `manualProofNegativeScript=${manualProofSpinePackageSource.includes('"qa:part1:manual-proof-negative"')}, manualProofWrapperIncludesNegative=${manualProofSpinePackageSource.includes("npm run qa:part1:manual-proof-negative")}, completionPath019D=${manualProofSpineCompletionPathSource.includes("PATH-019D")}, completionPath019E=${manualProofSpineCompletionPathSource.includes("PATH-019E")}, completionPath028E=${manualProofSpineCompletionPathSource.includes("PATH-028E")}, completionPath028F=${manualProofSpineCompletionPathSource.includes("PATH-028F")}, missingFlag=${manualProofSpinePackageSource.includes("--self-test-missing-follow-up-command") && manualProofSpineCompletionPathSource.includes("--self-test-missing-follow-up-command")}, wrongOrderFlag=${manualProofSpinePackageSource.includes("--self-test-wrong-follow-up-order") && manualProofSpineCompletionPathSource.includes("--self-test-wrong-follow-up-order")}`,
    "package.json; scripts/verify-part1-completion-path.mjs; scripts/audit-part1-manual-proof-readiness.mjs",
  ),
  row(
    "SCOPE-010",
    "release candidate freshness must guard objective Korean readback outputs and drift self-test.",
    passIf(objectiveReadbackReleaseCandidateBoundaryHeld),
    `packageSelfTest=${objectiveReadbackSpinePackageSource.includes("--self-test-objective-readback-drift")}, manifestExcludesJson=${!objectiveReadbackManifestWriterSource.includes('"docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json"')}, manifestExcludesMd=${!objectiveReadbackManifestWriterSource.includes('"docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.md"')}, freshnessJson=${objectiveReadbackFreshnessSource.includes("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json")}, freshnessMd=${objectiveReadbackFreshnessSource.includes("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.md")}, freshnessPostManifest=${objectiveReadbackFreshnessSource.includes("postManifestGuardianFiles")}, freshnessGuardian=${objectiveReadbackFreshnessSource.includes("objectiveReadbackGuardianFresh")}, freshnessSelfTest=${objectiveReadbackFreshnessSource.includes("--self-test-objective-readback-drift")}, freshnessSwitch=${objectiveReadbackFreshnessSource.includes("selfTestObjectiveReadbackDrift")}, evidenceOrderClosure=${evidenceOrderSource.includes("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json") && evidenceOrderSource.includes("docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.md")}`,
    "package.json; scripts/write-part1-release-candidate-manifest.mjs; scripts/verify-part1-release-candidate-freshness.mjs; docs/ops/PART1_OBJECTIVE_KOREAN_READBACK_AUDIT.json",
  ),
  row(
    "SCOPE-011",
    "mobile/CDP automated evidence must prove app-server self-start and Chrome ownership boundary fields, while release freshness guards summary drift.",
    passIf(mobileCdpOwnershipBoundaryHeld),
    `summaryPass=${mobileCdp.pass}, schema=${mobileCdp.schema}, appServerStartedType=${typeof mobileCdp.appServerStarted}, chromeStartedType=${typeof mobileCdp.chromeStarted}, ensureServer=${mobileCdpOwnershipSource.includes("function ensurePart1Server()")}, stopServer=${mobileCdpOwnershipSource.includes("function stopPart1Server()")}, stopChrome=${mobileCdpOwnershipSource.includes("function stopChrome()")}, cleanup=${mobileCdpOwnershipSource.includes("function cleanupStartedProcesses()")}, summaryDriftGuard=${mobileCdpOwnershipFreshnessSource.includes("--self-test-mobile-cdp-summary-drift")}, semanticGuard=${mobileCdpOwnershipFreshnessSource.includes("--self-test-mobile-cdp-semantic-drift")}, qaChainMobile=${mobileCdpOwnershipPackageSource.includes("npm run qa:part1:mobile-cdp")}`,
    "scripts/qa-part1-cdp-mobile-audio.mjs; output/part1-mobile-cdp/summary.json; scripts/verify-part1-release-candidate-freshness.mjs; package.json",
  ),
  row(
    "SCOPE-012",
    "98+ goal execution board must be regenerated, Korean-audited, objective-readback audited, and guarded without creating a release-manifest self-reference loop.",
    passIf(goalBoardCoverageHeld),
    `boardVerdict=${goalBoard.verdict}, automaticDone=${goalBoard.automatic_done}, publicGoDone=${goalBoard.public_go_done}, blockers=${goalBoard.pending_blocker_count}, opsScript=${goalBoardPackageSource.includes('"ops:part1:goal-board"')}, qaChain=${goalBoardPackageSource.includes("npm run ops:part1:goal-board")}, manifestScript=${goalBoardManifestWriterSource.includes("scripts/write-part1-98-goal-execution-board.mjs")}, manifestExcludesGenerated=${!goalBoardManifestWriterSource.includes('"docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json"') && !goalBoardManifestWriterSource.includes('"docs/ops/PART1_98_GOAL_EXECUTION_BOARD.md"')}, freshnessScript=${goalBoardFreshnessSource.includes("scripts/write-part1-98-goal-execution-board.mjs")}, koreanOps=${koreanOps.pass}/${koreanOps.summary?.files_checked}, objectiveReadback=${objectiveReadback.pass}/${objectiveReadback.files_checked}`,
    "docs/ops/PART1_98_GOAL_EXECUTION_BOARD.json; scripts/write-part1-98-goal-execution-board.mjs; scripts/audit-part1-korean-ops-text.mjs; scripts/audit-part1-objective-korean-readback.mjs; scripts/write-part1-release-candidate-manifest.mjs; scripts/verify-part1-release-candidate-freshness.mjs; package.json",
  ),
];

const fail = checks.filter((item) => item.status === "fail");

if (
  selfTestCh01First10Repeat ||
  selfTestSameNextScopeRegression ||
  selfTestMissingBossAftermath ||
  selfTestMissingLockedRouteTeaching ||
  selfTestMissingQaSpine
) {
  const expectedRejected =
    (selfTestCh01First10Repeat && fail.some((item) => item.id === "SCOPE-001")) ||
    (selfTestSameNextScopeRegression && fail.some((item) => item.id === "SCOPE-002")) ||
    (selfTestMissingBossAftermath && fail.some((item) => item.id === "SCOPE-003")) ||
    (selfTestMissingLockedRouteTeaching && fail.some((item) => item.id === "SCOPE-004")) ||
    (selfTestMissingQaSpine &&
      fail.some((item) => item.id === "SCOPE-008") &&
      fail.some((item) => item.id === "SCOPE-009") &&
      fail.some((item) => item.id === "SCOPE-010") &&
      fail.some((item) => item.id === "SCOPE-011") &&
      fail.some((item) => item.id === "SCOPE-012"));
  console.log(
    JSON.stringify(
      {
        expected_rejected: expectedRejected,
        self_test_ch01_first10_repeat: selfTestCh01First10Repeat,
        self_test_same_next_scope_regression: selfTestSameNextScopeRegression,
        self_test_missing_boss_aftermath: selfTestMissingBossAftermath,
        self_test_missing_locked_route_teaching: selfTestMissingLockedRouteTeaching,
        self_test_missing_qa_spine: selfTestMissingQaSpine,
        pass: expectedRejected,
        failed_scope_ids: fail.map((item) => item.id),
        public_go_allowed: false,
        manual_evidence_required: true,
        json: null,
        markdown: null,
      },
      null,
      2,
    ),
  );
  process.exitCode = expectedRejected ? 0 : 1;
  process.exit();
}

const report = {
  schema: "donggrol.part1.goal_scope_coverage_audit.v1",
  generated_at: new Date().toISOString(),
  objective:
    "DonggrolGameBook Part 1 CH01~CH05의 Gemini/20년차 감독단 평가 98+ 목표와 CH01 반복, same-next, 보스 aftermath, 잠금 조건 안내, release/mobile/audio 증거 경계 고도화 범위를 감사한다.",
  pass: fail.length === 0,
  public_go_allowed: false,
  manual_evidence_required: true,
  checks,
};

function markdown() {
  return [
    "# Part 1 목표 범위 커버리지 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    `- 수동 증거 필요: ${report.manual_evidence_required}`,
    "",
    "## 목표",
    "",
    report.objective,
    "",
    "## 커버리지",
    "",
    "| ID | 요구사항 | 상태 | 증거 | 산출물 |",
    "|---|---|---|---|---|",
    ...checks.map(
      (item) =>
        `| ${item.id} | ${normalize(item.requirement)} | ${statusKo(item.status)} | ${normalize(item.evidence)} | ${normalize(item.artifact)} |`,
    ),
    "",
    "## 판정",
    "",
    report.pass
      ? "- 목표 범위의 자동 증거는 모두 닫혔다. 실제 공개 테스트 GO에는 수동 TTS, 실제 모바일/audio 증거, 수동 증거 후 98+ 상태가 필요하다."
      : "- 목표 범위 자동 증거에 실패 항목이 있다. 실패 항목을 먼저 보강해야 한다.",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: checks.length,
      fail: fail.length,
      public_go_allowed: report.public_go_allowed,
      manual_evidence_required: report.manual_evidence_required,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
