import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "docs", "ops");
const jsonOut = path.join(outDir, "PART1_OBJECTIVE_REQUIREMENTS_AUDIT.json");
const mdOut = path.join(outDir, "PART1_OBJECTIVE_REQUIREMENTS_AUDIT.md");
const selfTestReleaseStale = process.argv.includes("--self-test-release-stale");

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function requirement(source, id) {
  return source?.requirements?.find((item) => item.id === id) ?? null;
}

function gate(source, id) {
  return source?.gates?.find((item) => item.id === id) ?? null;
}

function proven(value) {
  return value ? "proven" : "missing_or_failed";
}

function statusKo(value) {
  if (value === "proven") return "증명됨 (proven)";
  if (value === "pending_external") return "외부 증거 대기 (pending_external)";
  if (value === "missing_or_failed") return "누락 또는 실패 (missing_or_failed)";
  if (value === "missing") return "누락 (missing)";
  return String(value ?? "");
}

function clean(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\s+/gu, " ").trim();
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function simulateReadyButStaleRelease({ completionEvidence, publicGates, manualStatus, postManual98, releaseFreshness }) {
  const simulatedCompletionEvidence = clone(completionEvidence);
  simulatedCompletionEvidence.completion_proven = true;
  simulatedCompletionEvidence.public_go_allowed = true;
  simulatedCompletionEvidence.pending_external_count = 0;
  simulatedCompletionEvidence.missing_or_failed_count = 0;
  if (Array.isArray(simulatedCompletionEvidence.requirements)) {
    for (const item of simulatedCompletionEvidence.requirements) item.status = "proven";
  }

  const simulatedPublicGates = clone(publicGates);
  simulatedPublicGates.public_test_ready = true;
  simulatedPublicGates.release_go_pass = true;
  for (const item of simulatedPublicGates.gates ?? []) {
    if (item.id.startsWith("MANUAL-") || item.id.startsWith("RELEASE-")) item.status = "pass";
  }

  const simulatedManualStatus = clone(manualStatus);
  simulatedManualStatus.public_test_ready = true;
  simulatedManualStatus.decision = "go";
  for (const item of simulatedManualStatus.gates ?? []) {
    if (item.id.startsWith("MANUAL-")) item.status = "pass";
  }

  const simulatedPostManual98 = clone(postManual98);
  simulatedPostManual98.pass = true;
  simulatedPostManual98.manual_pass = true;
  simulatedPostManual98.gate_ready = true;
  simulatedPostManual98.errors = [];

  const simulatedReleaseFreshness = clone(releaseFreshness);
  simulatedReleaseFreshness.candidate_fresh = true;
  simulatedReleaseFreshness.core_files_fresh = true;
  simulatedReleaseFreshness.evidence_files_fresh = true;
  simulatedReleaseFreshness.manifest_coverage_fresh = true;
  simulatedReleaseFreshness.head_fresh = true;
  simulatedReleaseFreshness.git_status_fresh = true;
  simulatedReleaseFreshness.core_file_drift = [];
  simulatedReleaseFreshness.evidence_file_drift = [];
  simulatedReleaseFreshness.missing_guardian_files = [];
  simulatedReleaseFreshness.release_go_allowed = false;
  simulatedReleaseFreshness.release_go_requirements = {
    candidate_fresh: true,
    manual_decision_go: true,
    manual_public_test_ready: true,
    manual_gates_pass: true,
    public_gate_ready: true,
    public_gate_release_go_pass: true,
    public_gate_manual_gates_pass: true,
    post_manual_98_pass: true,
    post_manual_manual_pass: true,
    post_manual_gate_ready: true,
    post_manual_errors_zero: true,
  };

  return {
    completionEvidence: simulatedCompletionEvidence,
    publicGates: simulatedPublicGates,
    manualStatus: simulatedManualStatus,
    postManual98: simulatedPostManual98,
    releaseFreshness: simulatedReleaseFreshness,
  };
}

let [
  completionEvidence,
  ch01First10,
  agencyOutcomes,
  bossLockTeaching,
  directorStatus,
  currentCouncil,
  geminiDirector,
  geminiUsage,
  publicGates,
  goalBlockers,
  manualStatus,
  postManual98,
  postManualCloseout,
  releaseFreshness,
] = await Promise.all([
  readJson("docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json", {}),
  readJson("docs/ops/PART1_CH01_FIRST10_AUDIT.json", {}),
  readJson("docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json", {}),
  readJson("docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json", {}),
  readJson("docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json", {}),
  readJson("docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json", {}),
  readJson("docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json", {}),
  readJson("docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json", {}),
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json", {}),
  readJson("docs/ops/PART1_GOAL_BLOCKER_AUDIT.json", {}),
  readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json", {}),
  readJson("docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json", {}),
  readJson("docs/ops/PART1_POST_MANUAL_CLOSEOUT_RUNBOOK_AUDIT.json", {}),
  readJson("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json", {}),
]);

