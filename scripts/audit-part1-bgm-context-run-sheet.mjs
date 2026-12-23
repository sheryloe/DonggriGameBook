import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");

const bgmSystemPath = "docs/ops/PART1_BGM_SYSTEM_AUDIT.json";
const technicalPreflightPath = "docs/ops/PART1_BGM_TECHNICAL_PREFLIGHT.json";
const consolePath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.json";
const consoleHtmlPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE.html";
const consoleAuditPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json";
const doctorPath = "docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json";
const runSheetPath = "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.json";
const runSheetHtmlPath = "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET.html";

const jsonOut = path.join(outputDir, "PART1_BGM_CONTEXT_RUN_SHEET_AUDIT.json");
const mdOut = path.join(outputDir, "PART1_BGM_CONTEXT_RUN_SHEET_AUDIT.md");

const requiredFieldNames = [
  "mood_fit_score",
  "loop_tolerance_score",
  "tts_masking_risk",
  "mobile_start_check",
  "decision",
  "notes",
];

function parseArgs(argv) {
  const args = { selfTest: "" };
  for (const token of argv) {
    if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-autofill") args.selfTest = "autofill";
    else if (token === "--self-test-missing-track") args.selfTest = "missing-track";
    else if (token === "--self-test-stale-doctor") args.selfTest = "stale-doctor";
    else if (token === "--self-test-missing-command") args.selfTest = "missing-command";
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

function unique(values) {
  return [...new Set(values)];
}

function check(id, title, pass, evidence) {
  return { id, title, pass: Boolean(pass), status: pass ? "pass" : "fail", evidence };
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

function hasAutofillSurface(html) {
  return [
    /<input[^>]+value=["']\d/iu,
    /data-field=["']mood_fit_score["'][^>]*value=["']\d/iu,
    /data-field=["']loop_tolerance_score["'][^>]*value=["']\d/iu,
    /<option value=["']keep["'] selected/iu,
    /<option value=["']adjust_mix["'] selected/iu,
    /<option value=["']replace["'] selected/iu,
    /default_value/iu,
    /default_score/iu,
  ].some((pattern) => pattern.test(html));
}

function trackSlotsFromSystem(system) {
  return [...(system.tracks ?? [])].sort((a, b) => Number(a.slot ?? 0) - Number(b.slot ?? 0)).map((track) => Number(track.slot ?? 0));
}

function validateRunSheet({ runSheet, html, bgmSystem, technicalPreflight, consoleData, consoleAudit, doctor }) {
  const errors = [];
  const tracks = Array.isArray(runSheet.tracks) ? runSheet.tracks : [];
  const slots = tracks.map((track) => Number(track.slot ?? 0));
  const systemSlots = trackSlotsFromSystem(bgmSystem);
  const commands = [
    ...(runSheet.after_export_commands ?? []),
    ...(runSheet.step_order ?? []).map((item) => item.command ?? item.artifact ?? ""),
  ].join("\n");
  const proof = runSheet.proof_policy ?? {};
  const missingFieldsBySlot = tracks
    .map((track) => {
      const fieldNames = (track.required_fields ?? []).map((item) => item.field);
      const missing = requiredFieldNames.filter((field) => !fieldNames.includes(field));
      const defaulted = (track.required_fields ?? []).filter((item) => "default_value" in item || "value" in item || "default_score" in item);
      return { slot: track.slot, missing, defaulted: defaulted.map((item) => item.field ?? "unknown") };
    })
    .filter((item) => item.missing.length > 0 || item.defaulted.length > 0);

  if (runSheet.schema !== "donggrol.part1.bgm_context_run_sheet.v1") errors.push(`invalid schema: ${runSheet.schema ?? "missing"}`);
  if (!["waiting_for_bgm_technical_preflight", "ready_for_operator_bgm_context_export", "bgm_context_export_ready_next_tts"].includes(runSheet.status)) {
    errors.push(`invalid status: ${runSheet.status ?? "missing"}`);
  }
  if (runSheet.source_bgm_system_audit !== bgmSystemPath) errors.push("invalid source_bgm_system_audit");
  if (runSheet.source_bgm_system_generated_at !== bgmSystem.generated_at) errors.push("BGM system timestamp is stale");
  if (runSheet.source_bgm_technical_preflight !== technicalPreflightPath) errors.push("invalid source_bgm_technical_preflight");
  if (runSheet.source_bgm_technical_preflight_generated_at !== technicalPreflight.generated_at) errors.push("BGM technical preflight timestamp is stale");
  if (runSheet.source_bgm_technical_preflight_ready !== true || technicalPreflight.pass !== true) errors.push("BGM technical preflight must pass before listening run sheet is ready");
  if (runSheet.source_bgm_console !== consolePath) errors.push("invalid source_bgm_console");
  if (runSheet.source_bgm_console_generated_at !== consoleData.generated_at) errors.push("BGM console timestamp is stale");
  if (runSheet.source_bgm_console_audit !== consoleAuditPath) errors.push("invalid source_bgm_console_audit");
  if (runSheet.source_bgm_console_audit_generated_at !== consoleAudit.generated_at) errors.push("BGM console audit timestamp is stale");
  if (runSheet.source_doctor !== doctorPath) errors.push("invalid source_doctor");
  if (runSheet.source_doctor_generated_at !== doctor.generated_at) errors.push("doctor timestamp is stale");
  if (!["create_bgm_context_export", "create_tts_human_export"].includes(runSheet.source_doctor_next_action)) {
    errors.push(`unexpected source_doctor_next_action: ${runSheet.source_doctor_next_action ?? "missing"}`);
  }
  if (Number(runSheet.track_count ?? 0) !== 8 || tracks.length !== 8) errors.push(`run sheet must include 8 tracks: ${tracks.length}`);
  if (unique(slots).length !== 8) errors.push(`unique slots must be 8: ${unique(slots).length}`);
  if (!systemSlots.every((slot, index) => slot === slots[index])) errors.push(`slot order mismatch: ${slots.join(",")}`);
  if (missingFieldsBySlot.length > 0) {
    errors.push(
      `required field checklist invalid: ${missingFieldsBySlot
        .map((item) => `${item.slot}:missing=${item.missing.join(",")}:defaulted=${item.defaulted.join(",")}`)
        .join(";")}`,
    );
  }
  if (runSheet.operator_paths?.bgm_console_html !== consoleHtmlPath) errors.push("missing BGM console HTML path");
  if (runSheet.operator_paths?.bgm_technical_preflight_json !== technicalPreflightPath) errors.push("missing BGM technical preflight path");
  if (runSheet.operator_paths?.target_export_json !== "docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json") errors.push("missing BGM target export path");
  if (!commands.includes("PART1_BGM_CHRONO_LISTENING_CONSOLE.html")) errors.push("run sheet must link the BGM listening console");
  if (!commands.includes("npm run qa:part1:bgm-technical-preflight")) errors.push("run sheet must include BGM technical preflight command");
  if (!commands.includes("npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening")) {
    errors.push("run sheet must include BGM evidence closeout runner command");
  }
  if (!commands.includes("npm run qa:part1:bgm-evidence-closeout")) errors.push("run sheet must include BGM closeout audit command");
  if (commands.includes("npm run ops:part1:import-bgm-context -- --confirm-real-listening")) {
    errors.push("run sheet must not expose the direct BGM importer as the default closeout path");
  }
  if (!commands.includes("npm run qa:part1:bgm-listening-console")) errors.push("run sheet must include BGM audit command");
  if (!commands.includes("npm run ops:part1:970-real-evidence-doctor")) errors.push("run sheet must include doctor rerun command");
  if (runSheet.after_success_expected_next_action !== "create_tts_human_export") errors.push("wrong after-success next action");
  if (proof.context_only !== true) errors.push("proof_policy.context_only must be true");
  if (proof.proof_generated !== false) errors.push("proof_policy.proof_generated must be false");
  if (proof.use_as_public_go !== false || proof.use_as_app_go !== false || proof.use_as_release_go !== false) {
    errors.push("run sheet must not open Public GO/app GO/release GO");
  }
  if (proof.manual_score_autofill_allowed !== false) errors.push("manual score autofill must be false");
  if (proof.substitutes_tts_or_mobile_proof !== false) errors.push("run sheet must not substitute TTS/mobile proof");
  if (!html.includes("Part 1 BGM Context Run Sheet")) errors.push("HTML title missing");
  if (!html.includes("PART1_BGM_CHRONO_LISTENING_CONSOLE.html")) errors.push("HTML must link BGM console");
  if (!html.includes("PART1_BGM_CHRONO_LISTENING_EXPORT.json")) errors.push("HTML must name target export");
  if (hasNetworkWriteSurface(html)) errors.push("HTML must not include network, storage, or message write surfaces");
  if (hasAutofillSurface(html)) errors.push("HTML must not include autofill/default score surfaces");

  return {
    pass: errors.length === 0,
    errors,
    metrics: {
      tracks: tracks.length,
      unique_slots: unique(slots).length,
      required_field_rows_invalid: missingFieldsBySlot.length,
      command_count: (runSheet.after_export_commands ?? []).length,
      html_network_write_surface: hasNetworkWriteSurface(html),
      html_autofill_surface: hasAutofillSurface(html),
    },
  };
}

function mutateForSelfTest({ runSheet, html, mode }) {
  const next = structuredClone(runSheet);
  let nextHtml = html;
  if (mode === "false-go") {
    next.proof_policy.use_as_public_go = true;
    next.proof_policy.use_as_app_go = true;
    next.proof_policy.use_as_release_go = true;
    next.proof_policy.substitutes_tts_or_mobile_proof = true;
    next.proof_policy.proof_generated = true;
  } else if (mode === "autofill") {
    next.tracks[0].required_fields[0].default_value = 100;
    next.proof_policy.manual_score_autofill_allowed = true;
    nextHtml = `${html}\n<input value="100" data-field="mood_fit_score">`;
  } else if (mode === "missing-track") {
    next.tracks = next.tracks.slice(0, 7);
    next.track_count = 7;
  } else if (mode === "stale-doctor") {
    next.source_doctor_generated_at = "2000-01-01T00:00:00.000Z";
  } else if (mode === "missing-command") {
    next.after_export_commands = [];
    next.step_order = next.step_order.filter((item) => !String(item.command ?? "").includes("970-real-evidence-doctor"));
  } else if (mode === "missing-closeout-routing") {
    next.after_export_commands = [
      "npm run ops:part1:import-bgm-context -- --confirm-real-listening",
      "npm run qa:part1:bgm-listening-console",
      "npm run ops:part1:970-real-evidence-doctor",
    ];
    next.step_order = next.step_order.map((item) =>
      String(item.command ?? "").includes("bgm-evidence-closeout")
        ? { ...item, command: "npm run ops:part1:import-bgm-context -- --confirm-real-listening" }
        : item,
    );
  }
  return { runSheet: next, html: nextHtml };
}

function renderMarkdown(report) {
  return [
    "# Part 1 BGM Context Run Sheet Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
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

const [bgmSystem, technicalPreflight, consoleData, consoleAudit, doctor, sourceRunSheet, sourceHtml] = await Promise.all([
  readJson(bgmSystemPath, {}),
  readJson(technicalPreflightPath, {}),
  readJson(consolePath, {}),
  readJson(consoleAuditPath, {}),
  readJson(doctorPath, {}),
  readJson(runSheetPath, {}),
  readText(runSheetHtmlPath),
]);

const { runSheet, html } = args.selfTest
  ? mutateForSelfTest({ runSheet: sourceRunSheet, html: sourceHtml, mode: args.selfTest })
  : { runSheet: sourceRunSheet, html: sourceHtml };

const validation = validateRunSheet({ runSheet, html, bgmSystem, technicalPreflight, consoleData, consoleAudit, doctor });
const checks = [
  check(
    "BGM-RUN-001",
    "Run sheet is current with BGM system, technical preflight, BGM console/audit, and the evidence doctor.",
    runSheet.source_bgm_system_generated_at === bgmSystem.generated_at &&
      runSheet.source_bgm_technical_preflight_generated_at === technicalPreflight.generated_at &&
      runSheet.source_bgm_technical_preflight_ready === true &&
      runSheet.source_bgm_console_generated_at === consoleData.generated_at &&
      runSheet.source_bgm_console_audit_generated_at === consoleAudit.generated_at &&
      runSheet.source_doctor_generated_at === doctor.generated_at,
    `system=${runSheet.source_bgm_system_generated_at}, technical=${runSheet.source_bgm_technical_preflight_generated_at}, console=${runSheet.source_bgm_console_generated_at}, doctor=${runSheet.source_doctor_generated_at}`,
  ),
  check(
    "BGM-RUN-002",
    "All 8 tracks are listed in chronological slot order with required operator fields.",
    validation.metrics.tracks === 8 && validation.metrics.unique_slots === 8 && validation.metrics.required_field_rows_invalid === 0,
    `tracks=${validation.metrics.tracks}, unique=${validation.metrics.unique_slots}, invalidFieldRows=${validation.metrics.required_field_rows_invalid}`,
  ),
  check(
    "BGM-RUN-003",
    "Run sheet points to the technical preflight, console, target export, importer, BGM audit, and doctor rerun.",
    (runSheet.operator_paths?.bgm_console_html === consoleHtmlPath) &&
      (runSheet.operator_paths?.bgm_technical_preflight_json === technicalPreflightPath) &&
      (runSheet.pre_listening_commands ?? []).includes("npm run qa:part1:bgm-technical-preflight") &&
    (runSheet.operator_paths?.target_export_json === "docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json") &&
      (runSheet.after_export_commands ?? []).includes("npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening") &&
      (runSheet.after_export_commands ?? []).includes("npm run qa:part1:bgm-evidence-closeout") &&
      !(runSheet.after_export_commands ?? []).includes("npm run ops:part1:import-bgm-context -- --confirm-real-listening") &&
      (runSheet.after_export_commands ?? []).includes("npm run qa:part1:bgm-listening-console") &&
      (runSheet.after_export_commands ?? []).includes("npm run ops:part1:970-real-evidence-doctor"),
    `technical=${runSheet.operator_paths?.bgm_technical_preflight_json}, console=${runSheet.operator_paths?.bgm_console_html}, target=${runSheet.operator_paths?.target_export_json}, commands=${(runSheet.after_export_commands ?? []).join(",")}`,
  ),
  check(
    "BGM-RUN-004",
    "After a valid BGM export, the next expected action is TTS human listening export.",
    runSheet.after_success_expected_next_action === "create_tts_human_export",
    `after_success=${runSheet.after_success_expected_next_action}`,
  ),
  check(
    "BGM-RUN-005",
    "Run sheet is context-only and cannot claim GO, proof, score autofill, or TTS/mobile substitution.",
    runSheet.proof_policy?.context_only === true &&
      runSheet.proof_policy?.proof_generated === false &&
      runSheet.proof_policy?.use_as_public_go === false &&
      runSheet.proof_policy?.use_as_app_go === false &&
      runSheet.proof_policy?.use_as_release_go === false &&
      runSheet.proof_policy?.manual_score_autofill_allowed === false &&
      runSheet.proof_policy?.substitutes_tts_or_mobile_proof === false,
    `proof=${runSheet.proof_policy?.proof_generated}, public=${runSheet.proof_policy?.use_as_public_go}, autofill=${runSheet.proof_policy?.manual_score_autofill_allowed}, substitute=${runSheet.proof_policy?.substitutes_tts_or_mobile_proof}`,
  ),
  check(
    "BGM-RUN-006",
    "HTML is static operator guidance with no network/write/autofill surface.",
    validation.metrics.html_network_write_surface === false && validation.metrics.html_autofill_surface === false,
    `network=${validation.metrics.html_network_write_surface}, autofill=${validation.metrics.html_autofill_surface}`,
  ),
];

const failed = [...checks.filter((item) => !item.pass).map((item) => item.id), ...validation.errors.map((_, index) => `VALIDATION-${index + 1}`)];
const reportPass = failed.length === 0 && validation.pass;
const expectedRejected = args.selfTest ? !reportPass : null;
const pass = args.selfTest ? expectedRejected === true : reportPass;

const report = {
  schema: "donggrol.part1.bgm_context_run_sheet_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  report_pass: reportPass,
  status: reportPass ? "bgm_context_run_sheet_ready" : "bgm_context_run_sheet_invalid",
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
    source_json: runSheetPath,
    source_html: runSheetHtmlPath,
    json: "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET_AUDIT.json",
    markdown: "docs/ops/PART1_BGM_CONTEXT_RUN_SHEET_AUDIT.md",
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
