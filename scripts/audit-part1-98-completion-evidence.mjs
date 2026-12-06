import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_98_COMPLETION_EVIDENCE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_98_COMPLETION_EVIDENCE_AUDIT.md");
const maxPreflightAgeMs = 6 * 60 * 60 * 1000;

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

async function exists(relativePath) {
  try {
    await access(path.join(root, relativePath));
    return true;
  } catch {
    return false;
  }
}

function status(pass, pendingExternal = false) {
  if (pass) return "proven";
  if (pendingExternal) return "pending_external";
  return "missing_or_failed";
}

function statusKo(value) {
  if (value === "proven") return "증명됨 (proven)";
  if (value === "pending_external") return "외부 증거 대기 (pending_external)";
  if (value === "missing_or_failed") return "누락/실패 (missing_or_failed)";
  return String(value ?? "");
}

function pickCheck(goalScope, id) {
  return goalScope?.checks?.find((item) => item.id === id) ?? null;
}

const [
  directorStatus,
  currentCouncil,
  flowAudit,
  extractionAudit,
  directorPolish,
  bossLockTeaching,
  goalScope,
  publicGates,
  manualStatus,
  packetAudit,
  postManualStatus,
  sourceRuntime,
  conditionSafety,
  koreanOps,
  koreanSurface,
  releaseReviewSurface,
  releaseFreshness,
  cdpSummary,
  tts20,
  geminiDirector,
  geminiUsage,
  evaluationCurrentness,
  manualProof,
] = await Promise.all([
  readJson("docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json"),
  readJson("docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json"),
  readJson("output/part1-flow-audit/result.json"),
  readJson("docs/ops/PART1_EXTRACTION_QUALITY_AUDIT.json"),
  readJson("docs/ops/PART1_DIRECTOR_98_POLISH.json"),
  readJson("docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json"),
  readJson("docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.json"),
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"),
  readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json"),
  readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json"),
  readJson("docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json"),
  readJson("docs/ops/PART1_SOURCE_RUNTIME_SYNC_AUDIT.json"),
  readJson("docs/ops/PART1_CONDITION_SAFETY_AUDIT.json"),
  readJson("docs/ops/PART1_KOREAN_OPS_TEXT_AUDIT.json"),
  readJson("docs/ops/PART1_KOREAN_SURFACE_AUDIT.json"),
  readJson("docs/ops/PART1_RELEASE_REVIEW_SURFACE_AUDIT.json"),
  readJson("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json"),
  readJson("output/part1-mobile-cdp/summary.json"),
  readJson("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json"),
  readJson("docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json"),
  readJson("docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json"),
  readJson("docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.json"),
  readJson("docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json"),
]);

const chapterFiles = await Promise.all(
  ["ch01", "ch02", "ch03", "ch04", "ch05"].map((chapter) =>
    exists(`private/content/data/chapters/${chapter}.json`),
  ),
);
const runtimePackExists = await exists("public/runtime-content/game-content-pack.json");

const lensScores = directorStatus?.scores ?? [];
const lensesAll98 = Boolean(
  directorStatus?.internal_all_lenses_98_plus === true &&
    lensScores.length >= 6 &&
    lensScores.every((item) => item.is_98_plus === true && item.flash_score >= 98 && item.pro_score >= 98),
);

const ch01RepeatPass = Boolean(
  flowAudit?.pass === true &&
    Number(flowAudit?.issue_count ?? 0) === 0 &&
    Number(flowAudit?.summary?.globalRepeatedLabelsOverLimit ?? flowAudit?.repeated_labels_over_limit ?? 0) === 0 &&
    Number(flowAudit?.summary?.globalRepeatedPreviewsOverLimit ?? flowAudit?.repeated_previews_over_limit ?? 0) === 0 &&
    Number(flowAudit?.summary?.globalRepeatedNarrativeLinesOverLimit ?? flowAudit?.repeated_narrative_lines_over_limit ?? 0) === 0,
);

const sameNextPass = Boolean(
  extractionAudit?.pass === true &&
    Number(extractionAudit?.summary?.same_next_unresolved ?? extractionAudit?.sameNextUnresolved ?? 0) === 0 &&
    Number(extractionAudit?.summary?.same_next_stat_only ?? extractionAudit?.sameNextStatOnly ?? 0) === 0,
);

