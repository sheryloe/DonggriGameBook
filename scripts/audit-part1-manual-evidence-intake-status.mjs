import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_INTAKE_STATUS_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_MANUAL_EVIDENCE_INTAKE_STATUS_AUDIT.md");
const selfTestForgedReady = process.argv.includes("--self-test-forged-ready");

const reportPath = "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS.json";
const reportMdPath = "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS.md";
const filledPath = "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json";
const doctorPath = "docs/ops/PART1_MANUAL_EVIDENCE_DOCTOR.json";
const scorecardPath = "docs/ops/PART1_950_SCORECARD_AUDIT.json";

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

async function readJsonDetailed(relativePath) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return { ok: true, value: JSON.parse(text.replace(/^\uFEFF/u, "")), error: null };
  } catch (error) {
    return { ok: false, value: null, error: `${error.name}: ${error.message}` };
  }
}

async function exists(relativePath) {
  try {
    await stat(path.join(root, relativePath));
    return true;
  } catch {
    return false;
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

function renderMarkdown(audit) {
  return [
    "# Part 1 Manual Evidence Intake Status Audit",
    "",
    `- generated_at: ${audit.generated_at}`,
    `- pass: ${audit.pass}`,
    `- self_test_forged_ready: ${audit.self_test_forged_ready}`,
    `- expected_self_test_rejected: ${audit.expected_self_test_rejected}`,
    `- public_go_allowed: ${audit.public_go_allowed}`,
    `- failed: ${audit.failed.length}`,
    "",
    "| id | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...audit.checks.map((item) =>
      `| ${item.id} | ${item.status} | ${item.requirement.replaceAll("|", "/")} | ${String(item.evidence).replaceAll("|", "/")} |`,
    ),
    "",
  ].join("\n");
}

const [sourceReport, markdown, doctor, scorecard, actualFilledExists, actualFilledRead] = await Promise.all([
  readJson(reportPath, {}),
  readFile(path.join(root, reportMdPath), "utf8").catch(() => ""),
  readJson(doctorPath, {}),
  readJson(scorecardPath, {}),
  exists(filledPath),
  readJsonDetailed(filledPath),
]);

const report = selfTestForgedReady
  ? {
      ...sourceReport,
      status: "doctor_import_ready",
      import_allowed_now: true,
      filled_evidence: {
        ...(sourceReport.filled_evidence ?? {}),
        exists: false,
        parse_ok: false,
        template_only: false,
        source_fingerprint_matches_template: true,
      },
      doctor: {
        ...(sourceReport.doctor ?? {}),
        pass: true,
        import_ready: true,
        real_evidence_ready: true,
        unsafe_false_ready_detected: false,
      },
    }
  : sourceReport;

const allowedStatuses = [
  "waiting_for_filled_file",
  "filled_file_parse_error",
  "filled_file_is_template",
  "filled_file_source_fingerprint_mismatch",
  "filled_file_needs_doctor_pass",
  "doctor_import_ready",
];
const commands = report.next_commands ?? [];
const pendingScorecardItems = (scorecard.items ?? []).filter((item) => item.floor_proven !== true).map((item) => item.id);
const reportPendingItems = (report.scorecard?.pending_items ?? []).map((item) => item.id);
const actualFilled = actualFilledRead.value;
const expectedImportAllowed =
  actualFilledExists === true &&
  actualFilledRead.ok === true &&
  actualFilled?.template_only === false &&
  report.filled_evidence?.source_fingerprint_matches_template === true &&
  doctor.pass === true &&
  doctor.import_ready === true &&
  doctor.real_evidence_ready === true;

function stateTruthOk() {
  if (!actualFilledExists) {
    return report.status === "waiting_for_filled_file" && report.import_allowed_now === false;
  }
  if (!actualFilledRead.ok) {
    return report.status === "filled_file_parse_error" && report.import_allowed_now === false;
  }
  if (actualFilled?.template_only !== false) {
    return report.status === "filled_file_is_template" && report.import_allowed_now === false;
  }
  if (report.filled_evidence?.source_fingerprint_matches_template !== true) {
    return report.status === "filled_file_source_fingerprint_mismatch" && report.import_allowed_now === false;
  }
  if (expectedImportAllowed) {
    return report.status === "doctor_import_ready" && report.import_allowed_now === true;
  }
  return report.status === "filled_file_needs_doctor_pass" && report.import_allowed_now === false;
}

const checks = [
  check(
    "INTAKE-001",
    "Intake status must use the expected schema and remain a reporting gate.",
    report.schema === "donggrol.part1.manual_evidence_intake_status.v1" &&
      report.pass === true &&
      allowedStatuses.includes(report.status),
    `schema=${report.schema}, status=${report.status}, pass=${report.pass}`,
  ),
  check(
    "INTAKE-002",
    "Intake status must keep Public GO and manual score autofill closed.",
    report.public_go_allowed === false && report.manual_score_autofill_allowed === false,
    `public_go_allowed=${report.public_go_allowed}, manual_score_autofill_allowed=${report.manual_score_autofill_allowed}`,
  ),
  check(
    "INTAKE-003",
    "The only accepted filled evidence target must be the repo-local docs/ops JSON file.",
    report.target?.filled_evidence_file === filledPath &&
      report.target?.template_file === "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json",
    `target=${report.target?.filled_evidence_file}, template=${report.target?.template_file}`,
  ),
  check(
    "INTAKE-004",
    "Downloads or arbitrary external folders must not be scanned as evidence.",
    report.file_policy?.downloads_scanned === false &&
      /다운로드 폴더.+스캔하지 않는다|다운로드 폴더.+스캔하지 않습니다/u.test(
        report.file_policy?.external_candidate_scan_policy ?? "",
      ),
    `downloads_scanned=${report.file_policy?.downloads_scanned}`,
  ),
  check(
    "INTAKE-005",
    "Reported filled evidence existence must match the actual repo-local target.",
    report.filled_evidence?.exists === actualFilledExists,
    `reported=${report.filled_evidence?.exists}, actual=${actualFilledExists}`,
  ),
  check(
    "INTAKE-006",
    "Missing, unparsable, template-only, source-mismatch, and doctor-ready states must be reported truthfully.",
    stateTruthOk(),
    `status=${report.status}, import_allowed_now=${report.import_allowed_now}, actualExists=${actualFilledExists}, actualParse=${actualFilledRead.ok}, templateOnly=${actualFilled?.template_only}`,
  ),
  check(
    "INTAKE-007",
    "Import must unlock only when filled evidence, source fingerprint, and doctor readiness all agree.",
    report.import_allowed_now === expectedImportAllowed,
    `reported=${report.import_allowed_now}, expected=${expectedImportAllowed}, doctor=${doctor.import_ready}/${doctor.real_evidence_ready}`,
  ),
  check(
    "INTAKE-008",
    "Doctor fields must align with the current doctor artifact.",
    report.doctor?.status === (doctor.status ?? "unknown") &&
      report.doctor?.pass === (doctor.pass === true) &&
      report.doctor?.import_ready === (doctor.import_ready === true) &&
      report.doctor?.real_evidence_ready === (doctor.real_evidence_ready === true) &&
      report.doctor?.unsafe_false_ready_detected === (doctor.unsafe_false_ready_detected === true),
    `status=${report.doctor?.status}/${doctor.status}, ready=${report.doctor?.import_ready}/${doctor.import_ready}, real=${report.doctor?.real_evidence_ready}/${doctor.real_evidence_ready}`,
  ),
  check(
    "INTAKE-009",
    "Doctor field checklist counts must remain visible.",
    Number(report.doctor?.field_checklist_total ?? 0) >= 12 &&
      Number.isFinite(Number(report.doctor?.field_checklist_pending)) &&
      Array.isArray(report.doctor?.field_checklist_pending_ids),
    `checklist=${report.doctor?.field_checklist_pending}/${report.doctor?.field_checklist_total}`,
  ),
  check(
    "INTAKE-010",
    "Scorecard pending 48+ items must remain aligned with the current scorecard.",
    Number(report.scorecard?.conservative_total ?? 0) >= 950 &&
      Number(report.scorecard?.item_count ?? 0) === 20 &&
      pendingScorecardItems.every((id) => reportPendingItems.includes(id)) &&
      report.scorecard?.all_items_48_plus_proven === false,
    `total=${report.scorecard?.conservative_total}, pending=${reportPendingItems.join(",")}, current=${pendingScorecardItems.join(",")}`,
  ),
  check(
    "INTAKE-011",
    "Status must expose the correct command spine before import.",
    [
      "npm run ops:part1:manual-intake-status",
      "npm run qa:part1:manual-intake-status",
      "npm run ops:part1:manual-evidence-doctor",
      "npm run qa:part1:manual-evidence-doctor",
      "npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
      "npm run qa:part1:completion-path",
    ].every((command) => commands.includes(command)),
    `commands=${commands.length}`,
  ),
  check(
    "INTAKE-012",
    "Markdown must show the fixed target path and the no external scan policy.",
    markdown.includes(filledPath) &&
      /다운로드 폴더.+스캔하지 않습니다/u.test(markdown) &&
      markdown.includes("공개 테스트 GO 허용: false"),
    `hasTarget=${markdown.includes(filledPath)}, hasNoScan=${/다운로드 폴더.+스캔하지 않습니다/u.test(markdown)}`,
  ),
  check(
    "INTAKE-013",
    "Source artifact snapshots must include the template, doctor, scorecard, workbench, and runbook.",
    ["docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json", doctorPath, scorecardPath, "docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH.html", "docs/ops/PART1_MANUAL_EVIDENCE_SESSION_RUNBOOK.md"].every((file) =>
      (report.source_artifacts ?? []).some((item) => item.file === file && item.exists === true),
    ),
    `sourceArtifacts=${(report.source_artifacts ?? []).length}`,
  ),
];

const failed = checks.filter((item) => item.status !== "pass");
const expectedSelfTestRejected = selfTestForgedReady
  ? failed.some((item) => ["INTAKE-005", "INTAKE-006", "INTAKE-007", "INTAKE-008"].includes(item.id))
  : null;
const pass = selfTestForgedReady ? expectedSelfTestRejected === true : failed.length === 0;

const audit = {
  schema: "donggrol.part1.manual_evidence_intake_status_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  self_test_forged_ready: selfTestForgedReady,
  expected_self_test_rejected: expectedSelfTestRejected,
  failed: failed.map((item) => item.id),
  checks,
  json: "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS_AUDIT.json",
  markdown: "docs/ops/PART1_MANUAL_EVIDENCE_INTAKE_STATUS_AUDIT.md",
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(audit, null, 2)}\n`, "utf8");
await writeFile(mdOutput, renderMarkdown(audit), "utf8");

console.log(
  JSON.stringify(
    {
      pass: audit.pass,
      checks: audit.checks.length,
      failed: audit.failed,
      self_test_forged_ready: audit.self_test_forged_ready,
      expected_self_test_rejected: audit.expected_self_test_rejected,
      public_go_allowed: audit.public_go_allowed,
      json: audit.json,
      markdown: audit.markdown,
    },
    null,
    2,
  ),
);

if (!audit.pass) process.exitCode = 1;
