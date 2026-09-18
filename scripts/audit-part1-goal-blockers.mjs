import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "docs", "ops");
const jsonOut = path.join(outDir, "PART1_GOAL_BLOCKER_AUDIT.json");
const mdOut = path.join(outDir, "PART1_GOAL_BLOCKER_AUDIT.md");
const selfTestForgedCompletionWithBlockers = process.argv.includes("--self-test-forged-completion-with-blockers");

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value ?? {}));
}

function gateById(source, id) {
  return source?.gates?.find((item) => item.id === id) ?? null;
}

function requirementById(source, id) {
  return source?.requirements?.find((item) => item.id === id) ?? null;
}

function checklistById(source, id) {
  return source?.checklist?.find((item) => item.id === id) ?? null;
}

function statusFromBoolean(value) {
  return value ? "proven" : "pending_external";
}

function statusKo(value) {
  if (value === "proven") return "증명됨 (proven)";
  if (value === "resolved") return "해결됨 (resolved)";
  if (value === "pending_external") return "외부 증거 대기 (pending_external)";
  if (value === "missing_or_failed") return "누락/실패 (missing_or_failed)";
  if (value === "missing") return "누락 (missing)";
  return String(value ?? "");
}

function manualBlocker(id, title, manualStatus, publicGates, evidenceText, requiredAction) {
  const manualGate = gateById(manualStatus, id);
  const publicGate = gateById(publicGates, id);
  const resolved = manualGate?.status === "pass" || publicGate?.status === "pass";
  const tracked = Boolean(manualGate && publicGate && ["tracked", "pass"].includes(publicGate.status));
  return {
    id,
    title,
    status: resolved ? "resolved" : "pending_external",
    tracked,
    evidence: evidenceText,
    required_action: resolved ? "완료됨" : requiredAction,
    artifacts: [
      "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
      "docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json",
      manualGate?.artifact ?? null,
      "docs/ops/PART1_POST_MANUAL_CLOSEOUT_RUNBOOK.md",
    ].filter(Boolean),
  };
}

function markdown(report) {
  return [
    "# Part 1 목표 차단 조건 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 감사 통과: ${report.audit_pass}`,
    `- 자동/내부 목표 증거 통과: ${report.automatic_objective_pass}`,
    `- 실제 완료 증명: ${report.completion_proven}`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    `- 남은 차단 조건: ${report.pending_blocker_count}`,
    "",
    "## 목표 요구사항",
    "",
    "| ID | 요구사항 | 상태 | 근거 |",
    "| --- | --- | --- | --- |",
    ...report.objective_requirements.map(
      (item) => `| ${item.id} | ${item.requirement} | ${statusKo(item.status)} | ${String(item.evidence).replaceAll("|", "/")} |`,
    ),
    "",
    "## 남은 차단 조건",
    "",
    "| ID | 항목 | 상태 | 추적 | 필요한 실제 행동 |",
    "| --- | --- | --- | --- | --- |",
    ...report.blockers.map(
      (item) =>
        `| ${item.id} | ${item.title} | ${statusKo(item.status)} | ${item.tracked} | ${String(item.required_action).replaceAll("|", "/")} |`,
    ),
    "",
    "## 판정",
    "",
    report.completion_proven
      ? "- 목표 완료가 현재 증거로 증명된다."
      : "- 자동/내부 98+ 증거는 닫혔지만, 실제 사람 청취와 실제 모바일/audio 증거 및 수동 증거 후 98+ 재판정이 없으면 목표 완료로 보지 않는다.",
    "",
  ].join("\n");
}

let [
  completionEvidence,
  completionPath,
  goalAudit,
  publicGates,
  manualStatus,
  postManualAudit,
  directorStatus,
  currentCouncil,
  geminiDirectorAudit,
] = await Promise.all([
  readJson("docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json", {}),
  readJson("docs/ops/PART1_COMPLETION_PATH_AUDIT.json", {}),
  readJson("docs/ops/PART1_GOAL_COMPLETION_AUDIT.json", {}),
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json", {}),
  readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json", {}),
  readJson("docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json", {}),
  readJson("docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json", {}),
  readJson("docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json", {}),
  readJson("docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json", {}),
]);

if (selfTestForgedCompletionWithBlockers) {
  completionEvidence = clone(completionEvidence);
  completionEvidence.completion_proven = true;
  completionEvidence.public_go_allowed = true;
  goalAudit = clone(goalAudit);
  goalAudit.goal_achieved = true;
  goalAudit.public_test_ready = true;
}

const req = (id) => requirementById(completionEvidence, id);
const goalReq = (id) => checklistById(goalAudit, id);
const manual001 = gateById(manualStatus, "MANUAL-001");
const manual002 = gateById(manualStatus, "MANUAL-002");
const manual003 = gateById(manualStatus, "MANUAL-003");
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

