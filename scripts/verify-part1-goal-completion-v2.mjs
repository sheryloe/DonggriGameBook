import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_GOAL_COMPLETION_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_GOAL_COMPLETION_AUDIT.md");
const selfTestAllReady = process.argv.includes("--self-test-all-ready");
const selfTestReleaseStale = process.argv.includes("--self-test-release-stale");
const selfTestUnexpectedLens = process.argv.includes("--self-test-unexpected-lens");
const selfTestManualReady =
  selfTestAllReady || selfTestReleaseStale || selfTestUnexpectedLens || process.argv.includes("--self-test-manual-ready");

const REQUIRED_DIRECTOR_LENSES = [
  "executive_game_director",
  "narrative_storyline_director",
  "systems_gameplay_director",
  "ux_mobile_director",
  "release_qa_director",
  "gemini_technical_reviewer",
];

const OBJECTIVE =
  "DonggrolGameBook Part 1 CH01~CH05의 Gemini/20년차 감독단 평가를 모두 98점 이상 목표로 고도화한다. CH01 첫 10분 반복, same-next 체감 분기, 보스 aftermath, 잠금 조건 안내, release/mobile/audio 증거 경계를 개선하고 검증/증거/핸드오프를 갱신한다.";

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

async function readJsonOptional(relativePath) {
  try {
    return await readJson(relativePath);
  } catch {
    return null;
  }
}

function row(id, requirement, status, evidence, artifact) {
  return { id, requirement, status, evidence, artifact };
}

function passIf(condition) {
  return condition ? "pass" : "fail";
}

function trackedIf(condition) {
  return condition ? "tracked" : "fail";
}

function normalize(value) {
  return String(value ?? "")
    .replaceAll("|", "/")
    .replace(/\r?\n/gu, " ")
    .replaceAll("Post-manual", "수동 증거 후")
    .replaceAll("post-manual", "수동 증거 후")
    .replaceAll("Public GO", "공개 테스트 GO")
    .replaceAll("Release GO", "출시 GO")
    .replaceAll("hard gate", "필수 게이트")
    .replaceAll("status", "상태");
}