if (selfTestReleaseStale) {
  ({ completionEvidence, publicGates, manualStatus, postManual98, releaseFreshness } = simulateReadyButStaleRelease({
    completionEvidence,
    publicGates,
    manualStatus,
    postManual98,
    releaseFreshness,
  }));
}

const req = (id) => requirement(completionEvidence, id);
const reqStatus = (id) => req(id)?.status ?? "missing";
const reqEvidence = (id) => req(id)?.evidence ?? "missing";
const manualGateStatuses = ["MANUAL-001", "MANUAL-002", "MANUAL-003"].map((id) => ({
  id,
  manual: gate(manualStatus, id)?.status ?? "missing",
  publicGate: gate(publicGates, id)?.status ?? "missing",
}));

const allDirectorScores = directorStatus?.scores ?? [];
const minFlash = allDirectorScores.length
  ? Math.min(...allDirectorScores.map((item) => Number(item.flash_score ?? 0)))
  : 0;
const minPro = allDirectorScores.length
  ? Math.min(...allDirectorScores.map((item) => Number(item.pro_score ?? 0)))
  : 0;
const currentCouncilScores = currentCouncil?.directors ?? [];
const currentCouncil98 = Boolean(
  currentCouncil?.current_authority === true &&
    currentCouncil?.internal_all_lenses_98_plus === true &&
    currentCouncil?.public_go_proven === false &&
    Number(currentCouncil?.council_average ?? 0) >= 98 &&
    Number(currentCouncil?.min_council_score ?? 0) >= 98 &&
    currentCouncilScores.length >= 6 &&
    currentCouncilScores.every((item) => item.is_98_plus === true && Number(item.council_score ?? 0) >= 98),
);
const automaticDirector98 = Boolean(
  directorStatus?.internal_all_lenses_98_plus === true &&
    allDirectorScores.length >= 6 &&
    minFlash >= 98 &&
    minPro >= 98 &&
    currentCouncil98 &&
    geminiDirector?.pass === true &&
    Number(geminiDirector?.summary?.pro_runs ?? 0) >= 4 &&
    Number(geminiDirector?.summary?.flash_runs ?? 0) >= 4 &&
    geminiUsage?.pass === true &&
    Number(geminiUsage?.summary?.pro_runs ?? 0) >= 4 &&
    Number(geminiUsage?.summary?.flash_runs ?? 0) >= 4,
);
const publicTestReady = Boolean(publicGates?.public_test_ready === true && manualStatus?.public_test_ready === true && manualStatus?.decision === "go");
const releaseDriftCount =
  Number(releaseFreshness?.core_file_drift?.length ?? releaseFreshness?.core_file_drift ?? 0) +
  Number(releaseFreshness?.evidence_file_drift?.length ?? releaseFreshness?.evidence_file_drift ?? 0) +
  Number(releaseFreshness?.missing_guardian_files?.length ?? releaseFreshness?.missing_guardian_files ?? 0);
const releaseGoRequirementValues = Object.values(releaseFreshness?.release_go_requirements ?? {});
const releaseCandidateMatchesState = Boolean(
  releaseFreshness?.candidate_fresh === true &&
    releaseFreshness?.core_files_fresh === true &&
    releaseFreshness?.evidence_files_fresh === true &&
    releaseFreshness?.manifest_coverage_fresh === true &&
    releaseFreshness?.head_fresh === true &&
    releaseFreshness?.git_status_fresh === true &&
    releaseDriftCount === 0 &&
    (publicTestReady
      ? releaseFreshness?.release_go_allowed === true &&
        releaseGoRequirementValues.length > 0 &&
        releaseGoRequirementValues.every(Boolean)
      : releaseFreshness?.release_go_allowed === false),
);