const objectiveRequirements = [
  {
    id: "OBJ-001",
    requirement: "Part 1 범위가 CH01~CH05로 고정되어 있다.",
    status: req("REQ-98-001")?.status ?? "missing",
    evidence: req("REQ-98-001")?.evidence ?? "REQ-98-001 missing",
  },
  {
    id: "OBJ-002",
    requirement: "Gemini/20년차 감독단 현재 내부 평가가 모든 렌즈 98점 이상이다.",
    status: statusFromBoolean(
      directorStatus?.internal_all_lenses_98_plus === true && currentCouncil98 && geminiDirectorAudit?.pass === true,
    ),
    evidence: `internal_all_lenses_98_plus=${directorStatus?.internal_all_lenses_98_plus}, current_council_98=${currentCouncil98}, current_council_average=${currentCouncil?.council_average}, current_council_min=${currentCouncil?.min_council_score}, gemini_director_pass=${geminiDirectorAudit?.pass}, pro=${geminiDirectorAudit?.summary?.pro_runs ?? "unknown"}, flash=${geminiDirectorAudit?.summary?.flash_runs ?? "unknown"}, required=${geminiDirectorAudit?.summary?.passed_runs ?? "unknown"}/${geminiDirectorAudit?.summary?.required_runs ?? "unknown"}`,
  },
  {
    id: "OBJ-003",
    requirement: "CH01 첫 10분 반복, same-next, 보스 aftermath, 잠금 안내가 자동 증거로 닫혀 있다.",
    status:
      ["REQ-98-003", "REQ-98-004", "REQ-98-005", "REQ-98-006"].every(
        (id) => req(id)?.status === "proven",
      )
        ? "proven"
        : "missing_or_failed",
    evidence: ["REQ-98-003", "REQ-98-004", "REQ-98-005", "REQ-98-006"]
      .map((id) => `${id}:${req(id)?.status ?? "missing"}`)
      .join(", "),
  },
  {
    id: "OBJ-004",
    requirement: "release/mobile/audio 증거 경계가 자동 증거와 실제 GO 증거를 분리한다.",
    status:
      req("REQ-98-007")?.status === "proven" &&
      req("REQ-98-008")?.status === "proven" &&
      publicGates?.release_go_pass === false
        ? "proven"
        : "missing_or_failed",
    evidence: `REQ-98-007=${req("REQ-98-007")?.status}, REQ-98-008=${req("REQ-98-008")?.status}, release_go_pass=${publicGates?.release_go_pass}`,
  },
  {
    id: "OBJ-005",
    requirement: "최종 공개 테스트 GO와 /goals 완료는 실제 수동 증거와 수동 증거 후 98+ 재판정으로만 증명한다.",
    status: completionEvidence?.completion_proven === true ? "proven" : "pending_external",
    evidence: `completion_proven=${completionEvidence?.completion_proven}, goal_achieved=${goalAudit?.goal_achieved}, post_manual_98=${postManualAudit?.pass}`,
  },
];