const bossAftermathPass = Boolean(
  Number(directorPolish?.bossLines ?? directorPolish?.summary?.bossLines ?? 0) >= 5 &&
    Number(directorPolish?.rewrittenOutcomeEvents ?? directorPolish?.summary?.rewrittenOutcomeEvents ?? 0) >= 1 &&
    bossLockTeaching?.pass === true &&
    Number(bossLockTeaching?.totals?.mainBossEvents ?? 0) >= 5 &&
    Number(bossLockTeaching?.totals?.aftermathTargets ?? 0) >= 5 &&
    Number(bossLockTeaching?.totals?.brokenTexts ?? 999) === 0,
);

const lockedRoutePass = Boolean(
  pickCheck(goalScope, "SCOPE-004")?.status === "pass" &&
    conditionSafety?.pass === true &&
    Number(conditionSafety?.unknown_condition_count ?? 999) === 0 &&
    bossLockTeaching?.pass === true &&
    Number(bossLockTeaching?.totals?.conditionalChoices ?? 0) >= 40 &&
    Number(bossLockTeaching?.totals?.requiredConnections ?? 0) >= 10 &&
    Number(bossLockTeaching?.totals?.lockedHintCount ?? 0) >= 1,
);
const releaseBoundaryPass = Boolean(
  publicGates?.public_test_ready === false &&
    directorStatus?.public_go_proven === false &&
    releaseFreshness?.release_go_allowed === false,
);
const now = Date.now();
const cdpGeneratedAt = Date.parse(cdpSummary?.generated_at ?? cdpSummary?.generatedAt ?? "");
const tts20GeneratedAt = Date.parse(tts20?.generated_at ?? "");
const releaseFreshnessGeneratedAt = Date.parse(releaseFreshness?.generated_at ?? "");
const koreanOpsGeneratedAt = Date.parse(koreanOps?.generated_at ?? "");
const koreanSurfaceGeneratedAt = Date.parse(koreanSurface?.generated_at ?? "");
const releaseReviewSurfaceGeneratedAt = Date.parse(releaseReviewSurface?.generated_at ?? "");
const manualProofGeneratedAt = Date.parse(manualProof?.generated_at ?? "");
const publicGatesGeneratedAt = Date.parse(publicGates?.generated_at ?? "");
const cdpFresh = Boolean(Number.isFinite(cdpGeneratedAt) && now - cdpGeneratedAt <= maxPreflightAgeMs);
const tts20Fresh = Boolean(Number.isFinite(tts20GeneratedAt) && now - tts20GeneratedAt <= maxPreflightAgeMs);
const automaticMobileAudioPass = Boolean(
  cdpSummary?.pass === true &&
    cdpFresh &&
    (cdpSummary?.viewport?.width ?? cdpSummary?.viewportWidth) === 390 &&
    (cdpSummary?.audioContextProvenRunning === true || cdpSummary?.audio?.contextState === "running") &&
    (cdpSummary?.audioUnlockProven === true || Number(cdpSummary?.audio?.unlockSuccesses ?? 0) >= 1) &&
    Number(cdpSummary?.audio?.unlockSuccesses ?? 0) >= 1 &&
    tts20?.pass === true &&
    tts20Fresh &&
    Number(tts20?.summary?.ready ?? tts20?.ready ?? tts20?.summary?.pass ?? 0) === 20,
);
const opsFreshnessPass = Boolean(
  koreanOps?.pass === true &&
    koreanSurface?.pass === true &&
    releaseReviewSurface?.pass === true &&
    Number(koreanSurface?.files_checked ?? 0) >= 200 &&
    Number(koreanSurface?.files_with_findings ?? 999) === 0 &&
    releaseFreshness?.candidate_fresh === true &&
    releaseFreshness?.evidence_files_fresh === true &&
    releaseFreshness?.manifest_coverage_fresh === true &&
    Number(releaseFreshness?.missing_guardian_files?.length ?? releaseFreshness?.missing_guardian_files ?? 999) === 0 &&
    Number.isFinite(releaseFreshnessGeneratedAt) &&
    releaseFreshnessGeneratedAt >= koreanOpsGeneratedAt &&
    releaseFreshnessGeneratedAt >= koreanSurfaceGeneratedAt &&
    releaseFreshnessGeneratedAt >= releaseReviewSurfaceGeneratedAt &&
    releaseFreshnessGeneratedAt >= manualProofGeneratedAt &&
    releaseFreshnessGeneratedAt >= publicGatesGeneratedAt &&
    (releaseFreshness?.core_file_drift?.length ?? Number(releaseFreshness?.core_file_drift ?? 0)) === 0 &&
    (releaseFreshness?.evidence_file_drift?.length ?? Number(releaseFreshness?.evidence_file_drift ?? 0)) === 0,
);
const releaseReviewSurfaceChecks = Array.isArray(releaseReviewSurface?.checks) ? releaseReviewSurface.checks : [];
const releaseReviewSurfaceFailed = releaseReviewSurfaceChecks.filter((item) => item.status !== "pass").length;
const geminiDirectorGeneratedAt = Date.parse(geminiDirector?.generated_at ?? "");
const directorStatusGeneratedAt = Date.parse(directorStatus?.generated_at ?? "");
const currentCouncilGeneratedAt = Date.parse(currentCouncil?.generated_at ?? "");
const currentCouncilScores = currentCouncil?.directors ?? [];
const currentCouncilPass = Boolean(
  currentCouncil?.current_authority === true &&
    currentCouncil?.internal_all_lenses_98_plus === true &&
    currentCouncil?.public_go_proven === false &&
    Number(currentCouncil?.council_average ?? 0) >= 98 &&
    Number(currentCouncil?.min_council_score ?? 0) >= 98 &&
    currentCouncilScores.length >= 6 &&
    currentCouncilScores.every((item) => item.is_98_plus === true && Number(item.council_score ?? 0) >= 98) &&
    Number.isFinite(currentCouncilGeneratedAt) &&
    Number.isFinite(directorStatusGeneratedAt) &&
    currentCouncilGeneratedAt >= directorStatusGeneratedAt,
);
const geminiDirectorFresh = Boolean(
  Number.isFinite(geminiDirectorGeneratedAt) &&
    Number.isFinite(directorStatusGeneratedAt) &&
    geminiDirectorGeneratedAt >= directorStatusGeneratedAt,
);
const geminiDirectorPass = Boolean(
  geminiDirector?.pass === true &&
    Number(geminiDirector?.summary?.pro_runs ?? 0) >= 4 &&
    Number(geminiDirector?.summary?.flash_runs ?? 0) >= 4 &&
    geminiDirector?.summary?.director_internal_all_lenses_98_plus === true &&
    geminiDirector?.summary?.director_public_go_proven === false &&
    geminiDirectorFresh,
);
const geminiUsageGeneratedAt = Date.parse(geminiUsage?.generated_at ?? "");
const geminiUsageFresh = Boolean(
  Number.isFinite(geminiUsageGeneratedAt) &&
    Number.isFinite(geminiDirectorGeneratedAt) &&
    geminiUsageGeneratedAt >= geminiDirectorGeneratedAt,
);
const geminiUsagePass = Boolean(
  geminiUsage?.pass === true &&
    Number(geminiUsage?.summary?.pro_runs ?? 0) >= 4 &&
    Number(geminiUsage?.summary?.flash_runs ?? 0) >= 4 &&
    Number(geminiUsage?.summary?.passed_required_runs ?? 0) >= Number(geminiUsage?.summary?.required_director_runs ?? 999) &&
    geminiUsage?.summary?.director_internal_all_lenses_98_plus === true &&
    geminiUsage?.summary?.director_public_go_proven === false &&
    geminiUsage?.public_go_allowed === false &&
    geminiUsageFresh,
);
const evaluationCurrentnessGeneratedAt = Date.parse(evaluationCurrentness?.generated_at ?? "");
const evaluationCurrentnessFresh = Boolean(
  Number.isFinite(evaluationCurrentnessGeneratedAt) &&
    Number.isFinite(geminiUsageGeneratedAt) &&
    evaluationCurrentnessGeneratedAt >= geminiUsageGeneratedAt,
);
const evaluationCurrentnessPass = Boolean(
  evaluationCurrentness?.pass === true &&
    evaluationCurrentness?.public_go_allowed === false &&
    evaluationCurrentness?.manual_evidence_required === true &&
    evaluationCurrentness?.checks?.every((item) => item.status === "pass") &&
    evaluationCurrentnessFresh,
);
const manualEvidencePass = Boolean(
  manualStatus?.public_test_ready === true &&
    manualStatus?.decision === "go" &&
    postManualStatus?.pass === true &&
    postManualStatus?.manual_pass === true &&
    postManualStatus?.gate_ready === true &&
    Number(postManualStatus?.errors?.length ?? postManualStatus?.errors ?? 999) === 0 &&
    publicGates?.public_test_ready === true &&
    publicGates?.release_go_pass === true &&
    releaseFreshness?.release_go_allowed === true,
);
const manualStatusUpdatedAt = Date.parse(manualStatus?.updated_at ?? "");
const packetAuditGeneratedAt = Date.parse(packetAudit?.generated_at ?? "");
const postManualStatusGeneratedAt = Date.parse(postManualStatus?.generated_at ?? "");
const manualProofFresh = Boolean(
  Number.isFinite(manualProofGeneratedAt) &&
    Number.isFinite(manualStatusUpdatedAt) &&
    Number.isFinite(packetAuditGeneratedAt) &&
    Number.isFinite(publicGatesGeneratedAt) &&
    Number.isFinite(postManualStatusGeneratedAt) &&
    manualProofGeneratedAt >= manualStatusUpdatedAt &&
    manualProofGeneratedAt >= packetAuditGeneratedAt &&
    manualProofGeneratedAt >= publicGatesGeneratedAt &&
    manualProofGeneratedAt >= postManualStatusGeneratedAt,
);
const manualProofReady = Boolean(
  manualProof?.pass === true &&
    manualProof?.ready_for_filled_evidence === true &&
    manualProof?.public_go_proven === false &&
    manualProofFresh,
);

