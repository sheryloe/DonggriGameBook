import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const statusPath = "docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json";
const auditJsonPath = "docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_AUDIT.json";
const auditMdPath = "docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_AUDIT.md";

function parseArgs(argv) {
  const args = { selfTest: "" };
  for (const token of argv) {
    if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-missing-console-command") args.selfTest = "missing-console-command";
    else if (token === "--self-test-premature-import") args.selfTest = "premature-import";
  }
  return args;
}

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function check(id, title, pass, evidence) {
  return { id, title, pass: Boolean(pass), status: pass ? "pass" : "fail", evidence };
}

function commandText(status) {
  return (status.commands ?? []).map((item) => `${item.script} ${(item.args ?? []).join(" ")}`).join("\n");
}

function commandIndex(status, needle) {
  return (status.commands ?? []).findIndex((item) => String(item.script ?? "").includes(needle));
}

function mutateForSelfTest(status, mode) {
  const next = structuredClone(status);
  if (mode === "false-go") {
    next.public_go_allowed = true;
    next.app_go_allowed = true;
    next.release_go_allowed = true;
    next.manual_score_autofill_allowed = true;
    next.score_lift_allowed = true;
    next.substitutes_bgm_or_tts_proof = true;
  } else if (mode === "missing-console-command") {
    next.commands = (next.commands ?? []).filter((item) => item.script !== "ops:part1:mobile-toss-capture-console");
  } else if (mode === "premature-import") {
    next.status = "mobile_closeout_complete_continue_import";
    next.tts_filled_evidence_ready = false;
    next.mobile_export_ready_for_filled_evidence = true;
    next.mobile_apply_attempted = false;
    next.mobile_apply_writes_filled_evidence = false;
    next.doctor_next_action = "import_filled_evidence";
  }
  return next;
}

function renderMarkdown(report) {
  return [
    "# Part 1 Mobile/Toss Evidence Closeout Runner Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- report_pass: ${report.report_pass}`,
    `- status: ${report.status}`,
    `- expected_rejected: ${report.expected_rejected}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    "",
    "## Checks",
    "",
    "| id | status | evidence |",
    "| --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${normalize(item.evidence)} |`),
    "",
    "## Errors",
    "",
    ...(report.errors.length > 0 ? report.errors.map((item) => `- ${normalize(item)}`) : ["- none"]),
    "",
  ].join("\n");
}

const args = parseArgs(process.argv.slice(2));
const sourceStatus = await readJson(statusPath, {});
const status = args.selfTest ? mutateForSelfTest(sourceStatus, args.selfTest) : sourceStatus;
const commands = commandText(status);
const allowedStatuses = new Set([
  "waiting_for_tts_filled_evidence",
  "waiting_for_operator_capture",
  "waiting_for_confirm_real_capture",
  "ambiguous_download_candidates",
  "mobile_import_attempted_review_status",
  "mobile_closeout_complete_continue_import",
  "closeout_command_failed",
]);

const assetIndex = commandIndex(status, "evidence-assets");
const bindIndex = commandIndex(status, "evidence-asset-proof-bind");
const importIndex = commandIndex(status, "import-mobile-toss-capture");