const objectiveRequirements = [
  {
    id: "OBJ-SCOPE-CH01-CH05",
    requirement: "Part 1 범위는 CH01~CH05로 고정되어야 한다.",
    status: reqStatus("REQ-98-001"),
    evidence: reqEvidence("REQ-98-001"),
  },
  {
    id: "OBJ-GEMINI-DIRECTOR-98",
    requirement: "Gemini Pro/Flash와 20년차 감독단 내부 평가는 모든 렌즈 98+ 이상이어야 한다.",
    status: proven(automaticDirector98),
    evidence: `director_all_lenses=${directorStatus?.internal_all_lenses_98_plus}, lenses=${allDirectorScores.length}, minFlash=${minFlash}, minPro=${minPro}, currentCouncil=${currentCouncil98}, currentCouncilAverage=${currentCouncil?.council_average}, currentCouncilMin=${currentCouncil?.min_council_score}, geminiDirector=${geminiDirector?.pass}, geminiPro=${geminiDirector?.summary?.pro_runs}, geminiFlash=${geminiDirector?.summary?.flash_runs}, usage=${geminiUsage?.pass}`,
    artifact: "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json; docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json; docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json; docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json",
  },
  {
    id: "OBJ-CH01-FIRST-10",
    requirement: "CH01 첫 10분 반복 피로가 자동 기준으로 제거되어야 한다.",
    status: proven(
      reqStatus("REQ-98-003") === "proven" &&
        ch01First10?.pass === true &&
        Number(ch01First10?.focused_events_found ?? 0) >= 10 &&
        Number(ch01First10?.choice_count ?? 0) >= 15 &&
        Number(ch01First10?.duplicate_previews?.length ?? 999) === 0 &&
        Number(ch01First10?.low_signal_choices?.length ?? 999) === 0 &&
        Number(ch01First10?.truncated_labels?.length ?? 999) === 0,
    ),
    evidence: [
      reqEvidence("REQ-98-003"),
      `ch01First10=${ch01First10?.pass}`,
      `focused=${ch01First10?.focused_events_found}/${ch01First10?.focused_event_ids?.length}`,
      `choices=${ch01First10?.choice_count}`,
      `duplicatePreviews=${ch01First10?.duplicate_previews?.length}`,
      `lowSignal=${ch01First10?.low_signal_choices?.length}`,
      `truncatedLabels=${ch01First10?.truncated_labels?.length}`,
    ].join(", "),
    artifact: "docs/ops/PART1_CH01_FIRST10_AUDIT.json; docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json",
  },
  {
    id: "OBJ-SAME-NEXT-AGENCY",
    requirement: "same-next 합류 선택지의 체감 분기 문제가 제거되어야 한다.",
    status: proven(
      reqStatus("REQ-98-004") === "proven" &&
        agencyOutcomes?.pass === true &&
        Number(agencyOutcomes?.totals?.splitChoices ?? 0) >= Number(agencyOutcomes?.thresholds?.minSplitChoices ?? 50) &&
        Number(agencyOutcomes?.totals?.splitSourceEvents ?? 0) >= Number(agencyOutcomes?.thresholds?.minSplitSourceEvents ?? 25) &&
        Number(agencyOutcomes?.totals?.sameNextGroups ?? 999) === 0 &&
        Number(agencyOutcomes?.totals?.thinOutcomes ?? 999) === 0,
    ),
    evidence: [
      reqEvidence("REQ-98-004"),
      `agencyOutcomes=${agencyOutcomes?.pass}`,
      `splitChoices=${agencyOutcomes?.totals?.splitChoices}`,
      `splitSourceEvents=${agencyOutcomes?.totals?.splitSourceEvents}`,
      `sameNextGroups=${agencyOutcomes?.totals?.sameNextGroups}`,
      `thinOutcomes=${agencyOutcomes?.totals?.thinOutcomes}`,
    ].join(", "),
    artifact: "docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json; docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json",
  },
  {
    id: "OBJ-BOSS-AFTERMATH",
    requirement: "보스 aftermath와 carry-line 반복 개선 근거가 있어야 한다.",
    status: proven(
      reqStatus("REQ-98-005") === "proven" &&
        bossLockTeaching?.pass === true &&
        Number(bossLockTeaching?.totals?.mainBossEvents ?? 0) >= 5 &&
        Number(bossLockTeaching?.totals?.bossChoices ?? 0) >= 5 &&
        Number(bossLockTeaching?.totals?.aftermathTargets ?? 0) >= 5 &&
        Number(bossLockTeaching?.totals?.brokenTexts ?? 999) === 0,
    ),
    evidence: [
      reqEvidence("REQ-98-005"),
      `bossLock=${bossLockTeaching?.pass}`,
      `mainBossEvents=${bossLockTeaching?.totals?.mainBossEvents}`,
      `bossChoices=${bossLockTeaching?.totals?.bossChoices}`,
      `aftermathTargets=${bossLockTeaching?.totals?.aftermathTargets}`,
      `brokenTexts=${bossLockTeaching?.totals?.brokenTexts}`,
    ].join(", "),
    artifact: "docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json; docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json",
  },
  {
    id: "OBJ-LOCKED-ROUTE-TEACHING",
    requirement: "잠금 조건 안내는 map UI, eventRunner 조건 검사, 모바일 locked hint로 검증되어야 한다.",
    status: proven(
      reqStatus("REQ-98-006") === "proven" &&
        bossLockTeaching?.pass === true &&
        Number(bossLockTeaching?.totals?.conditionalChoices ?? 0) >= 40 &&
        Number(bossLockTeaching?.totals?.requiredConnections ?? 0) >= 10 &&
        Number(bossLockTeaching?.totals?.lockedHintCount ?? 0) >= 1,
    ),
    evidence: [
      reqEvidence("REQ-98-006"),
      `bossLock=${bossLockTeaching?.pass}`,
      `conditionalChoices=${bossLockTeaching?.totals?.conditionalChoices}`,
      `requiredConnections=${bossLockTeaching?.totals?.requiredConnections}`,
      `lockedHintCount=${bossLockTeaching?.totals?.lockedHintCount}`,
    ].join(", "),
    artifact: "docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json; docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json",
  },
  {
    id: "OBJ-RELEASE-MOBILE-AUDIO-BOUNDARY",
    requirement: "release/mobile/audio 증거 경계는 자동 증거와 실제 GO 증거를 분리해야 한다.",
    status: ["REQ-98-007", "REQ-98-008", "REQ-98-010"].every((id) => reqStatus(id) === "proven")
      ? "proven"
      : "missing_or_failed",
    evidence: [
      `REQ-98-007=${reqStatus("REQ-98-007")}`,
      `REQ-98-008=${reqStatus("REQ-98-008")}`,
      `REQ-98-010=${reqStatus("REQ-98-010")}`,
      `publicReady=${publicGates?.public_test_ready}`,
      `releaseGo=${publicGates?.release_go_pass}`,
    ].join(", "),
  },
  {
    id: "OBJ-RELEASE-CANDIDATE-FRESHNESS",
    requirement: "Release candidate freshness and GO allowance must be directly consistent with the current manual/public-test state.",
    status: proven(releaseCandidateMatchesState),
    evidence: [
      `candidateFresh=${releaseFreshness?.candidate_fresh}`,
      `releaseGoAllowed=${releaseFreshness?.release_go_allowed}`,
      `publicReady=${publicTestReady}`,
      `coreFresh=${releaseFreshness?.core_files_fresh}`,
      `evidenceFresh=${releaseFreshness?.evidence_files_fresh}`,
      `manifestCoverage=${releaseFreshness?.manifest_coverage_fresh}`,
      `headFresh=${releaseFreshness?.head_fresh}`,
      `gitStatusFresh=${releaseFreshness?.git_status_fresh}`,
      `drift=${releaseDriftCount}`,
    ].join(", "),
    artifact: "docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
  },
  {
    id: "OBJ-SDD-EVIDENCE-HANDOFF",
    requirement: "검증 증거와 핸드오프 경로는 최신 감사 산출물로 추적되어야 한다.",
    status: proven(
      goalBlockers?.audit_pass === true &&
        postManualCloseout?.pass === true &&
        Number(postManualCloseout?.failed ?? 0) === 0,
    ),
    evidence: `goalBlockers=${goalBlockers?.audit_pass}, pendingBlockers=${goalBlockers?.pending_blocker_count}, closeout=${postManualCloseout?.pass}, closeoutFailed=${postManualCloseout?.failed}`,
  },
  {
    id: "OBJ-PUBLIC-GO-REAL-EVIDENCE",
    requirement: "최종 공개 테스트 GO와 /goals 완료는 실제 수동 증거와 수동 증거 후 98+ 재판정으로만 증명되어야 한다.",
    status: completionEvidence?.completion_proven === true ? "proven" : "pending_external",
    evidence: [
      `completionProven=${completionEvidence?.completion_proven}`,
      `manualReady=${manualStatus?.public_test_ready}`,
      `manualDecision=${manualStatus?.decision}`,
      `postManual98=${postManual98?.pass}`,
      `manualGates=${manualGateStatuses.map((item) => `${item.id}:${item.manual}/${item.publicGate}`).join(";")}`,
    ].join(", "),
  },
];