const requirements = [
  {
    id: "REQ-98-001",
    requirement: "Part 1 범위가 CH01~CH05 원본과 runtime pack으로 고정되어 있다.",
    status: status(chapterFiles.every(Boolean) && runtimePackExists && sourceRuntime?.pass === true),
    evidence: `chapters=${chapterFiles.filter(Boolean).length}/5, runtimePack=${runtimePackExists}, sourceRuntime=${sourceRuntime?.pass}, checked=${sourceRuntime?.checked_chapters}, failed=${sourceRuntime?.failed_chapters}`,
    artifact: "private/content/data/chapters/ch01~ch05.json; public/runtime-content/game-content-pack.json; docs/ops/PART1_SOURCE_RUNTIME_SYNC_AUDIT.json",
  },
  {
    id: "REQ-98-002",
    requirement: "Gemini/20년차 감독단 내부 자동 평가 렌즈가 모두 98점 이상이다.",
    status: status(lensesAll98 && currentCouncilPass && geminiDirectorPass && geminiUsagePass && evaluationCurrentnessPass),
    evidence: `internalAllLenses=${directorStatus?.internal_all_lenses_98_plus}, lenses=${lensScores.length}, minFlash=${Math.min(...lensScores.map((item) => item.flash_score ?? 0))}, minPro=${Math.min(...lensScores.map((item) => item.pro_score ?? 0))}, currentCouncil=${currentCouncilPass}, currentCouncilAverage=${currentCouncil?.council_average}, currentCouncilMin=${currentCouncil?.min_council_score}, currentCouncilFresh=${currentCouncilGeneratedAt >= directorStatusGeneratedAt}, geminiDirector=${geminiDirector?.pass}, proRuns=${geminiDirector?.summary?.pro_runs}, flashRuns=${geminiDirector?.summary?.flash_runs}, geminiDirectorFresh=${geminiDirectorFresh}, geminiUsage=${geminiUsage?.pass}, geminiUsageFresh=${geminiUsageFresh}, evaluationCurrentness=${evaluationCurrentness?.pass}, evaluationCurrentnessFresh=${evaluationCurrentnessFresh}`,
    artifact: "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json; docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json; docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json; docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json; docs/ops/PART1_EVALUATION_CURRENTNESS_AUDIT.json",
  },
  {
    id: "REQ-98-003",
    requirement: "CH01 첫 10분 반복 피로가 자동 flow 기준으로 0이다.",
    status: status(ch01RepeatPass),
    evidence: `flowPass=${flowAudit?.pass}, repeatedLabels=${flowAudit?.summary?.globalRepeatedLabelsOverLimit ?? flowAudit?.repeated_labels_over_limit}, repeatedPreviews=${flowAudit?.summary?.globalRepeatedPreviewsOverLimit ?? flowAudit?.repeated_previews_over_limit}, repeatedNarrative=${flowAudit?.summary?.globalRepeatedNarrativeLinesOverLimit ?? flowAudit?.repeated_narrative_lines_over_limit}`,
    artifact: "output/part1-flow-audit/result.json",
  },
  {
    id: "REQ-98-004",
    requirement: "same-next 체감 분기의 미해결 합류와 stat-only 합류가 0이다.",
    status: status(sameNextPass),
    evidence: `extractionPass=${extractionAudit?.pass}, sameNextMulti=${extractionAudit?.summary?.same_next_multi ?? extractionAudit?.sameNextMulti}, sameNextResolved=${extractionAudit?.summary?.same_next_resolved ?? extractionAudit?.sameNextResolved}, sameNextUnresolved=${extractionAudit?.summary?.same_next_unresolved ?? extractionAudit?.sameNextUnresolved}, sameNextStatOnly=${extractionAudit?.summary?.same_next_stat_only ?? extractionAudit?.sameNextStatOnly}`,
    artifact: "docs/ops/PART1_EXTRACTION_QUALITY_AUDIT.json",
  },
  {
    id: "REQ-98-005",
    requirement: "보스 aftermath/carry-line 개선 근거가 있다.",
    status: status(bossAftermathPass),
    evidence: `bossLines=${directorPolish?.bossLines ?? directorPolish?.summary?.bossLines}, rewrittenOutcomeEvents=${directorPolish?.rewrittenOutcomeEvents ?? directorPolish?.summary?.rewrittenOutcomeEvents}, bossLock=${bossLockTeaching?.pass}, mainBossEvents=${bossLockTeaching?.totals?.mainBossEvents}, aftermathTargets=${bossLockTeaching?.totals?.aftermathTargets}, brokenTexts=${bossLockTeaching?.totals?.brokenTexts}`,
    artifact: "docs/ops/PART1_DIRECTOR_98_POLISH.json; docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json",
  },
  {
    id: "REQ-98-006",
    requirement: "잠금 조건 안내가 map UI와 eventRunner 양쪽 요구조건 평가 및 모바일 locked hint 증거로 확인된다.",
    status: status(lockedRoutePass),
    evidence: `${pickCheck(goalScope, "SCOPE-004")?.evidence ?? "missing SCOPE-004"}, conditionSafety=${conditionSafety?.pass}, unknownConditions=${conditionSafety?.unknown_condition_count}, bossLock=${bossLockTeaching?.pass}, conditionalChoices=${bossLockTeaching?.totals?.conditionalChoices}, requiredConnections=${bossLockTeaching?.totals?.requiredConnections}, lockedHintCount=${bossLockTeaching?.totals?.lockedHintCount}`,
    artifact: `${pickCheck(goalScope, "SCOPE-004")?.artifact ?? "docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.json"}; docs/ops/PART1_CONDITION_SAFETY_AUDIT.json; docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json`,
  },
  {
    id: "REQ-98-007",
    requirement: "모바일/audio 자동 증거는 통과하되 실제 기기 증거와는 분리되어 있다.",
    status: status(automaticMobileAudioPass),
    evidence: `cdpPass=${cdpSummary?.pass}, cdpFresh=${cdpFresh}, viewport=${cdpSummary?.viewport?.width ?? cdpSummary?.viewportWidth}, audio=${cdpSummary?.audio?.contextState}, contextProvenRunning=${cdpSummary?.audioContextProvenRunning}, unlockSuccesses=${cdpSummary?.audio?.unlockSuccesses}, tts20=${tts20?.summary?.ready ?? tts20?.ready ?? tts20?.summary?.pass}/20, tts20Fresh=${tts20Fresh}`,
    artifact: "output/part1-mobile-cdp/summary.json; docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json",
  },
  {
    id: "REQ-98-008",
    requirement: "release/mobile/audio 증거 경계가 공개 테스트 GO를 섣불리 열지 않는다.",
    status: status(releaseBoundaryPass),
    evidence: `publicReady=${publicGates?.public_test_ready}, publicGoProven=${directorStatus?.public_go_proven}, releaseGoAllowed=${releaseFreshness?.release_go_allowed}`,
    artifact: "docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json; docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
  },
  {
    id: "REQ-98-009",
    requirement: "한국어 운영 문구와 release candidate freshness가 최신 상태다.",
    status: status(opsFreshnessPass),
    evidence: `koreanOps=${koreanOps?.pass}, koreanSurface=${koreanSurface?.pass}, releaseReviewSurface=${releaseReviewSurface?.pass}, surfaceFiles=${koreanSurface?.files_checked}, surfaceFindings=${koreanSurface?.files_with_findings}, releaseReviewChecks=${releaseReviewSurfaceChecks.length}, releaseReviewFailed=${releaseReviewSurfaceFailed}, candidateFresh=${releaseFreshness?.candidate_fresh}, evidenceFresh=${releaseFreshness?.evidence_files_fresh}, manifestCoverage=${releaseFreshness?.manifest_coverage_fresh}, missingGuardians=${releaseFreshness?.missing_guardian_files?.length ?? releaseFreshness?.missing_guardian_files}, releaseFreshnessAfterManualProof=${releaseFreshnessGeneratedAt >= manualProofGeneratedAt}, releaseFreshnessAfterPublicGates=${releaseFreshnessGeneratedAt >= publicGatesGeneratedAt}, coreDrift=${releaseFreshness?.core_file_drift?.length ?? releaseFreshness?.core_file_drift}, evidenceDrift=${releaseFreshness?.evidence_file_drift?.length ?? releaseFreshness?.evidence_file_drift}`,
    artifact: "docs/ops/PART1_KOREAN_OPS_TEXT_AUDIT.json; docs/ops/PART1_KOREAN_SURFACE_AUDIT.json; docs/ops/PART1_RELEASE_REVIEW_SURFACE_AUDIT.json; docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
  },
  {
    id: "REQ-98-010",
    requirement: "수동 증거 입력 경로가 최신 상태로 준비되어 있고 아직 false GO를 열지 않는다.",
    status: status(manualProofReady),
    evidence: `manualProof=${manualProof?.pass}, readyForFilledEvidence=${manualProof?.ready_for_filled_evidence}, publicGoProven=${manualProof?.public_go_proven}, manualProofFresh=${manualProofFresh}`,
    artifact: "docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json",
  },
  {
    id: "REQ-98-011",
    requirement: "실제 사람 TTS 청취, 실제 기기 모바일/audio, 수동 증거 후 98+ 재판정이 완료되어 공개 테스트 GO를 증명한다.",
    status: status(manualEvidencePass, true),
    evidence: `manualReady=${manualStatus?.public_test_ready}, decision=${manualStatus?.decision}, postManual98=${postManualStatus?.pass}, postManualManualPass=${postManualStatus?.manual_pass}, postManualGateReady=${postManualStatus?.gate_ready}, postManualErrors=${postManualStatus?.errors?.length ?? postManualStatus?.errors}, publicReady=${publicGates?.public_test_ready}, releaseGoPass=${publicGates?.release_go_pass}, releaseGoAllowed=${releaseFreshness?.release_go_allowed}`,
    artifact: "docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json; docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json; docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json",
  },
];