function countIssues(issues) {
  return Object.values(issues ?? {}).reduce((sum, value) => sum + (Array.isArray(value) ? value.length : 0), 0);
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function parseTimestamp(value) {
  const time = Date.parse(value ?? "");
  return Number.isFinite(time) ? time : null;
}

function evidenceItems(score) {
  if (Array.isArray(score?.evidence)) return score.evidence.map((item) => String(item));
  if (typeof score?.evidence === "string") return [score.evidence];
  return [];
}

function hasEvidenceSignal(items, pattern) {
  return items.some((item) => pattern.test(item));
}

const concreteArtifactPatterns = {
  automatic:
    /PART1_(PUBLIC_TEST_GATE_AUDIT|RELEASE_CANDIDATE_FRESHNESS_AUDIT|GEMINI_DIRECTOR_EVIDENCE_AUDIT|COMPLETION_PATH_AUDIT|DIRECTOR_98_POST_POLISH_STATUS|GOAL_COMPLETION_AUDIT|98_COMPLETION_EVIDENCE_AUDIT)|AUTO-001/i,
  currentCouncil:
    /PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW|current 20-year|20-year council|20년차.*현재.*98|감독단.*현재.*98/i,
  tts:
    /PART1_(MANUAL_PUBLIC_TEST_STATUS|TTS_20LINE_AUDIO_READINESS|MANUAL_EVIDENCE_PACKET)|MANUAL-001|TTS_20LINE/i,
  mobile:
    /PART1_(MANUAL_EVIDENCE_ASSET_MANIFEST|MANUAL_EVIDENCE_ASSET_AUDIT|MANUAL_PUBLIC_TEST_STATUS|PUBLIC_TEST_GATE_AUDIT)|MANUAL-003|SHA-?256|sha-?256|docs\/ops\/manual-evidence-assets\//i,
};

function simulateManualReady(gateAudit, manualStatus) {
  const simulatedGateAudit = clone(gateAudit);
  const simulatedManualStatus = clone(manualStatus);
  for (const gate of simulatedGateAudit.gates ?? []) {
    if (gate.id.startsWith("MANUAL-") || gate.id === "RELEASE-001") gate.status = "pass";
  }
  simulatedGateAudit.public_test_ready = true;
  simulatedGateAudit.release_go_pass = true;
  simulatedGateAudit.overall_status = "public_test_ready";
  simulatedManualStatus.decision = "go";
  simulatedManualStatus.public_test_ready = true;
  for (const gate of simulatedManualStatus.gates ?? []) {
    if (gate.id.startsWith("MANUAL-")) gate.status = "pass";
  }
  return { gateAudit: simulatedGateAudit, manualStatus: simulatedManualStatus };
}

function simulatedPostManualDirectorStatus({ unexpectedLens = false } = {}) {
  const status = {
    schema: "donggrol.part1.director_98_post_manual_status.v1",
    generated_at: new Date().toISOString(),
    public_go_status: "all_lenses_98_plus_confirmed",
    all_lenses_98_plus: true,
    release_go_allowed: true,
    required_lenses: REQUIRED_DIRECTOR_LENSES,
    scores_exactly_required_lenses: "scores must contain exactly these 6 lenses once each",
    no_additional_lenses: true,
    scores: REQUIRED_DIRECTOR_LENSES.map((lens) => ({
      lens,
      flash_score: 98,
      pro_score: 98,
      is_98_plus: true,
      evidence: [
        "self-test automatic QA artifact: docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json AUTO-001 pass",
        "self-test current 20-year council artifact: docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json current council 98+ pass",
        "self-test manual TTS listening evidence: docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json MANUAL-001 pass",
        "self-test physical mobile/audio evidence: docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json MANUAL-003 SHA-256 linked asset pass",
      ],
      findings: [],
    })),
    p1_findings: [],
    p2_findings: [],
    required_follow_up: [],
  };
  if (unexpectedLens) {
    status.scores.push({
      lens: "bonus_unapproved_director",
      flash_score: 100,
      pro_score: 100,
      is_98_plus: true,
      evidence: [
        "self-test automatic QA artifact: docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json AUTO-001 pass",
        "self-test current 20-year council artifact: docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json current council 98+ pass",
        "self-test manual TTS listening evidence: docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json MANUAL-001 pass",
        "self-test physical mobile/audio evidence: docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json MANUAL-003 SHA-256 linked asset pass",
      ],
      findings: [],
    });
  }
  return status;
}

function simulated98CompletionEvidence() {
  return {
    schema: "donggrol.part1.98_completion_evidence_audit.v1",
    audit_pass: true,
    automatic_requirements_pass: true,
    completion_proven: true,
    public_go_allowed: true,
    pending_external_count: 0,
    missing_or_failed_count: 0,
  };
}

function simulatedReleaseFreshness({ allowGo }) {
  const releaseGoRequirements = {
    candidate_fresh: true,
    manual_decision_go: allowGo,
    manual_public_test_ready: allowGo,
    manual_gates_pass: allowGo,
    public_gate_ready: allowGo,
    public_gate_release_go_pass: allowGo,
    public_gate_manual_gates_pass: allowGo,
    post_manual_98_pass: allowGo,
    post_manual_manual_pass: allowGo,
    post_manual_gate_ready: allowGo,
    post_manual_errors_zero: allowGo,
  };
  return {
    schema: "donggrol.part1.release_candidate_freshness_audit.v1",
    generated_at: new Date().toISOString(),
    candidate_fresh: true,
    release_go_allowed: allowGo,
    release_go_requirements: releaseGoRequirements,
    core_files_fresh: true,
    evidence_files_fresh: true,
    manifest_coverage_fresh: true,
    head_fresh: true,
    git_status_fresh: true,
    core_file_drift: [],
    evidence_file_drift: [],
    missing_guardian_files: [],
  };
}

function validatePostManualDirectorStatus(status, manualStatus, gateAudit) {
  const errors = [];
  const warnings = [];
  if (!status) return { valid: false, errors: ["post-manual director status is missing"], warnings, lensCount: 0 };
  if (status.schema !== "donggrol.part1.director_98_post_manual_status.v1") errors.push("schema mismatch");
  if (status.public_go_status !== "all_lenses_98_plus_confirmed") {
    errors.push(`public_go_status is ${status.public_go_status ?? "missing"}`);
  }
  if (status.all_lenses_98_plus !== true) errors.push("all_lenses_98_plus is not true");
  if (status.release_go_allowed !== true) errors.push("release_go_allowed is not true");
  const requiredLenses = Array.isArray(status.required_lenses) ? status.required_lenses : [];
  if (JSON.stringify(requiredLenses) !== JSON.stringify(REQUIRED_DIRECTOR_LENSES)) {
    errors.push("required_lenses must exactly match the six approved director lenses");
  }
  if (status.scores_exactly_required_lenses !== "scores must contain exactly these 6 lenses once each") {
    errors.push("scores_exactly_required_lenses policy is missing or mismatched");
  }
  if (status.no_additional_lenses !== true) errors.push("no_additional_lenses is not true");

  const statusGeneratedAt = parseTimestamp(status.generated_at);
  const manualUpdatedAt = parseTimestamp(manualStatus?.updated_at);
  const gateGeneratedAt = parseTimestamp(gateAudit?.generated_at);
  const now = Date.now();
  if (statusGeneratedAt === null) errors.push("generated_at is not a valid ISO-8601 timestamp");
  if (statusGeneratedAt !== null && statusGeneratedAt > now + 60_000) {
    errors.push("generated_at is in the future");
  }
  if (statusGeneratedAt !== null && manualUpdatedAt !== null && statusGeneratedAt < manualUpdatedAt) {
    errors.push("post-manual status is older than manual public-test status");
  }
  if (statusGeneratedAt !== null && gateGeneratedAt !== null && statusGeneratedAt < gateGeneratedAt) {
    errors.push("post-manual status is older than public gate audit");
  }

  const scores = Array.isArray(status.scores) ? status.scores : [];
  const byLens = new Map(scores.map((score) => [score.lens, score]));
  if (scores.length !== REQUIRED_DIRECTOR_LENSES.length) {
    errors.push(`scores must contain exactly ${REQUIRED_DIRECTOR_LENSES.length} entries, got ${scores.length}`);
  }
  if (byLens.size !== scores.length) errors.push("scores contain duplicate lens entries");
  const unexpectedLenses = scores.map((score) => score.lens).filter((lens) => !REQUIRED_DIRECTOR_LENSES.includes(lens));
  if (unexpectedLenses.length > 0) errors.push(`unexpected lens entries: ${unexpectedLenses.join(", ")}`);
  for (const lens of REQUIRED_DIRECTOR_LENSES) {
    const score = byLens.get(lens);
    if (!score) {
      errors.push(`missing lens ${lens}`);
      continue;
    }
    if (score.is_98_plus !== true) errors.push(`${lens} is_98_plus is not true`);
    if (Number(score.flash_score ?? 0) < 98) errors.push(`${lens} flash_score < 98`);
    if (Number(score.pro_score ?? 0) < 98) errors.push(`${lens} pro_score < 98`);
    const evidence = evidenceItems(score);
    if (evidence.length === 0 || evidence.every((item) => item.trim().length === 0)) {
      errors.push(`${lens} evidence is empty`);
    }
    if (!hasEvidenceSignal(evidence, /automatic|자동|qa|score|gate|audit/i)) {
      errors.push(`${lens} evidence lacks automatic QA/gate support`);
    }
    if (!hasEvidenceSignal(evidence, concreteArtifactPatterns.automatic)) {
      errors.push(`${lens} evidence lacks a concrete automatic QA artifact reference`);
    }
    if (!hasEvidenceSignal(evidence, /tts|listening|청취|voice|audio/i)) {
      errors.push(`${lens} evidence lacks TTS/audio listening support`);
    }
    if (!hasEvidenceSignal(evidence, concreteArtifactPatterns.currentCouncil)) {
      errors.push(`${lens} evidence lacks current 20-year director council artifact reference`);
    }
    if (!hasEvidenceSignal(evidence, concreteArtifactPatterns.tts)) {
      errors.push(`${lens} evidence lacks a concrete manual TTS/listening artifact reference`);
    }
    if (!hasEvidenceSignal(evidence, /mobile|device|physical|390|360|430|기기|모바일|audio unlock/i)) {
      errors.push(`${lens} evidence lacks physical mobile/audio support`);
    }
    if (!hasEvidenceSignal(evidence, concreteArtifactPatterns.mobile)) {
      errors.push(`${lens} evidence lacks a concrete mobile/audio asset or MANUAL-003 reference`);
    }
  }
  for (const score of scores) {
    if (Array.isArray(score.findings) && score.findings.some((finding) => /p1|critical|blocker/iu.test(String(finding)))) {
      errors.push(`${score.lens ?? "unknown lens"} has blocking finding`);
    }
  }
  if (Array.isArray(status.p1_findings) && status.p1_findings.length > 0) errors.push(`p1_findings length ${status.p1_findings.length}`);
  if (Array.isArray(status.required_follow_up) && status.required_follow_up.length > 0) {
    errors.push(`required_follow_up length ${status.required_follow_up.length}`);
  }
  return { valid: errors.length === 0, errors, warnings, lensCount: scores.length };
}

function directorHasManualLikely98Path(directorStatus) {
  const pro = directorStatus.manual_gate_v2?.gemini_pro_manual_gate_v2 ?? {};
  const flash = directorStatus.manual_gate_v2?.gemini_flash_manual_gate_v2 ?? {};
  return Boolean(
    Number(pro.narrative_proven ?? 0) >= 98 &&
      Number(pro.systems_game_loop_proven ?? 0) >= 98 &&
      Number(pro.technical_pipeline_proven ?? 0) >= 98 &&
      pro.ux_mobile_audio_likely === "98+" &&
      pro.release_qa_likely === "98+" &&
      pro.overall_likely === "98+" &&
      Number(flash.narrative ?? 0) >= 98 &&
      Number(flash.systems_game_loop ?? 0) >= 98 &&
      Number(flash.technical_pipeline ?? 0) >= 98,
  );
}

function statusKo(status) {
  return (
    {
      pass: "통과 (pass)",
      tracked: "추적 중 (tracked)",
      fail: "실패 (fail)",
      missing: "누락 (missing)",
      pending: "대기 (pending)",
    }[status] ?? String(status ?? "알 수 없음")
  );
}

function boolKo(value) {
  return value ? "예 (true)" : "아니오 (false)";
}

function markdown(report) {
  return [
    "# Part 1 목표 완료 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 목표 완료: ${report.goal_achieved ? "완료" : "미완료"}`,
    `- 공개 테스트 GO: ${report.public_test_ready ? "GO" : "NO-GO"}`,
    `- 자동 검증 유효: ${boolKo(report.automation_valid)}`,
    "",
    "## 목표",
    "",
    report.objective,
    "",
    "## 요구사항 감사",
    "",
    "| ID | 요구사항 | 상태 | 증거 | 산출물 |",
    "|---|---|---|---|---|",
    ...report.checklist.map(
      (entry) => `| ${entry.id} | ${normalize(entry.requirement)} | ${statusKo(entry.status)} | ${normalize(entry.evidence)} | ${normalize(entry.artifact)} |`,
    ),
    "",
    "## 결론",
    "",
    report.goal_achieved
      ? "- 모든 명시 요구사항이 현재 증거로 충족되었다."
      : "- 자동 콘텐츠, 시스템, 기술 검증은 통과했지만 사람 청취와 실제 모바일/audio 증거가 아직 목표 완료를 증명하지 못했다.",
    "",
  ].join("\n");
}

let gateAudit = await readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json");
let manualStatus = await readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json");
const extractionAudit = await readJson("docs/ops/PART1_EXTRACTION_QUALITY_AUDIT.json");
const conservativeScore = await readJson("docs/ops/PART1_CONSERVATIVE_90_SCORE.json");
const awkwardness = await readJson("docs/ops/PART1_AWKWARDNESS_AGENT_AUDIT.json");
const flow = await readJson("output/part1-flow-audit/result.json");
const smoke = await readJson("output/part1-fix-qa/result.json");
const representative = await readJson("output/part1-representative-qa/result.json");
const longRoute = await readJson("output/part1-long-route/summary.json");
const readiness = await readJson("docs/ops/PART1_95_READINESS_SCORE.json");
const mobileCdp = await readJson("output/part1-mobile-cdp/summary.json");
const tts20 = await readJson("docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json");
const evidencePacket = await readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json");
const evidencePacketAudit = await readJson("docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json");
const directorStatus = await readJson("docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json");
const sourceRuntime = await readJson("docs/ops/PART1_SOURCE_RUNTIME_SYNC_AUDIT.json");
const goalScope = await readJson("docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.json");
const geminiDirectorEvidence = await readJson("docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json");
const manualProof = await readJson("docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json");
const completionEvidence = selfTestAllReady
  ? simulated98CompletionEvidence()
  : selfTestReleaseStale || selfTestUnexpectedLens
    ? simulated98CompletionEvidence()
  : await readJson("docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json");
const postManualDirectorStatus = selfTestAllReady
  ? simulatedPostManualDirectorStatus()
  : selfTestUnexpectedLens
    ? simulatedPostManualDirectorStatus({ unexpectedLens: true })
  : selfTestReleaseStale
    ? simulatedPostManualDirectorStatus()
  : await readJsonOptional("docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json");
const releaseFreshness = selfTestAllReady
  ? simulatedReleaseFreshness({ allowGo: true })
  : selfTestUnexpectedLens
    ? simulatedReleaseFreshness({ allowGo: true })
  : selfTestReleaseStale
    ? simulatedReleaseFreshness({ allowGo: false })
    : await readJson("docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json");

if (selfTestManualReady) ({ gateAudit, manualStatus } = simulateManualReady(gateAudit, manualStatus));

const gates = Array.isArray(gateAudit.gates) ? gateAudit.gates : [];
const autoGateCount = gates.filter((entry) => entry.id.startsWith("AUTO-")).length;
const autoPassCount = gates.filter((entry) => entry.id.startsWith("AUTO-") && entry.status === "pass").length;
const manualPassCount = gates.filter((entry) => entry.id.startsWith("MANUAL-") && entry.status === "pass").length;
const manualTrackedCount = gates.filter((entry) => entry.id.startsWith("MANUAL-") && ["pass", "tracked"].includes(entry.status)).length;
const longRouteErrors = (longRoute.routes ?? []).reduce(
  (sum, route) => sum + route.consoleErrors + route.pageErrors + route.badResponses + route.failedRequests + route.softLocks,
  0,
);
const criticalMajor = Number(awkwardness.counts?.bySeverity?.critical ?? 0) + Number(awkwardness.counts?.bySeverity?.major ?? 0);
const smokeIssueCount = countIssues(smoke.issues);
const representativeIssueCount = countIssues(representative.issues);
const cdpPass = Boolean(
  mobileCdp.pass === true &&
    mobileCdp.viewportWidth === 390 &&
    mobileCdp.horizontalOverflow === false &&
    Number(mobileCdp.textOverflowCount ?? 999) === 0 &&
    Number(mobileCdp.outOfBoundsCount ?? 999) === 0 &&
    (mobileCdp.audioUnlockProven === true || Number(mobileCdp.audio?.unlockSuccesses ?? 0) > 0) &&
    (mobileCdp.audioContextProvenRunning === true || mobileCdp.audio?.contextState === "running"),
);
const publicTestReady = Boolean(gateAudit.public_test_ready && manualStatus.public_test_ready && manualStatus.decision === "go");
const postManualDirectorValidation = validatePostManualDirectorStatus(postManualDirectorStatus, manualStatus, gateAudit);
const director98Proven = publicTestReady && postManualDirectorValidation.valid;
const releaseDriftCount =
  Number(releaseFreshness?.core_file_drift?.length ?? releaseFreshness?.core_file_drift ?? 0) +
  Number(releaseFreshness?.evidence_file_drift?.length ?? releaseFreshness?.evidence_file_drift ?? 0) +
  Number(releaseFreshness?.missing_guardian_files?.length ?? releaseFreshness?.missing_guardian_files ?? 0);
const releaseGoRequirementValues = Object.values(releaseFreshness?.release_go_requirements ?? {});
const releaseCandidateReadyForCurrentState = Boolean(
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
const director98Tracked = Boolean(
  !director98Proven &&
    !publicTestReady &&
    ((directorStatus.public_go_status === "hold_physical_mobile_and_tts_listening_required" && directorHasManualLikely98Path(directorStatus)) ||
      publicTestReady),
);

const checklist = [
  row(
    "REQ-001",
    "자동 공개 테스트 게이트가 모두 통과했고 수동 게이트 3개가 추적 가능하다.",
    passIf(gateAudit.automatic_gates_passed && gateAudit.manual_gates_tracked && autoPassCount === autoGateCount && manualTrackedCount === 3),
    `auto=${autoPassCount}/${autoGateCount}, manualTracked=${manualTrackedCount}/3`,
    "docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json",
  ),
  row(
    "REQ-002",
    "CH01~CH05 flow audit가 반복 피로, 반복 preview, flow 이슈 없이 통과한다.",
    passIf(flow.pass === true && Number(flow.issueCount ?? 0) === 0),
    `pass=${flow.pass}, issueCount=${flow.issueCount ?? 0}`,
    "output/part1-flow-audit/result.json",
  ),
  row(
    "REQ-003",
    "awkwardness critical, major, findings가 0이다.",
    passIf(awkwardness.targetStatus === "pass" && criticalMajor === 0 && Number(awkwardness.findings?.length ?? 0) === 0),
    `status=${awkwardness.targetStatus}, criticalMajor=${criticalMajor}, findings=${awkwardness.findings?.length ?? 0}, score=${awkwardness.score}`,
    "docs/ops/PART1_AWKWARDNESS_AGENT_AUDIT.json",
  ),
  row(
    "REQ-004",
    "extraction audit가 P0/P1 및 same-next stat-only 없이 통과한다.",
    passIf(
      extractionAudit.pass === true &&
        extractionAudit.p0Count === 0 &&
        extractionAudit.p1Count === 0 &&
        Number(extractionAudit.sameNextMulti ?? 999) === 0 &&
        Number(extractionAudit.sameNextStatOnly ?? 999) === 0,
    ),
    `pass=${extractionAudit.pass}, p0=${extractionAudit.p0Count}, p1=${extractionAudit.p1Count}, sameNextMulti=${extractionAudit.sameNextMulti}, sameNextStatOnly=${extractionAudit.sameNextStatOnly}`,
    "docs/ops/PART1_EXTRACTION_QUALITY_AUDIT.json",
  ),
  row(
    "REQ-005",
    "보수 점수가 최소 카테고리/리뷰어 90 이상으로 통과한다.",
    passIf(conservativeScore.pass === true && conservativeScore.minCategory >= 90 && conservativeScore.minReviewer >= 90),
    `score=${conservativeScore.score}, minCategory=${conservativeScore.minCategory}, minReviewer=${conservativeScore.minReviewer}`,
    "docs/ops/PART1_CONSERVATIVE_90_SCORE.json",
  ),
  row(
    "REQ-006",
    "자동 readiness 점수가 95 이상이고 내부 98 상태를 지지한다.",
    passIf(["pass", "pass_98_internal"].includes(readiness.target_status) && Number(readiness.whole_part1_score ?? 0) >= 95),
    `score=${readiness.whole_part1_score}, status=${readiness.target_status}`,
    "docs/ops/PART1_95_READINESS_SCORE.json",
  ),
  row(
    "REQ-007",
    "smoke, representative, long-route QA가 CH05 RESULT 경로를 확인한다.",
    passIf(smoke.pass === true && smokeIssueCount === 0 && representative.pass === true && representativeIssueCount === 0 && longRoute.pass === true && longRouteErrors === 0),
    `smoke=${smoke.pass}/${smokeIssueCount}, representative=${representative.pass}/${representativeIssueCount}, long=${longRoute.pass}, routeErrors=${longRouteErrors}`,
    "output/part1-fix-qa/result.json; output/part1-representative-qa/result.json; output/part1-long-route/summary.json",
  ),
  row(
    "REQ-008",
    "CDP 390px 모바일 audio unlock 자동 증거가 통과한다.",
    passIf(cdpPass),
    `pass=${mobileCdp.pass}, width=${mobileCdp.viewportWidth}, overflow=${mobileCdp.horizontalOverflow}, unlock=${mobileCdp.audio?.unlockSuccesses}/${mobileCdp.audio?.unlockAttempts}, failures=${mobileCdp.audio?.failures}, context=${mobileCdp.audio?.contextState}, contextProvenRunning=${mobileCdp.audioContextProvenRunning}`,
    "output/part1-mobile-cdp/summary.json",
  ),
  row(
    "REQ-009",
    "TTS 20-line MP3 readiness가 사람 청취 직전 상태로 통과한다.",
    passIf(tts20.pass === true && tts20.summary?.total === 20 && tts20.summary?.pass === 20),
    `pass=${tts20.pass}, ready=${tts20.summary?.pass}/${tts20.summary?.total}, duration=${tts20.summary?.total_duration_minutes}min`,
    "docs/ops/PART1_TTS_20LINE_AUDIO_READINESS.json",
  ),
  row(
    "REQ-010",
    "수동 evidence packet은 TTS 청취와 실제 모바일 기기 입력을 받을 준비가 되어 있다.",
    passIf(
      evidencePacket.schema === "donggrol.part1.manual_evidence_packet.v1" &&
        evidencePacket.tts_lines?.length === 20 &&
        evidencePacket.tts_summary?.pass === 20 &&
        evidencePacket.gate_summary?.manual_total === 3,
    ),
    `ttsLines=${evidencePacket.tts_lines?.length}, auto=${evidencePacket.gate_summary?.auto_pass}/${evidencePacket.gate_summary?.auto_total}, manual=${evidencePacket.gate_summary?.manual_pass}/${evidencePacket.gate_summary?.manual_total}`,
    "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.json; docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html",
  ),
  row(
    "REQ-011",
    "수동 evidence packet HTML 구조 감사가 오디오, 채점 필드, export 컨트롤을 확인한다.",
    passIf(evidencePacketAudit.pass === true),
    `pass=${evidencePacketAudit.pass}, checks=${evidencePacketAudit.checks?.filter((item) => item.status === "pass").length}/${evidencePacketAudit.checks?.length}, audio=${evidencePacketAudit.metrics?.existing_audio_files}/${evidencePacketAudit.metrics?.audio_sources}, scoreFieldSets=${evidencePacketAudit.metrics?.complete_score_field_sets}`,
    "docs/ops/PART1_MANUAL_EVIDENCE_PACKET_AUDIT.json",
  ),
  row(
    "REQ-012",
    "20년차 감독단/Gemini 98+ 목표가 모든 렌즈에서 현재 증거로 증명된다.",
    director98Proven ? "pass" : trackedIf(director98Tracked),
    `directorStatus=${directorStatus.public_go_status}, postManualStatus=${postManualDirectorStatus?.public_go_status ?? "missing"}, manualPass=${manualPassCount}/3, publicReady=${publicTestReady}, postManualValid=${postManualDirectorValidation.valid}, postManualErrors=${postManualDirectorValidation.errors.length}, manualLikely98Path=${directorHasManualLikely98Path(directorStatus)}, postManualReviewRequired=${!director98Proven}`,
    "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json; docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json; docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json",
  ),
  row(
    "REQ-013",
    "최상위 목표 감사가 source-runtime, goal-scope, Gemini/director, manual-proof, 98 completion evidence matrix를 모두 직접 확인한다.",
    passIf(
      sourceRuntime.pass === true &&
        goalScope.pass === true &&
        geminiDirectorEvidence.pass === true &&
        manualProof.pass === true &&
        completionEvidence.audit_pass === true &&
        completionEvidence.automatic_requirements_pass === true &&
        Number(completionEvidence.missing_or_failed_count ?? 999) === 0 &&
        (publicTestReady
          ? completionEvidence.completion_proven === true && completionEvidence.public_go_allowed === true
          : completionEvidence.completion_proven === false && completionEvidence.public_go_allowed === false),
    ),
    `sourceRuntime=${sourceRuntime.pass}, goalScope=${goalScope.pass}, geminiDirector=${geminiDirectorEvidence.pass}, manualProof=${manualProof.pass}, completionAudit=${completionEvidence.audit_pass}, automatic98=${completionEvidence.automatic_requirements_pass}, completionProven=${completionEvidence.completion_proven}, publicGoAllowed=${completionEvidence.public_go_allowed}, missing=${completionEvidence.missing_or_failed_count}`,
    "docs/ops/PART1_SOURCE_RUNTIME_SYNC_AUDIT.json; docs/ops/PART1_GOAL_SCOPE_COVERAGE_AUDIT.json; docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json; docs/ops/PART1_MANUAL_PROOF_READINESS_AUDIT.json; docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json",
  ),
  row(
    "REQ-014",
    "Release candidate freshness audit is directly checked by the top-level goal audit and its GO allowance matches the current public-test state.",
    passIf(releaseCandidateReadyForCurrentState),
    `candidateFresh=${releaseFreshness?.candidate_fresh}, releaseGoAllowed=${releaseFreshness?.release_go_allowed}, publicReady=${publicTestReady}, coreFresh=${releaseFreshness?.core_files_fresh}, evidenceFresh=${releaseFreshness?.evidence_files_fresh}, manifestCoverage=${releaseFreshness?.manifest_coverage_fresh}, headFresh=${releaseFreshness?.head_fresh}, gitStatusFresh=${releaseFreshness?.git_status_fresh}, drift=${releaseDriftCount}, requirements=${JSON.stringify(releaseFreshness?.release_go_requirements ?? {})}`,
    "docs/ops/PART1_RELEASE_CANDIDATE_FRESHNESS_AUDIT.json",
  ),
];

const failures = checklist.filter((entry) => entry.status === "fail");
const hardComplete = failures.length === 0 && checklist.every((entry) => entry.status === "pass");
const goalAchieved = hardComplete && publicTestReady;
const report = {
  generated_at: new Date().toISOString(),
  objective: OBJECTIVE,
  goal_achieved: goalAchieved,
  public_test_ready: publicTestReady,
  automation_valid: failures.length === 0,
  self_test_manual_ready: selfTestManualReady,
  self_test_all_ready: selfTestAllReady,
  checklist,
  note:
    "목표 완료는 자동 게이트 통과와 별개다. 사람 청취와 실제 모바일/audio evidence가 pass로 입력되고, 모든 98+ 렌즈와 Public GO 경계가 증명되어야 한다.",
};

if (!selfTestManualReady) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, markdown(report), "utf8");
}

console.log(
  JSON.stringify(
    {
      goal_achieved: report.goal_achieved,
      public_test_ready: report.public_test_ready,
      automation_valid: report.automation_valid,
      self_test_manual_ready: report.self_test_manual_ready,
      self_test_all_ready: report.self_test_all_ready,
      self_test_release_stale: selfTestReleaseStale,
      self_test_unexpected_lens: selfTestUnexpectedLens,
      expected_rejected: selfTestReleaseStale || selfTestUnexpectedLens ? !report.goal_achieved : undefined,
      pass: checklist.filter((entry) => entry.status === "pass").length,
      tracked: checklist.filter((entry) => entry.status === "tracked").length,
      fail: failures.length,
      json: selfTestManualReady ? null : path.relative(root, jsonOutput),
      markdown: selfTestManualReady ? null : path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (selfTestReleaseStale || selfTestUnexpectedLens) {
  if (report.goal_achieved) process.exitCode = 1;
} else if (failures.length > 0) process.exitCode = 1;