const automaticRequirements = objectiveRequirements.filter((item) => item.id !== "OBJ-PUBLIC-GO-REAL-EVIDENCE");
const missingOrFailed = objectiveRequirements.filter((item) => item.status === "missing_or_failed" || item.status === "missing");
const pendingExternal = objectiveRequirements.filter((item) => item.status === "pending_external");
const automaticObjectivePass = automaticRequirements.every((item) => item.status === "proven");
const completionProven = objectiveRequirements.every((item) => item.status === "proven");

const report = {
  schema: "donggrol.part1.objective_requirements_audit.v1",
  generated_at: new Date().toISOString(),
  objective:
    "DonggrolGameBook Part 1 CH01~CH05의 Gemini/20년차 감독단 평가를 모두 98+ 목표로 고도화하고, 수동 GO 증거 경계를 분리한다.",
  audit_pass: automaticObjectivePass && missingOrFailed.length === 0,
  automatic_objective_pass: automaticObjectivePass,
  completion_proven: completionProven,
  public_go_allowed: completionProven,
  missing_or_failed_count: missingOrFailed.length,
  pending_external_count: pendingExternal.length,
  objective_requirements: objectiveRequirements,
  remaining_external_blockers: [
    "MANUAL-001: TTS 20-line 사람 청취 평균 90 이상 및 critical defect 0",
    "MANUAL-002: 재생성 후보 확정 또는 명시적 waiver",
    "MANUAL-003: 실제 모바일 390px 첫 3분 및 audio unlock 증거",
    "RELEASE-001: 수동 증거 이후 Gemini/감독단 98+ 재판정",
    "GOAL-001: 실제 증거 이후 completion evidence와 goal audit 완료",
  ],
  source_artifacts: [
    "docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json",
    "docs/ops/PART1_CH01_FIRST10_AUDIT.json",
    "docs/ops/PART1_AGENCY_OUTCOME_AUDIT.json",
    "docs/ops/PART1_BOSS_LOCK_TEACHING_AUDIT.json",
    "docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
    "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json",
    "docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json",
    "docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json",
    "docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json",
  ],
};