const readableRequirements = new Map([
  ["REQ-98-001", "Part 1 범위가 CH01~CH05 원본과 runtime pack으로 고정되어 있다."],
  ["REQ-98-002", "Gemini/20년차 감독단 내부 자동 평가 렌즈가 모두 98점 이상이다."],
  ["REQ-98-003", "CH01 첫 10분 반복 피로가 자동 flow 기준으로 0이다."],
  ["REQ-98-004", "same-next 체감 분기 문제가 0이다."],
  ["REQ-98-005", "보스 aftermath/carry-line 개선 근거가 있다."],
  ["REQ-98-006", "잠금 조건 안내가 map UI와 eventRunner 양쪽 요구조건 평가 및 모바일 locked hint 증거로 확인된다."],
  ["REQ-98-007", "모바일/audio 자동 증거는 통과하되 실제 기기 증거와 분리되어 있다."],
  ["REQ-98-008", "release/mobile/audio 증거 경계가 공개 테스트 GO를 부풀리지 않는다."],
  ["REQ-98-009", "한국어 운영 문구, release review 증거 입력 표면, release candidate freshness가 최신 상태다."],
  ["REQ-98-010", "수동 증거 입력 경로가 최신 상태로 준비되어 있고 아직 false GO를 내지 않는다."],
  ["REQ-98-011", "실제 사람 TTS 청취, 실제 기기 모바일/audio, 수동 증거 후 98+ 재판정이 완료되어 공개 테스트 GO를 증명한다."],
]);
for (const item of requirements) item.requirement = readableRequirements.get(item.id) ?? item.requirement;

