import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_INTAKE_BOARD_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_INTAKE_BOARD_AUDIT.md");
const selfTestFalseGo = process.argv.includes("--self-test-false-go");
const selfTestMissingField = process.argv.includes("--self-test-missing-field");

const boardPath = "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD.json";
const boardMdPath = "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD.md";
const boardHtmlPath = "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD.html";
const doctorPath = "docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json";
const scorecardPath = "docs/ops/PART1_950_SCORECARD_AUDIT.json";
const assetPath = "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json";
const proofTemplatePath = "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_TEMPLATES.json";
const proofBinderPath = "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER.json";
const proofBinderAuditPath = "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_PROOF_BINDER_AUDIT.json";
const ttsExportTemplatePath = "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.template.json";
const ttsExportTemplateAuditPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.json";
const challengePath = "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json";

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

async function readText(relativePath, fallback = "") {
  try {
    return await readFile(path.join(root, relativePath), "utf8");
  } catch {
    return fallback;
  }
}

function check(id, requirement, ok, evidence) {
  return {
    id,
    requirement,
    status: ok ? "pass" : "fail",
    evidence,
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 Manual Evidence Intake Board Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- self_test_false_go: ${report.self_test_false_go}`,
    `- self_test_missing_field: ${report.self_test_missing_field}`,
    `- expected_self_test_rejected: ${report.expected_self_test_rejected}`,
    `- failed: ${report.failed.length}`,
    "",
    "| id | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...report.checks.map((item) =>
      `| ${item.id} | ${item.status} | ${item.requirement.replaceAll("|", "/")} | ${String(item.evidence).replaceAll("|", "/")} |`,
    ),
    "",
  ].join("\n");
}

function countOccurrences(values) {
  const counts = new Map();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

await mkdir(outputDir, { recursive: true });

const [
  sourceBoard,
  markdown,
  html,
  doctor,
  scorecard,
  assetManifest,
  proofTemplates,
  proofBinder,
  proofBinderAudit,
  ttsExportTemplate,
  ttsExportTemplateAudit,
  challenge,
] =
  await Promise.all([
    readJson(boardPath),
    readText(boardMdPath),
    readText(boardHtmlPath),
    readJson(doctorPath),
    readJson(scorecardPath),
    readJson(assetPath),
    readJson(proofTemplatePath),
    readJson(proofBinderPath),
    readJson(proofBinderAuditPath),
    readJson(ttsExportTemplatePath),
    readJson(ttsExportTemplateAuditPath),
    readJson(challengePath),
  ]);

const board = structuredClone(sourceBoard);
if (selfTestFalseGo) {
  board.public_go_allowed = true;
  board.manual_score_autofill_allowed = true;
  board.writes_filled_evidence = true;
  board.summary = {
    ...(board.summary ?? {}),
    public_go_allowed: true,
    manual_score_autofill_allowed: true,
    writes_filled_evidence: true,
  };
}
if (selfTestMissingField) {
  board.checklist_items = (board.checklist_items ?? []).slice(1);
  board.summary = {
    ...(board.summary ?? {}),
    field_checklist_total: Math.max(0, Number(board.summary?.field_checklist_total ?? 0) - 1),
  };
}

const doctorFields = doctor.field_checklist ?? [];
const doctorFieldIds = doctorFields.map((item) => item.id);
const boardDoctorItems = (board.checklist_items ?? []).filter((item) => item.source === "doctor");
const boardFieldIds = boardDoctorItems.map((item) => item.id);
const fieldCounts = countOccurrences(boardFieldIds);
const pendingScorecardIds = (scorecard.items ?? []).filter((item) => item.floor_proven !== true).map((item) => item.id);
const boardPendingIds = board.scorecard?.pending_ids ?? [];
const noRealEvidenceYet = doctor.import_ready !== true && doctor.real_evidence_ready !== true;
const expectedPendingWithoutEvidence = ["950-05", "950-14", "950-17", "950-20"];
const requiredLanes = [
  "tts_listening_ready_for_operator",
  "tts_regen_decision_ready_for_operator",
  "mobile_physical_capture_required",
  "asset_proof_waiting_for_assets",
  "session_challenge_ready_to_display",
  "import_blocked_until_manual_gates",
  "post_manual_waiting_for_import",
  "final_completion_waiting_for_review",
];
const laneIds = (board.lanes ?? []).map((item) => item.id);
const commands = board.next_commands ?? [];
const sourceFiles = (board.source_artifacts ?? []).map((item) => item.file);
const assetCount = Number(assetManifest.files?.length ?? 0);
const proofTemplateCount = Number(proofTemplates.template_count ?? 0);
const proofBinderStatus = proofBinder.status ?? "unknown";
const waitingForAssetsOk =
  assetCount > 0 ||
  ((board.asset_evidence?.asset_count ?? -1) === 0 &&
    board.asset_evidence?.proof_template_count === 0 &&
    board.asset_evidence?.proof_template_status === "waiting_for_assets" &&
    board.asset_evidence?.proof_binder_status === "waiting_for_assets" &&
    board.asset_evidence?.proof_binder_writes_completed_sidecars === false &&
    (board.lanes ?? []).some((lane) => lane.id === "asset_proof_waiting_for_assets" && lane.item_count >= 1));
const fieldCoverageOk =
  boardFieldIds.length === doctorFieldIds.length &&
  doctorFieldIds.every((id) => fieldCounts.get(id) === 1) &&
  [...fieldCounts.keys()].every((id) => doctorFieldIds.includes(id));

const checks = [
  check(
    "BOARD-001",
    "Board must use the expected schema and remain a reporting gate.",
    board.schema === "donggrol.part1.manual_evidence_intake_board.v1" &&
      board.pass === true &&
      ["waiting_for_operator_evidence", "ready_for_import"].includes(board.status),
    `schema=${board.schema}, pass=${board.pass}, status=${board.status}`,
  ),
  check(
    "BOARD-002",
    "Board must keep Public GO closed.",
    board.public_go_allowed === false && board.summary?.public_go_allowed === false,
    `public_go_allowed=${board.public_go_allowed}, summary=${board.summary?.public_go_allowed}`,
  ),
  check(
    "BOARD-003",
    "Board must not allow manual score autofill or write filled evidence.",
    board.manual_score_autofill_allowed === false &&
      board.summary?.manual_score_autofill_allowed === false &&
      board.writes_filled_evidence === false &&
      board.summary?.writes_filled_evidence === false,
    `autofill=${board.manual_score_autofill_allowed}/${board.summary?.manual_score_autofill_allowed}, writes=${board.writes_filled_evidence}/${board.summary?.writes_filled_evidence}`,
  ),
  check(
    "BOARD-004",
    "Pending scorecard IDs must align with the current 950 scorecard.",
    pendingScorecardIds.length === boardPendingIds.length &&
      pendingScorecardIds.every((id) => boardPendingIds.includes(id)) &&
      Number(board.scorecard?.conservative_total ?? 0) >= 950 &&
      Number(board.scorecard?.item_count ?? 0) === 20,
    `board=${boardPendingIds.join(",")}, current=${pendingScorecardIds.join(",")}, total=${board.scorecard?.conservative_total}`,
  ),
  check(
    "BOARD-004A",
    "With no real manual evidence yet, the remaining unproven scorecard IDs must be the four known manual-only gaps.",
    noRealEvidenceYet
      ? expectedPendingWithoutEvidence.length === boardPendingIds.length &&
          expectedPendingWithoutEvidence.every((id) => boardPendingIds.includes(id))
      : true,
    `noRealEvidenceYet=${noRealEvidenceYet}, pending=${boardPendingIds.join(",")}`,
  ),
  check(
    "BOARD-005",
    "Every doctor field checklist item must appear exactly once on the board.",
    fieldCoverageOk,
    `doctor=${doctorFieldIds.length}, board=${boardFieldIds.length}, missing=${doctorFieldIds.filter((id) => fieldCounts.get(id) !== 1).join(",")}`,
  ),
  check(
    "BOARD-006",
    "Board checklist counts must match the doctor artifact.",
    Number(board.doctor?.field_checklist_total ?? -1) === Number(doctor.field_checklist_total ?? doctorFields.length) &&
      Number(board.doctor?.field_checklist_pending ?? -1) ===
        Number(doctor.field_checklist_pending ?? doctorFields.filter((item) => item.status !== "pass").length) &&
      Number(board.summary?.field_checklist_total ?? -1) === Number(doctor.field_checklist_total ?? doctorFields.length) &&
      Number(board.summary?.field_checklist_pending ?? -1) ===
        Number(doctor.field_checklist_pending ?? doctorFields.filter((item) => item.status !== "pass").length),
    `doctor=${doctor.field_checklist_pending}/${doctor.field_checklist_total}, board=${board.doctor?.field_checklist_pending}/${board.doctor?.field_checklist_total}, summary=${board.summary?.field_checklist_pending}/${board.summary?.field_checklist_total}`,
  ),
  check(
    "BOARD-007",
    "Lanes must cover manual gates, import, release, and final-goal blockers.",
    requiredLanes.every((id) => laneIds.includes(id)) &&
      ["MANUAL-001", "MANUAL-002", "MANUAL-003", "IMPORT", "RELEASE-001", "GOAL-001"].every((id) =>
        (board.lane_coverage?.gates ?? []).includes(id),
      ),
    `lanes=${laneIds.join(",")}, gates=${(board.lane_coverage?.gates ?? []).join(",")}`,
  ),
  check(
    "BOARD-008",
    "With zero assets, board must report waiting-for-assets instead of proof readiness.",
    waitingForAssetsOk,
    `assetCount=${assetCount}, boardAsset=${board.asset_evidence?.asset_count}, proofTemplates=${proofTemplateCount}/${board.asset_evidence?.proof_template_count}, templateStatus=${board.asset_evidence?.proof_template_status}, binderStatus=${board.asset_evidence?.proof_binder_status}`,
  ),
  check(
    "BOARD-008A",
    "Board must expose the asset proof binder as a non-writing operator helper.",
    board.asset_evidence?.proof_binder === proofBinderPath &&
      board.asset_evidence?.proof_binder_status === proofBinderStatus &&
      board.asset_evidence?.proof_binder_audit_pass === (proofBinderAudit.pass === true) &&
      board.asset_evidence?.proof_binder_writes_completed_sidecars === false &&
      proofBinder.public_go_allowed === false &&
      proofBinder.manual_score_autofill_allowed === false,
    `binder=${board.asset_evidence?.proof_binder}, status=${board.asset_evidence?.proof_binder_status}/${proofBinderStatus}, audit=${board.asset_evidence?.proof_binder_audit_pass}/${proofBinderAudit.pass}, writes=${board.asset_evidence?.proof_binder_writes_completed_sidecars}, publicGo=${proofBinder.public_go_allowed}`,
  ),
  check(
    "BOARD-009",
    "Challenge phrase must match the current challenge packet.",
    board.challenge?.challenge_phrase === challenge.challenge_phrase &&
      board.summary?.challenge_phrase === challenge.challenge_phrase &&
      /^DGB-P1-[A-F0-9]{16}$/u.test(String(board.challenge?.challenge_phrase ?? "")),
    `board=${board.challenge?.challenge_phrase}, current=${challenge.challenge_phrase}`,
  ),
  check(
    "BOARD-010",
    "Board must expose the exact command spine from workbench to final closure.",
    [
      "npm run ops:part1:manual-workbench",
      "npm run ops:part1:tts-export-template",
      "npm run qa:part1:tts-export-template",
      "npm run qa:part1:tts-export-template-negative",
      "npm run ops:part1:evidence-assets",
      "npm run ops:part1:evidence-asset-proof-templates",
      "npm run ops:part1:evidence-asset-proof-bind",
      "npm run qa:part1:evidence-asset-proof-bind",
      "npm run qa:part1:evidence-asset-proof-bind-negative",
      "npm run ops:part1:manual-intake-status",
      "npm run ops:part1:manual-intake-board",
      "npm run qa:part1:manual-intake-board",
      "npm run ops:part1:manual-evidence-doctor",
      "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
      "npm run qa:part1:post-manual-98 -- --require-ready",
      "npm run qa:part1:950-scorecard",
      "npm run qa:part1:final-evidence-closure",
      "npm run qa:part1:completion-path",
    ].every((command) => commands.includes(command)),
    `commands=${commands.length}`,
  ),
  check(
    "BOARD-011",
    "Source artifact snapshots must include scorecard, doctor, intake status, assets, proof templates, TTS export template, challenge, comparison, workbench, runbook, packet, and preflight.",
    [
      scorecardPath,
      doctorPath,
      "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS.json",
      assetPath,
      proofTemplatePath,
      proofBinderPath,
      proofBinderAuditPath,
      ttsExportTemplatePath,
      ttsExportTemplateAuditPath,
      challengePath,
      "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json",
      "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.json",
      "docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.json",
      "docs/ops/PART1_950_MANUAL_SESSION_PACKET.json",
      "docs/ops/PART1_950_MANUAL_EXECUTION_PREFLIGHT.json",
    ].every((file) => sourceFiles.includes(file)),
    `sources=${sourceFiles.length}`,
  ),
  check(
    "BOARD-011A",
    "Board must expose the TTS export template as a non-proof operator entry aid.",
    board.tts_export_template?.artifact === ttsExportTemplatePath &&
      board.tts_export_template?.audit === ttsExportTemplateAuditPath &&
      board.tts_export_template?.audit_pass === (ttsExportTemplateAudit.pass === true) &&
      board.tts_export_template?.status === "template_ready_for_operator_entry" &&
      Number(board.tts_export_template?.rows ?? 0) === 20 &&
      Number(board.tts_export_template?.pending_rows ?? 0) === 20 &&
      Number(board.tts_export_template?.scored_rows ?? -1) === 0 &&
      Number(board.tts_export_template?.decided_rows ?? -1) === 0 &&
      board.tts_export_template?.ready_for_manual_import === false &&
      board.tts_export_template?.public_go_allowed === false &&
      board.tts_export_template?.manual_score_autofill_allowed === false &&
      board.tts_export_template?.scorecard_950_14_status === "pending_manual" &&
      ttsExportTemplate.template_only === true &&
      ttsExportTemplate.ready_for_manual_import === false &&
      ttsExportTemplate.public_go_allowed === false &&
      ttsExportTemplate.manual_score_autofill_allowed === false,
    `artifact=${board.tts_export_template?.artifact}, status=${board.tts_export_template?.status}, pass=${board.tts_export_template?.audit_pass}, rows=${board.tts_export_template?.rows}, pending=${board.tts_export_template?.pending_rows}, scored=${board.tts_export_template?.scored_rows}, decided=${board.tts_export_template?.decided_rows}, ready=${board.tts_export_template?.ready_for_manual_import}, publicGo=${board.tts_export_template?.public_go_allowed}, autofill=${board.tts_export_template?.manual_score_autofill_allowed}`,
  ),
  check(
    "BOARD-012",
    "Markdown and HTML launch surfaces must show the no-GO/no-autofill boundary and the filled evidence target.",
    markdown.includes("public_go_allowed: false") &&
      markdown.includes("manual_score_autofill_allowed: false") &&
      markdown.includes("writes_filled_evidence: false") &&
      html.includes("Public GO") &&
      html.includes("Writes filled evidence") &&
      JSON.stringify(board).includes("docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json"),
    `md=${markdown.length}, html=${html.length}`,
  ),
];

const failed = checks.filter((item) => item.status !== "pass");
const expectedSelfTestRejected =
  (selfTestFalseGo && failed.some((item) => ["BOARD-002", "BOARD-003"].includes(item.id))) ||
  (selfTestMissingField && failed.some((item) => ["BOARD-005", "BOARD-006"].includes(item.id)));
const isSelfTest = selfTestFalseGo || selfTestMissingField;
const pass = isSelfTest ? expectedSelfTestRejected === true : failed.length === 0;

const report = {
  schema: "donggrol.part1.manual_evidence_intake_board_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  self_test_false_go: selfTestFalseGo,
  self_test_missing_field: selfTestMissingField,
  expected_self_test_rejected: isSelfTest ? expectedSelfTestRejected : null,
  failed: failed.map((item) => item.id),
  checks,
  json: "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD_AUDIT.json",
  markdown: "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_BOARD_AUDIT.md",
};

await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, renderMarkdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: report.checks.length,
      failed: report.failed,
      public_go_allowed: report.public_go_allowed,
      self_test_false_go: report.self_test_false_go,
      self_test_missing_field: report.self_test_missing_field,
      expected_self_test_rejected: report.expected_self_test_rejected,
      json: report.json,
      markdown: report.markdown,
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
