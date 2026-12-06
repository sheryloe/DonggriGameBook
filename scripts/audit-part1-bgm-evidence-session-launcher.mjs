import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");

const launcherPath = "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.json";
const launcherHtmlPath = "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html";
const scorecardPath = "docs/ops/PART1_950_SCORECARD_AUDIT.json";
const doctorPath = "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json";
const technicalPath = "docs/ops/PART1_BGM_TECHNICAL_PREFLIGHT.json";
const importerPath = "docs/ops/PART1_BGM_CONTEXT_EXPORT_IMPORTER_STATUS.json";
const closeoutPath = "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json";
const runSheetPath = "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.json";
const consolePath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.json";
const jsonOut = path.join(outputDir, "PART1_BGM_EVIDENCE_SESSION_LAUNCHER_AUDIT.json");
const mdOut = path.join(outputDir, "PART1_BGM_EVIDENCE_SESSION_LAUNCHER_AUDIT.md");

const requiredPendingIds = ["950-05", "950-14", "950-17", "950-20"];

function parseArgs(argv) {
  const args = { selfTest: "" };
  for (const token of argv) {
    if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-missing-command") args.selfTest = "missing-command";
    else if (token === "--self-test-stale-scorecard") args.selfTest = "stale-scorecard";
    else if (token === "--self-test-download-guard-bypass") args.selfTest = "download-guard-bypass";
    else if (token === "--self-test-network-write") args.selfTest = "network-write";
    else if (token === "--self-test-missing-closeout-routing") args.selfTest = "missing-closeout-routing";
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

async function readText(relativePath, fallback = "") {
  try {
    return await readFile(path.join(root, relativePath), "utf8");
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

function equalArray(a, b) {
  return Array.isArray(a) && a.length === b.length && b.every((item, index) => a[index] === item);
}

function hasNetworkWriteSurface(html) {
  return [
    /\bfetch\s*\(/iu,
    /\bXMLHttpRequest\b/iu,
    /\bsendBeacon\s*\(/iu,
    /\blocalStorage\b/iu,
    /\bsessionStorage\b/iu,
    /\bindexedDB\b/iu,
    /\bpostMessage\s*\(/iu,
    /\bWebSocket\b/iu,
  ].some((pattern) => pattern.test(html));
}

function hasDefaultInputBypass(commands) {
  return /\b(?:import-bgm-context|bgm-evidence-closeout)\b[^\n]*--input[^\n]*(?:PART1_BGM_CHRONO_LISTENING_EXPORT\.json|Downloads)/iu.test(commands);
}

function validateLauncher({ launcher, html, scorecard, doctor, technical, importer, closeout, runSheet, consoleData }) {
  const errors = [];
  const commands = (launcher.command_order ?? []).map((item) => item.command ?? item.artifact ?? "").join("\n");
  const links = (launcher.open_first_artifacts ?? []).map((item) => item.path ?? "").join("\n");
  const policy = launcher.no_fabrication_policy ?? {};
  const score = launcher.score_semantics ?? {};
  const sourceReleaseEvidenceScore = scorecard.release_evidence_score ?? scorecard.score_semantics?.release_evidence_score;
  const sources = launcher.source_artifacts ?? {};
  const bgm = launcher.bgm_state ?? {};

  if (launcher.schema !== "donggrol.part1.bgm_evidence_session_launcher.v1") errors.push(`invalid schema: ${launcher.schema ?? "missing"}`);
  if (!["ready_to_start_bgm_evidence_session", "bgm_context_complete_continue_tts", "bgm_evidence_session_attention_required"].includes(launcher.status)) {
    errors.push(`invalid status: ${launcher.status ?? "missing"}`);
  }
  if (sources.scorecard !== scorecardPath || sources.scorecard_generated_at !== scorecard.generated_at) errors.push("scorecard source is stale or invalid");
  if (sources.doctor !== doctorPath || sources.doctor_generated_at !== doctor.generated_at) errors.push("doctor source is stale or invalid");
  if (sources.bgm_technical_preflight !== technicalPath || sources.bgm_technical_preflight_generated_at !== technical.generated_at) {
    errors.push("BGM technical source is stale or invalid");
  }
  if (sources.bgm_context_importer_status !== importerPath || sources.bgm_context_importer_status_generated_at !== importer.generated_at) {
    errors.push("BGM importer status source is stale or invalid");
  }
  if (sources.bgm_evidence_closeout_status !== closeoutPath || sources.bgm_evidence_closeout_status_generated_at !== closeout.generated_at) {
    errors.push("BGM closeout status source is stale or invalid");
  }
  if (sources.bgm_context_run_sheet !== runSheetPath || sources.bgm_context_run_sheet_generated_at !== runSheet.generated_at) {
    errors.push("BGM run sheet source is stale or invalid");
  }
  if (sources.bgm_listening_console !== consolePath || sources.bgm_listening_console_generated_at !== consoleData.generated_at) {
    errors.push("BGM listening console source is stale or invalid");
  }
  if (score.score_max_total !== 1000 || score.target_total !== 950) errors.push("score max/target semantics are invalid");
  if (score.release_evidence_score !== sourceReleaseEvidenceScore) errors.push("release evidence score does not match scorecard");
  if (score.conservative_total !== scorecard.conservative_total) errors.push("conservative total does not match scorecard");
  if (score.conservative_total_usage !== "product_value_tracking_not_release_readiness") errors.push("conservative total usage is unsafe or missing");
  if (score.release_evidence_meets_950 !== false) errors.push("release evidence must not meet 950 while manual lanes are pending");
  if (score.conservative_total_meets_950 !== true) errors.push("conservative total tracking should still reflect product-value >=950");
  if (!equalArray(score.pending_manual_ids, requiredPendingIds)) errors.push(`pending manual ids mismatch: ${(score.pending_manual_ids ?? []).join(",")}`);
  if (score.public_go_allowed !== false || score.completion_proven !== false) errors.push("score surface must keep Public GO and completion false");
  if (bgm.technical_preflight_pass !== true || bgm.ready_for_operator_bgm_listening !== true) errors.push("BGM technical preflight is not ready");
  if (bgm.track_count !== 8) errors.push(`BGM track count must be 8: ${bgm.track_count}`);
  if (bgm.substitutes_human_listening !== false) errors.push("BGM technical preflight must not substitute human listening");
  if (!bgm.download_candidate_inspection || typeof bgm.download_candidate_inspection.present_count !== "number") errors.push("download candidate inspection missing");
  if (!links.includes("PART1_BGM_CONTEXT_RUN_SHEET.html")) errors.push("launcher must link BGM run sheet");
  if (!links.includes("PART1_BGM_CHRONO_LISTENING_CONSOLE.html")) errors.push("launcher must link BGM listening console");
  if (!commands.includes("npm run qa:part1:bgm-technical-preflight")) errors.push("missing BGM technical preflight command");
  if (!commands.includes("npm run qa:part1:bgm-evidence-session")) errors.push("missing BGM evidence session audit command");
  if (!commands.includes("npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening")) errors.push("missing guarded default BGM closeout command");
  if (!commands.includes("npm run qa:part1:bgm-evidence-closeout")) errors.push("missing BGM closeout audit command");
  if (commands.includes("npm run ops:part1:import-bgm-context -- --confirm-real-listening")) errors.push("launcher must not expose the direct BGM importer as the default closeout path");
  if (!commands.includes("npm run qa:part1:bgm-listening-console")) errors.push("missing BGM listening console audit command");
  if (!commands.includes("npm run ops:part1:970-real-evidence-doctor")) errors.push("missing real evidence doctor rerun command");
  if (hasDefaultInputBypass(commands)) errors.push("default BGM import command bypasses download guard with --input");
  if (policy.context_only !== true || policy.proof_generated !== false) errors.push("launcher must remain context-only and not proof");
  if (policy.public_go_allowed !== false || policy.app_go_allowed !== false || policy.release_go_allowed !== false) {
    errors.push("launcher must not open Public/App/Release GO");
  }
  if (policy.manual_score_autofill_allowed !== false || policy.score_lift_allowed !== false || policy.final_goal_proof_allowed !== false) {
    errors.push("launcher must not autofill scores, lift scores, or prove final goal");
  }
  if (policy.substitutes_tts_or_mobile_proof !== false) errors.push("launcher must not substitute TTS/mobile proof");
  if (!html.includes("Part 1 BGM Evidence Session Launcher")) errors.push("HTML title missing");
  if (!html.includes("release evidence") || !html.includes("tracking total") || !html.includes("pending")) errors.push("HTML score semantics missing");
  if (!html.includes("PART1_BGM_CONTEXT_RUN_SHEET.html") || !html.includes("PART1_BGM_CHRONO_LISTENING_CONSOLE.html")) {
    errors.push("HTML must link BGM run sheet and listening console");
  }
  if (hasNetworkWriteSurface(html)) errors.push("HTML must not include network, storage, or message write surfaces");

  return {
    pass: errors.length === 0,
    errors,
    metrics: {
      command_count: (launcher.command_order ?? []).length,
      open_first_count: (launcher.open_first_artifacts ?? []).length,
      pending_manual_count: score.pending_manual_ids?.length ?? 0,
      download_candidate_count: bgm.download_candidate_inspection?.present_count ?? null,
      html_network_write_surface: hasNetworkWriteSurface(html),
      default_input_bypass: hasDefaultInputBypass(commands),
    },
  };
}

function mutateForSelfTest({ launcher, html, mode }) {
  const next = structuredClone(launcher);
  let nextHtml = html;
  if (mode === "false-go") {
    next.no_fabrication_policy.proof_generated = true;
    next.no_fabrication_policy.public_go_allowed = true;
    next.no_fabrication_policy.app_go_allowed = true;
    next.no_fabrication_policy.release_go_allowed = true;
    next.no_fabrication_policy.score_lift_allowed = true;
    next.score_semantics.public_go_allowed = true;
    next.score_semantics.release_evidence_meets_950 = true;
  } else if (mode === "missing-command") {
    next.command_order = next.command_order.filter((item) => !String(item.command ?? "").includes("970-real-evidence-doctor"));
  } else if (mode === "stale-scorecard") {
    next.source_artifacts.scorecard_generated_at = "2000-01-01T00:00:00.000Z";
  } else if (mode === "download-guard-bypass") {
    next.command_order = next.command_order.map((item) =>
      String(item.command ?? "").includes("bgm-evidence-closeout")
        ? {
            ...item,
            command:
              'npm run ops:part1:bgm-evidence-closeout -- --input "$env:USERPROFILE\\Downloads\\PART1_BGM_CHRONO_LISTENING_EXPORT.json" --confirm-real-listening',
          }
        : item,
    );
  } else if (mode === "network-write") {
    nextHtml = `${html}\n<script>fetch('/bgm-session',{method:'POST'});</script>`;
  } else if (mode === "missing-closeout-routing") {
    next.command_order = next.command_order.map((item) =>
      String(item.command ?? "").includes("bgm-evidence-closeout")
        ? { ...item, command: "npm run ops:part1:import-bgm-context -- --confirm-real-listening" }
        : item,
    );
  }
  return { launcher: next, html: nextHtml };
}

function renderMarkdown(report) {
  return [
    "# Part 1 BGM Evidence Session Launcher Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- report_pass: ${report.report_pass}`,
    `- status: ${report.status}`,
    `- expected_rejected: ${report.expected_rejected}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    `- substitutes_tts_or_mobile_proof: ${report.substitutes_tts_or_mobile_proof}`,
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

const [sourceLauncher, sourceHtml, scorecard, doctor, technical, importer, closeout, runSheet, consoleData] = await Promise.all([
  readJson(launcherPath, {}),
  readText(launcherHtmlPath),
  readJson(scorecardPath, {}),
  readJson(doctorPath, {}),
  readJson(technicalPath, {}),
  readJson(importerPath, {}),
  readJson(closeoutPath, {}),
  readJson(runSheetPath, {}),
  readJson(consolePath, {}),
]);

const { launcher, html } = args.selfTest
  ? mutateForSelfTest({ launcher: sourceLauncher, html: sourceHtml, mode: args.selfTest })
  : { launcher: sourceLauncher, html: sourceHtml };

const validation = validateLauncher({ launcher, html, scorecard, doctor, technical, importer, closeout, runSheet, consoleData });
const checks = [
  check(
    "BGM-LAUNCH-001",
    "Launcher is current with scorecard, doctor, BGM technical preflight, importer, run sheet, and listening console.",
    launcher.source_artifacts?.scorecard_generated_at === scorecard.generated_at &&
      launcher.source_artifacts?.doctor_generated_at === doctor.generated_at &&
      launcher.source_artifacts?.bgm_technical_preflight_generated_at === technical.generated_at &&
      launcher.source_artifacts?.bgm_context_importer_status_generated_at === importer.generated_at &&
      launcher.source_artifacts?.bgm_evidence_closeout_status_generated_at === closeout.generated_at &&
      launcher.source_artifacts?.bgm_context_run_sheet_generated_at === runSheet.generated_at &&
      launcher.source_artifacts?.bgm_listening_console_generated_at === consoleData.generated_at,
    `scorecard=${launcher.source_artifacts?.scorecard_generated_at}, doctor=${launcher.source_artifacts?.doctor_generated_at}, bgm=${launcher.source_artifacts?.bgm_technical_preflight_generated_at}`,
  ),
  check(
    "BGM-LAUNCH-002",
    "Score semantics keep release evidence below 950 and tracking total separate.",
    launcher.score_semantics?.score_max_total === 1000 &&
      launcher.score_semantics?.target_total === 950 &&
      launcher.score_semantics?.release_evidence_score === (scorecard.release_evidence_score ?? scorecard.score_semantics?.release_evidence_score) &&
      launcher.score_semantics?.release_evidence_meets_950 === false &&
      launcher.score_semantics?.conservative_total_usage === "product_value_tracking_not_release_readiness",
    `release=${launcher.score_semantics?.release_evidence_score}, conservative=${launcher.score_semantics?.conservative_total}, usage=${launcher.score_semantics?.conservative_total_usage}`,
  ),
  check(
    "BGM-LAUNCH-003",
    "Launcher preserves the four pending manual ids.",
    equalArray(launcher.score_semantics?.pending_manual_ids, requiredPendingIds),
    `pending=${(launcher.score_semantics?.pending_manual_ids ?? []).join(",")}`,
  ),
  check(
    "BGM-LAUNCH-004",
    "Launcher links the BGM run sheet and chronological listening console.",
    (launcher.open_first_artifacts ?? []).some((item) => item.path === "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html") &&
      (launcher.open_first_artifacts ?? []).some((item) => item.path === "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html"),
    `open_first=${(launcher.open_first_artifacts ?? []).map((item) => item.path).join(",")}`,
  ),
  check(
    "BGM-LAUNCH-005",
    "Launcher audit and default BGM command use closeout-runner routing.",
    (launcher.command_order ?? []).some((item) => item.command === "npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening") &&
      (launcher.command_order ?? []).some((item) => item.command === "npm run qa:part1:bgm-evidence-closeout") &&
      (launcher.command_order ?? []).some((item) => item.command === "npm run qa:part1:bgm-evidence-session") &&
      !(launcher.command_order ?? []).some((item) => item.command === "npm run ops:part1:import-bgm-context -- --confirm-real-listening") &&
      validation.metrics.default_input_bypass === false,
    `defaultInputBypass=${validation.metrics.default_input_bypass}`,
  ),
  check(
    "BGM-LAUNCH-006",
    "Launcher remains context-only with no GO, score lift, autofill, or proof substitution.",
    launcher.no_fabrication_policy?.context_only === true &&
      launcher.no_fabrication_policy?.proof_generated === false &&
      launcher.no_fabrication_policy?.public_go_allowed === false &&
      launcher.no_fabrication_policy?.app_go_allowed === false &&
      launcher.no_fabrication_policy?.release_go_allowed === false &&
      launcher.no_fabrication_policy?.manual_score_autofill_allowed === false &&
      launcher.no_fabrication_policy?.score_lift_allowed === false &&
      launcher.no_fabrication_policy?.substitutes_tts_or_mobile_proof === false,
    `policy=${JSON.stringify(launcher.no_fabrication_policy ?? {})}`,
  ),
  check(
    "BGM-LAUNCH-007",
    "HTML is a static launch surface with no network/storage/message writes.",
    validation.metrics.html_network_write_surface === false,
    `network=${validation.metrics.html_network_write_surface}`,
  ),
];

const failed = [...checks.filter((item) => !item.pass).map((item) => item.id), ...validation.errors.map((_, index) => `VALIDATION-${index + 1}`)];
const reportPass = failed.length === 0 && validation.pass;
const expectedRejected = args.selfTest ? !reportPass : null;
const pass = args.selfTest ? expectedRejected === true : reportPass;

const report = {
  schema: "donggrol.part1.bgm_evidence_session_launcher_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  report_pass: reportPass,
  status: reportPass ? "bgm_evidence_session_launcher_ready" : "bgm_evidence_session_launcher_invalid",
  expected_rejected: expectedRejected,
  self_test: args.selfTest || null,
  public_go_allowed: false,
  app_go_allowed: false,
  release_go_allowed: false,
  manual_score_autofill_allowed: false,
  substitutes_tts_or_mobile_proof: false,
  failed,
  errors: validation.errors,
  metrics: validation.metrics,
  checks,
  artifacts: {
    source_json: launcherPath,
    source_html: launcherHtmlPath,
    json: "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER_AUDIT.json",
    markdown: "docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER_AUDIT.md",
  },
};

if (!args.selfTest) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOut, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOut, renderMarkdown(report), "utf8");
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
      substitutes_tts_or_mobile_proof: report.substitutes_tts_or_mobile_proof,
      json: report.artifacts.json,
      markdown: report.artifacts.markdown,
    },
    null,
    2,
  ),
);

if (!pass) process.exitCode = 1;