const automaticRequirementIds = new Set(requirements.filter((item) => item.id !== "REQ-98-011").map((item) => item.id));
const automaticPass = requirements
  .filter((item) => automaticRequirementIds.has(item.id))
  .every((item) => item.status === "proven");
const completionProven = requirements.every((item) => item.status === "proven");
const missingOrFailed = requirements.filter((item) => item.status === "missing_or_failed");
const pendingExternal = requirements.filter((item) => item.status === "pending_external");

const report = {
  schema: "donggrol.part1.98_completion_evidence_audit.v1",
  generated_at: new Date().toISOString(),
  objective:
    "DonggrolGameBook Part 1 CH01~CH05의 Gemini/20년차 감독단 평가를 모두 98점 이상 목표로 고도화하고 실제 공개 테스트 GO 증거 경계를 분리한다.",
  audit_pass: automaticPass && missingOrFailed.length === 0,
  automatic_requirements_pass: automaticPass,
  completion_proven: completionProven,
  public_go_allowed: completionProven,
  pending_external_count: pendingExternal.length,
  missing_or_failed_count: missingOrFailed.length,
  requirements,
};

report.objective =
  "DonggrolGameBook Part 1 CH01~CH05의 Gemini/20년차 감독단 평가를 모두 98점 이상 목표로 고도화하고 실제 공개 테스트 GO 증거 경계를 분리한다.";