const blockers = [
  manualBlocker(
    "MANUAL-001",
    "TTS 20-line 사람 청취 평균 90+ 및 critical defect 0",
    manualStatus,
    publicGates,
    `status=${manual001?.status ?? "missing"}, scored=${manual001?.evidence?.scored_rows ?? 0}/20, average=${manual001?.evidence?.score_average ?? "pending"}, critical=${manual001?.evidence?.critical_defect_count ?? "unknown"}`,
    "20개 라인 사람 청취 점수, 평균 90+, critical defect 0을 기록한다.",
  ),
  manualBlocker(
    "MANUAL-002",
    "TTS 재생성 후보 확정 또는 명시적 waiver",
    manualStatus,
    publicGates,
    `status=${manual002?.status ?? "missing"}`,
    "청취 결과에 따른 재생성 후보를 확정하거나 waiver와 결정권자를 기록한다.",
  ),
  manualBlocker(
    "MANUAL-003",
    "실제 모바일 390px 첫 3분 체감 및 audio unlock 증거",
    manualStatus,
    publicGates,
    `status=${manual003?.status ?? "missing"}, public_test_ready=${manualStatus?.public_test_ready}, decision=${manualStatus?.decision}`,
    "실제 기기 360-430px에서 첫 3분 90+, audio unlock pass, timestamp, screenshot/video SHA-256을 기록한다.",
  ),
  {
    id: "RELEASE-001",
    title: "수동 증거 이후 98+ 감독단/Gemini 상태",
    status: postManualAudit?.pass === true ? "resolved" : "pending_external",
    tracked: Boolean(gateById(publicGates, "RELEASE-001")),
    evidence: `pass=${postManualAudit?.pass}, manual_pass=${postManualAudit?.manual_pass}, gate_ready=${postManualAudit?.gate_ready}, errors=${postManualAudit?.errors?.length ?? "unknown"}`,
    required_action:
      postManualAudit?.pass === true
        ? "완료됨"
        : "실제 수동 증거 입력 후 모든 렌즈 98+ 상태를 생성하고 qa:part1:post-manual-98로 검증한다.",
    artifacts: [
      "docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json",
      "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
      "docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json",
      "docs/ops/PART1_POST_MANUAL_CLOSEOUT_RUNBOOK.md",
    ],
  },
  {
    id: "GOAL-001",
    title: "최종 completion evidence와 goal audit 완료",
    status:
      completionEvidence?.completion_proven === true && goalAudit?.goal_achieved === true
        ? "resolved"
        : "pending_external",
    tracked: Boolean(
      completionEvidence?.schema === "donggrol.part1.98_completion_evidence_audit.v1" &&
        goalAudit?.generated_at &&
        completionPath?.schema === "donggrol.part1.completion_path_audit.v1",
    ),
    evidence: `completion_proven=${completionEvidence?.completion_proven}, goal_achieved=${goalAudit?.goal_achieved}, completion_path=${completionPath?.overall_status}`,
    required_action:
      completionEvidence?.completion_proven === true && goalAudit?.goal_achieved === true
        ? "완료됨"
        : "MANUAL-001/002/003과 RELEASE-001이 닫힌 뒤 qa:part1:98-chain 및 qa:part1:completion-path를 재실행한다.",
    artifacts: [
      "docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json",
      "docs/ops/PART1_GOAL_COMPLETION_AUDIT.json",
      "docs/ops/PART1_COMPLETION_PATH_AUDIT.json",
      "docs/ops/PART1_POST_MANUAL_CLOSEOUT_RUNBOOK.md",
    ],
  },
];

const pendingBlockers = blockers.filter((item) => item.status !== "resolved");
const automaticObjectivePass = objectiveRequirements
  .filter((item) => item.id !== "OBJ-005")
  .every((item) => item.status === "proven");
const blockersTracked = blockers.every((item) => item.tracked === true);
const completionArtifactsProven = Boolean(completionEvidence?.completion_proven === true && goalAudit?.goal_achieved === true);
const completionProven = Boolean(completionArtifactsProven && pendingBlockers.length === 0);

const report = {
  schema: "donggrol.part1.goal_blocker_audit.v1",
  generated_at: new Date().toISOString(),
  audit_pass: automaticObjectivePass && blockersTracked,
  automatic_objective_pass: automaticObjectivePass,
  completion_artifacts_proven: completionArtifactsProven,
  completion_proven: completionProven,
  public_go_allowed: completionProven,
  pending_blocker_count: pendingBlockers.length,
  self_test_forged_completion_with_blockers: selfTestForgedCompletionWithBlockers,
  expected_rejected: selfTestForgedCompletionWithBlockers
    ? completionArtifactsProven && !completionProven && pendingBlockers.length > 0
    : undefined,
  objective_requirements: objectiveRequirements,
  blockers,
  source_artifacts: [
    "docs/ops/PART1_98_COMPLETION_EVIDENCE_AUDIT.json",
    "docs/ops/PART1_COMPLETION_PATH_AUDIT.json",
    "docs/ops/PART1_GOAL_COMPLETION_AUDIT.json",
    "docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json",
    "docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json",
    "docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json",
    "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json",
    "docs/ops/PART1_20YEAR_GAME_DIRECTOR_CURRENT_98_REVIEW.json",
    "docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json",
  ],
};

if (!selfTestForgedCompletionWithBlockers) {
  await mkdir(outDir, { recursive: true });
  await writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOut, markdown(report), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: report.audit_pass,
      automatic_objective_pass: report.automatic_objective_pass,
      completion_artifacts_proven: report.completion_artifacts_proven,
      completion_proven: report.completion_proven,
      pending_blockers: report.pending_blocker_count,
      blockers_tracked: blockersTracked,
      public_go_allowed: report.public_go_allowed,
      self_test_forged_completion_with_blockers: report.self_test_forged_completion_with_blockers,
      expected_rejected: report.expected_rejected,
      json: path.relative(root, jsonOut),
      markdown: path.relative(root, mdOut),
    },
    null,
    2,
  ),
);

if (selfTestForgedCompletionWithBlockers) {
  if (!report.expected_rejected || report.public_go_allowed || report.completion_proven) process.exitCode = 1;
} else if (!report.audit_pass) process.exitCode = 1;
