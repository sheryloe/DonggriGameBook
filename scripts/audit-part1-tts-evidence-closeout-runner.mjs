import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const statusPath = "docs/ops/PART1_TTS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json";
const auditJsonPath = "docs/ops/PART1_TTS_EVIDENCE_CLOSEOUT_RUNNER_AUDIT.json";
const auditMdPath = "docs/ops/PART1_TTS_EVIDENCE_CLOSEOUT_RUNNER_AUDIT.md";

function parseArgs(argv) {
  const args = { selfTest: "" };
  for (const token of argv) {
    if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-missing-console-command") args.selfTest = "missing-console-command";
    else if (token === "--self-test-premature-mobile") args.selfTest = "premature-mobile";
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

function mutateForSelfTest(status, mode) {
  const next = structuredClone(status);
  if (mode === "false-go") {
    next.public_go_allowed = true;
    next.app_go_allowed = true;
    next.release_go_allowed = true;
    next.manual_score_autofill_allowed = true;
    next.score_lift_allowed = true;
    next.substitutes_mobile_or_bgm_proof = true;
  } else if (mode === "missing-console-command") {
    next.commands = (next.commands ?? []).filter((item) => item.script !== "ops:part1:tts-listening-console");
  } else if (mode === "premature-mobile") {
    next.status = "tts_closeout_complete_continue_mobile";
    next.bgm_context_ready = false;
    next.tts_export_ready_for_apply = false;
    next.tts_apply_attempted = false;
    next.doctor_next_action = "create_mobile_toss_export";
  }
  return next;
}

function renderMarkdown(report) {
  return [
    "# Part 1 TTS Evidence Closeout Runner Audit",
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
  "waiting_for_bgm_context",
  "waiting_for_operator_download",
  "waiting_for_confirm_real_listening",
  "ambiguous_download_candidates",
  "tts_import_attempted_review_status",
  "tts_closeout_complete_continue_mobile",
  "closeout_command_failed",
]);

const checks = [
  check(
    "TTS-CLOSEOUT-001",
    "Status schema and status value are recognized.",
    status.schema === "donggrol.part1.tts_evidence_closeout_runner_status.v1" && allowedStatuses.has(status.status),
    `schema=${status.schema}, status=${status.status}`,
  ),
  check(
    "TTS-CLOSEOUT-002",
    "Closeout refreshes the TTS listening console, importer, export audit, and doctor.",
    commands.includes("ops:part1:tts-listening-console") &&
      commands.includes("qa:part1:tts-listening-console") &&
      commands.includes("ops:part1:import-tts-listening") &&
      commands.includes("qa:part1:tts-human-listening-export") &&
      commands.includes("ops:part1:970-real-evidence-doctor"),
    commands,
  ),
  check(
    "TTS-CLOSEOUT-003",
    "No-fabrication and no-GO boundary remains closed.",
    status.public_go_allowed === false &&
      status.app_go_allowed === false &&
      status.release_go_allowed === false &&
      status.manual_score_autofill_allowed === false &&
      status.score_lift_allowed === false &&
      status.substitutes_mobile_or_bgm_proof === false,
    `public=${status.public_go_allowed}, app=${status.app_go_allowed}, release=${status.release_go_allowed}, autofill=${status.manual_score_autofill_allowed}, lift=${status.score_lift_allowed}, substitute=${status.substitutes_mobile_or_bgm_proof}`,
  ),
  check(
    "TTS-CLOSEOUT-004",
    "Runner only advances to Mobile/Toss after BGM is ready, TTS export is valid, TTS apply ran, and doctor agrees.",
    status.status !== "tts_closeout_complete_continue_mobile" ||
      (status.bgm_context_ready === true &&
        status.tts_export_ready_for_apply === true &&
        status.tts_apply_attempted === true &&
        status.doctor_next_action === "create_mobile_toss_export"),
    `status=${status.status}, bgm=${status.bgm_context_ready}, ttsReady=${status.tts_export_ready_for_apply}, apply=${status.tts_apply_attempted}, doctorNext=${status.doctor_next_action}`,
  ),
  check(
    "TTS-CLOSEOUT-005",
    "Missing BGM or missing TTS export remains a safe waiting state.",
    (status.bgm_context_ready !== true && status.status === "waiting_for_bgm_context") ||
      status.target_export_present === true ||
      ["waiting_for_operator_download", "waiting_for_confirm_real_listening", "ambiguous_download_candidates"].includes(status.status),
    `bgm=${status.bgm_context_ready}, target=${status.target_export_present}, status=${status.status}`,
  ),
  check(
    "TTS-CLOSEOUT-006",
    "Download candidate inspection is present.",
    typeof status.download_candidate_inspection?.present_count === "number" &&
      Array.isArray(status.download_candidate_inspection?.checked_names),
    `present=${status.download_candidate_inspection?.present_count}, checked=${status.download_candidate_inspection?.checked_names?.length}`,
  ),
];

const errors = [
  ...checks.filter((item) => !item.pass).map((item) => `${item.id}: ${item.evidence}`),
  ...((status.errors ?? []).filter((error) =>
    ["waiting_for_bgm_context", "waiting_for_operator_download"].includes(status.status) ? false : true,
  )),
];
const reportPass = checks.every((item) => item.pass) && status.status !== "closeout_command_failed";
const expectedRejected = args.selfTest ? !reportPass : null;
const pass = args.selfTest ? expectedRejected === true : reportPass;
const report = {
  schema: "donggrol.part1.tts_evidence_closeout_runner_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  report_pass: reportPass,
  status: reportPass ? "tts_evidence_closeout_runner_ready" : "tts_evidence_closeout_runner_invalid",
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
