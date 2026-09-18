import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const statusPath = "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json";
const auditJsonPath = "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_AUDIT.json";
const auditMdPath = "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_AUDIT.md";

function parseArgs(argv) {
  const args = { selfTest: "" };
  for (const token of argv) {
    if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-missing-launcher-command") args.selfTest = "missing-launcher-command";
    else if (token === "--self-test-premature-tts") args.selfTest = "premature-tts";
    else if (token === "--self-test-draft-as-export") args.selfTest = "draft-as-export";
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
    next.substitutes_tts_or_mobile_proof = true;
  } else if (mode === "missing-launcher-command") {
    next.commands = (next.commands ?? []).filter((item) => item.script !== "ops:part1:bgm-evidence-session");
  } else if (mode === "premature-tts") {
    next.status = "bgm_context_closeout_complete_continue_tts";
    next.export_ready_context_only = false;
    next.doctor_next_action = "create_bgm_context_export";
  } else if (mode === "draft-as-export") {
    next.status = "bgm_context_closeout_complete_continue_tts";
    next.target_export_present = false;
    next.export_ready_context_only = true;
    next.doctor_next_action = "create_tts_human_export";
    next.draft_candidate_inspection = {
      ...(next.draft_candidate_inspection ?? {}),
      present_count: 1,
      checked_names: ["PART1_BGM_CHRONO_LISTENING_DRAFT.json"],
      candidates: [
        {
          name: "PART1_BGM_CHRONO_LISTENING_DRAFT.json",
          path: "C:\\Users\\wlflq\\Downloads\\PART1_BGM_CHRONO_LISTENING_DRAFT.json",
          canonical_name: true,
          bytes: 1000,
          modified_at: "2026-07-14T00:00:00.000Z",
        },
      ],
    };
  }
  return next;
}

function renderMarkdown(report) {
  return [
    "# Part 1 BGM Evidence Closeout Runner Audit",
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
  "waiting_for_operator_download",
  "waiting_for_confirm_real_listening",
  "ambiguous_download_candidates",
  "draft_present_waiting_for_operator_export",
  "bgm_context_import_attempted_review_status",
  "bgm_context_closeout_complete_continue_tts",
  "closeout_command_failed",
]);

const checks = [
  check(
    "BGM-CLOSEOUT-001",
    "Status schema and status value are recognized.",
    status.schema === "donggrol.part1.bgm_evidence_closeout_runner_status.v1" && allowedStatuses.has(status.status),
    `schema=${status.schema}, status=${status.status}`,
  ),
  check(
    "BGM-CLOSEOUT-002",
    "Closeout starts from launcher refresh and launcher audit before import/audit/doctor.",
    commands.includes("ops:part1:bgm-evidence-session") &&
      commands.includes("qa:part1:bgm-evidence-session") &&
      commands.includes("qa:part1:bgm-technical-preflight") &&
      commands.includes("qa:part1:bgm-listening-console") &&
      commands.includes("ops:part1:970-real-evidence-doctor"),
    commands,
  ),
  check(
    "BGM-CLOSEOUT-003",
    "No-fabrication and no-GO boundary remains closed.",
    status.public_go_allowed === false &&
      status.app_go_allowed === false &&
      status.release_go_allowed === false &&
      status.manual_score_autofill_allowed === false &&
      status.score_lift_allowed === false &&
      status.substitutes_tts_or_mobile_proof === false,
    `public=${status.public_go_allowed}, app=${status.app_go_allowed}, release=${status.release_go_allowed}, autofill=${status.manual_score_autofill_allowed}, lift=${status.score_lift_allowed}, substitute=${status.substitutes_tts_or_mobile_proof}`,
  ),
  check(
    "BGM-CLOSEOUT-004",
    "Runner only advances to TTS after BGM export is validated and doctor agrees.",
    status.status !== "bgm_context_closeout_complete_continue_tts" ||
      (status.export_ready_context_only === true && status.doctor_next_action === "create_tts_human_export"),
    `status=${status.status}, exportReady=${status.export_ready_context_only}, doctorNext=${status.doctor_next_action}`,
  ),
  check(
    "BGM-CLOSEOUT-005",
    "Missing export remains a safe waiting state.",
    status.target_export_present === true ||
      ["waiting_for_operator_download", "waiting_for_confirm_real_listening", "ambiguous_download_candidates"].includes(status.status),
    `target=${status.target_export_present}, status=${status.status}`,
  ),
  check(
    "BGM-CLOSEOUT-006",
    "Download candidate inspection is present.",
    typeof status.download_candidate_inspection?.present_count === "number" &&
      Array.isArray(status.download_candidate_inspection?.checked_names),
    `present=${status.download_candidate_inspection?.present_count}, checked=${status.download_candidate_inspection?.checked_names?.length}`,
  ),
  check(
    "BGM-CLOSEOUT-007",
    "Draft recovery files are reported separately and cannot advance BGM closeout or unlock TTS.",
    !(
      Number(status.draft_candidate_inspection?.present_count ?? 0) > 0 &&
      status.target_export_present !== true &&
      (status.status === "bgm_context_closeout_complete_continue_tts" ||
        status.export_ready_context_only === true ||
        status.doctor_next_action === "create_tts_human_export")
    ),
    `drafts=${status.draft_candidate_inspection?.present_count ?? 0}, target=${status.target_export_present}, status=${status.status}, exportReady=${status.export_ready_context_only}, doctorNext=${status.doctor_next_action}`,
  ),
];

const errors = [
  ...checks.filter((item) => !item.pass).map((item) => `${item.id}: ${item.evidence}`),
  ...((status.errors ?? []).filter((error) => status.status === "waiting_for_operator_download" ? false : true)),
];
const reportPass = checks.every((item) => item.pass) && (status.status !== "closeout_command_failed");
const expectedRejected = args.selfTest ? !reportPass : null;
const pass = args.selfTest ? expectedRejected === true : reportPass;
const report = {
  schema: "donggrol.part1.bgm_evidence_closeout_runner_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  report_pass: reportPass,
  status: reportPass ? "bgm_evidence_closeout_runner_ready" : "bgm_evidence_closeout_runner_invalid",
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