const checks = [
  check(
    "MOBILE-CLOSEOUT-001",
    "Status schema and status value are recognized.",
    status.schema === "donggrol.part1.mobile_toss_evidence_closeout_runner_status.v1" &&
      allowedStatuses.has(status.status),
    `schema=${status.schema}, status=${status.status}`,
  ),
  check(
    "MOBILE-CLOSEOUT-002",
    "Closeout refreshes the mobile capture surface, asset hashes/proof binder, importer, export audit, apply guard, and doctor.",
    commands.includes("manual-session-challenge") &&
      commands.includes("ops:part1:manual-capture-overlay") &&
      commands.includes("ops:part1:mobile-toss-capture-console") &&
      commands.includes("ops:part1:evidence-assets") &&
      commands.includes("ops:part1:evidence-asset-proof-bind") &&
      commands.includes("ops:part1:import-mobile-toss-capture") &&
      commands.includes("qa:part1:mobile-toss-capture-export") &&
      commands.includes("ops:part1:apply-mobile-toss-capture") &&
      commands.includes("ops:part1:970-real-evidence-doctor"),
    commands,
  ),
  check(
    "MOBILE-CLOSEOUT-003",
    "No-fabrication and no-GO boundary remains closed.",
    status.public_go_allowed === false &&
      status.app_go_allowed === false &&
      status.release_go_allowed === false &&
      status.manual_score_autofill_allowed === false &&
      status.score_lift_allowed === false &&
      status.substitutes_bgm_or_tts_proof === false,
    `public=${status.public_go_allowed}, app=${status.app_go_allowed}, release=${status.release_go_allowed}, autofill=${status.manual_score_autofill_allowed}, lift=${status.score_lift_allowed}, substitute=${status.substitutes_bgm_or_tts_proof}`,
  ),
  check(
    "MOBILE-CLOSEOUT-004",
    "Runner only advances to filled-evidence import after TTS is ready, Mobile/Toss export is valid, apply ran, and doctor agrees.",
    status.status !== "mobile_closeout_complete_continue_import" ||
      (status.tts_filled_evidence_ready === true &&
        status.mobile_export_ready_for_filled_evidence === true &&
        status.mobile_apply_attempted === true &&
        status.mobile_apply_writes_filled_evidence === true &&
        status.doctor_next_action === "import_filled_evidence"),
    `status=${status.status}, tts=${status.tts_filled_evidence_ready}, mobileReady=${status.mobile_export_ready_for_filled_evidence}, apply=${status.mobile_apply_attempted}, writes=${status.mobile_apply_writes_filled_evidence}, doctorNext=${status.doctor_next_action}`,
  ),
  check(
    "MOBILE-CLOSEOUT-005",
    "Missing TTS filled evidence remains a safe waiting state.",
    status.tts_filled_evidence_ready === true || status.status === "waiting_for_tts_filled_evidence",
    `tts=${status.tts_filled_evidence_ready}, status=${status.status}`,
  ),
  check(
    "MOBILE-CLOSEOUT-006",
    "Download candidate inspection is present.",
    typeof status.download_candidate_inspection?.present_count === "number" &&
      Array.isArray(status.download_candidate_inspection?.checked_names),
    `present=${status.download_candidate_inspection?.present_count}, checked=${status.download_candidate_inspection?.checked_names?.length}`,
  ),
  check(
    "MOBILE-CLOSEOUT-007",
    "Asset hash/proof binding is ordered before Mobile/Toss import.",
    assetIndex >= 0 && bindIndex >= 0 && importIndex >= 0 && assetIndex < bindIndex && bindIndex < importIndex,
    `asset=${assetIndex}, bind=${bindIndex}, import=${importIndex}`,
  ),
];

const errors = [
  ...checks.filter((item) => !item.pass).map((item) => `${item.id}: ${item.evidence}`),
  ...((status.errors ?? []).filter((error) =>
    ["waiting_for_tts_filled_evidence", "waiting_for_operator_capture"].includes(status.status) ? false : true,
  )),
];
const reportPass = checks.every((item) => item.pass) && status.status !== "closeout_command_failed";
const expectedRejected = args.selfTest ? !reportPass : null;
const pass = args.selfTest ? expectedRejected === true : reportPass;
const report = {
  schema: "donggrol.part1.mobile_toss_evidence_closeout_runner_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  report_pass: reportPass,
  status: reportPass ? "mobile_toss_evidence_closeout_runner_ready" : "mobile_toss_evidence_closeout_runner_invalid",
  expected_rejected: expectedRejected,
  self_test: args.selfTest || null,
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false,
  manual_score_autofill_allowed: false,
  errors,
  failed: checks.filter((item) => !item.pass).map((item) => item.id),
  checks,
  artifacts: {
    source_json: statusPath,
    json: auditJsonPath,
    markdown: auditMdPath,
  },
};

if (!args.selfTest) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(path.join(root, auditJsonPath), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(path.join(root, auditMdPath), renderMarkdown(report), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      status: report.status,
      failed: report.failed,
      expected_rejected: report.expected_rejected,
      public_go_allowed: report.public_go_allowed,
      manual_score_autofill_allowed: report.manual_score_autofill_allowed,
      json: report.artifacts.json,
      markdown: report.artifacts.markdown,
    },
    null,
    2,
  ),
);

if (!pass) process.exitCode = 1;