function markdown() {
  return [
    "# Part 1 98+ 완료 증거 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 자동 요구사항 통과: ${report.automatic_requirements_pass}`,
    `- 전체 완료 증명: ${report.completion_proven}`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    `- 외부 수동 증거 대기: ${report.pending_external_count}`,
    `- 실패/누락: ${report.missing_or_failed_count}`,
    "",
    "## 요구사항별 증거",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...requirements.map((item) =>
      `| ${item.id} | ${statusKo(item.status)} | ${item.requirement.replaceAll("|", "/")} | ${item.evidence.replaceAll("|", "/")} |`,
    ),
    "",
    "## 판정",
    "",
    completionProven
      ? "- 모든 요구사항이 현재 증거로 증명되었다."
      : "- 자동 98+ 내부 증거는 통과했지만 실제 사람 청취, 실제 기기 모바일/audio, 수동 증거 후 98+ 재판정은 아직 외부 수동 증거가 필요하다.",
    "",
  ].join("\n");
}

function readableMarkdown() {
  return [
    "# Part 1 98+ 완료 증거 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 자동 요구사항 통과: ${report.automatic_requirements_pass}`,
    `- 전체 완료 증명: ${report.completion_proven}`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    `- 외부 수동 증거 대기: ${report.pending_external_count}`,
    `- 실패/누락: ${report.missing_or_failed_count}`,
    "",
    "## 요구사항별 증거",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...requirements.map((item) => `| ${item.id} | ${statusKo(item.status)} | ${String(item.requirement).replaceAll("|", "/")} | ${String(item.evidence).replaceAll("|", "/")} |`),
    "",
    "## 판정",
    "",
    report.completion_proven
      ? "- 실제 공개 테스트 GO까지 증명되었다."
      : "- 자동 98+ 내부 증거는 통과했지만 실제 사람 청취, 실제 기기 모바일/audio, 수동 증거 후 98+ 재판정은 아직 외부 수동 증거가 필요하다.",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, readableMarkdown(), "utf8");

console.log(
  JSON.stringify(
    {
      audit_pass: report.audit_pass,
      automatic_requirements_pass: report.automatic_requirements_pass,
      completion_proven: report.completion_proven,
      public_go_allowed: report.public_go_allowed,
      pending_external_count: report.pending_external_count,
      missing_or_failed_count: report.missing_or_failed_count,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.audit_pass) process.exitCode = 1;