function markdown() {
  return [
    "# Part 1 목표 요구사항 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 자동 목표 경로 통과: ${report.automatic_objective_pass}`,
    `- 실제 완료 증명: ${report.completion_proven}`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    `- 누락/실패: ${report.missing_or_failed_count}`,
    `- 외부 증거 대기: ${report.pending_external_count}`,
    "",
    "## 요구사항별 증거",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...report.objective_requirements.map(
      (item) => `| ${item.id} | ${statusKo(item.status)} | ${clean(item.requirement)} | ${clean(item.evidence)} |`,
    ),
    "",
    "## 남은 실제 증거",
    "",
    ...report.remaining_external_blockers.map((item) => `- ${item}`),
    "",
    "## 판정",
    "",
    report.completion_proven
      ? "- 실제 공개 테스트 GO와 /goals 완료를 증명할 수 있다."
      : "- 자동 98+ 경로는 통과했지만, 실제 수동 청취/모바일/audio 증거와 수동 증거 후 98+ 재판정이 없으므로 완료로 선언하지 않는다.",
    "",
  ].join("\n");
}

if (!selfTestReleaseStale) {
  await mkdir(outDir, { recursive: true });
  await writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOut, markdown(), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: report.audit_pass,
      automatic_objective_pass: report.automatic_objective_pass,
      completion_proven: report.completion_proven,
      public_go_allowed: report.public_go_allowed,
      self_test_release_stale: selfTestReleaseStale,
      expected_rejected: selfTestReleaseStale ? !report.completion_proven : undefined,
      requirements: report.objective_requirements.length,
      pending_external: report.pending_external_count,
      missing_or_failed: report.missing_or_failed_count,
      json: selfTestReleaseStale ? null : path.relative(root, jsonOut),
      markdown: selfTestReleaseStale ? null : path.relative(root, mdOut),
    },
    null,
    2,
  ),
);

if (selfTestReleaseStale) {
  if (report.completion_proven || report.audit_pass) process.exitCode = 1;
} else if (!report.audit_pass) process.exitCode = 1;
