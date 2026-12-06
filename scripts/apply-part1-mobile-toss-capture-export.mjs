import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const defaultExportPath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json";
const defaultInputPath = "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json";
const fallbackInputPath = "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json";
const defaultOutputPath = "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json";
const mobileAuditJson = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.json";
const jsonOutput = path.join(outputDir, "PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.md");

function parseArgs(argv) {
  const args = {
    exportPath: defaultExportPath,
    inputPath: defaultInputPath,
    outputPath: defaultOutputPath,
    dryRun: false,
    selfTest: "",
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--export") args.exportPath = argv[++index] ?? args.exportPath;
    else if (token === "--input") args.inputPath = argv[++index] ?? args.inputPath;
    else if (token === "--output") args.outputPath = argv[++index] ?? args.outputPath;
    else if (token === "--dry-run") args.dryRun = true;
    else if (token === "--self-test-valid") args.selfTest = "valid";
    else if (token === "--self-test-waiting") args.selfTest = "waiting";
    else if (token === "--self-test-no-tts") args.selfTest = "no-tts";
    else if (token === "--self-test-invalid-audit") args.selfTest = "invalid-audit";
    else if (token === "--self-test-false-go") args.selfTest = "false-go";
  }
  return args;
}

async function exists(relativePath) {
  try {
    await access(path.join(root, relativePath));
    return true;
  } catch {
    return false;
  }
}

async function readJson(relativePath, fallback = null) {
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

function parseLastJson(text) {
  const trimmed = String(text ?? "").trim();
  if (!trimmed) return null;
  const start = trimmed.lastIndexOf("\n{");
  const jsonText = start >= 0 ? trimmed.slice(start + 1) : trimmed;
  try {
    return JSON.parse(jsonText);
  } catch {
    return null;
  }
}

function timestampMs(value) {
  const time = Date.parse(String(value ?? ""));
  return Number.isFinite(time) ? time : 0;
}

function latestIso(values) {
  const latest = values.map(timestampMs).filter((value) => value > 0).sort((a, b) => b - a)[0];
  return latest ? new Date(latest).toISOString() : new Date().toISOString();
}

function nonEmpty(value) {
  return String(value ?? "").trim().length > 0;
}

function validSha(value) {
  return /^[a-f0-9]{64}$/u.test(String(value ?? "").trim().toLowerCase());
}

function ttsReady(evidence) {
  const rows = Array.isArray(evidence?.tts?.rows_detail) ? evidence.tts.rows_detail : [];
  const scoredRows = rows.filter((row) => Number.isFinite(Number(row.total)));
  const regeneration = evidence?.regeneration ?? {};
  const decision = String(regeneration.decision ?? "");
  return (
    evidence?.schema === "donggrol.part1.manual_evidence_export.v1" &&
    evidence?.template_only === false &&
    evidence?.source_packet === "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html" &&
    evidence?.tts?.pass === true &&
    Number(evidence?.tts?.scored_rows ?? scoredRows.length) === 20 &&
    Number(evidence?.tts?.score_average ?? 0) >= 90 &&
    Number(evidence?.tts?.critical_defect_count ?? 1) === 0 &&
    rows.length === 20 &&
    scoredRows.length === 20 &&
    ["selected", "waived"].includes(decision) &&
    Number(regeneration.comparison_decided_rows ?? 0) === 20 &&
    nonEmpty(regeneration.decision_owner) &&
    nonEmpty(regeneration.notes)
  );
}

function mobileExportFlagsSafe(exportData) {
  const hashes = [
    String(exportData?.mobile?.screenshot_sha256 ?? "").trim().toLowerCase(),
    String(exportData?.mobile?.video_sha256 ?? "").trim().toLowerCase(),
  ].filter(Boolean);
  return (
    exportData?.schema === "donggrol.part1.mobile_toss_capture_export.v1" &&
    exportData?.target_filled_evidence_path === "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json" &&
    exportData?.ready_for_manual_import === true &&
    exportData?.template_only === false &&
    exportData?.physical_toss_proven === false &&
    exportData?.public_go_allowed === false &&
    exportData?.manual_score_autofill_allowed === false &&
    exportData?.use_as_proof === false &&
    exportData?.writes_filled_evidence === false &&
    exportData?.writes_asset_sidecar === false &&
    hashes.length > 0 &&
    hashes.every(validSha)
  );
}

function auditAllowsApply(audit) {
  return (
    audit?.schema === "donggrol.part1.mobile_toss_capture_export_audit.v1" &&
    audit?.pass === true &&
    audit?.status === "export_valid_ready_for_filled_evidence" &&
    audit?.export_present === true &&
    audit?.export_ready_for_filled_evidence === true &&
    audit?.public_go_allowed === false &&
    audit?.manual_score_autofill_allowed === false &&
    audit?.physical_toss_proven === false
  );
}

function applyMobileExport({ inputEvidence, exportData }) {
  const mobile = exportData.mobile ?? {};
  const transcript = String(mobile.visible_text_transcript ?? "").trim();
  const noteParts = [
    String(mobile.notes ?? "").trim(),
    String(mobile.touch_response_notes ?? "").trim(),
    String(mobile.first_three_minute_notes ?? "").trim(),
  ].filter(Boolean);
  const output = structuredClone(inputEvidence);
  output.template_only = false;
  output.exported_at = latestIso([inputEvidence.exported_at, exportData.exported_at]);
  output.public_test_ready = true;
  output.manual_session_challenge = {
    ...(output.manual_session_challenge ?? {}),
    challenge_packet: "docs/ops/PART1_MANUAL_SESSION_CHALLENGE.json",
    challenge_nonce: String(exportData.challenge_phrase ?? "").startsWith("DGB-P1-")
      ? String(exportData.challenge_phrase).slice("DGB-P1-".length)
      : output.manual_session_challenge?.challenge_nonce ?? "",
    challenge_phrase: String(exportData.challenge_phrase ?? "").trim(),
    challenge_source_hash: String(exportData.challenge_source_hash ?? "").trim(),
    operator_ack: mobile.operator_visual_ack === true,
    visible_in_screenshot_or_video: mobile.challenge_phrase_visible === true,
    mobile_capture_note: [transcript, ...noteParts].filter(Boolean).join("\n"),
    asset_manifest: exportData.asset_manifest ?? "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
    asset_proof_sidecar_required: true,
    asset_visible_text_transcript: transcript,
  };
  output.mobile = {
    ...(output.mobile ?? {}),
    operator: String(mobile.operator ?? "").trim(),
    device_model: String(mobile.device_model ?? "").trim(),
    os_browser: String(mobile.os_browser ?? "").trim(),
    webview_shell: String(mobile.webview_shell ?? "").trim(),
    viewport_width: Number(mobile.viewport_width ?? 0),
    first_three_minute_score: Number(mobile.first_three_minute_score ?? 0),
    test_started_at: String(mobile.test_started_at ?? "").trim(),
    audio_unlock_observed_at: String(mobile.audio_unlock_observed_at ?? "").trim(),
    first_three_minute_completed_at: String(mobile.first_three_minute_completed_at ?? "").trim(),
    first_three_minute_elapsed_seconds: Number(mobile.first_three_minute_elapsed_seconds ?? 0),
    screenshot_sha256: String(mobile.screenshot_sha256 ?? "").trim().toLowerCase(),
    video_sha256: String(mobile.video_sha256 ?? "").trim().toLowerCase(),
    evidence_asset_manifest: exportData.asset_manifest ?? "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
    evidence_asset_file: String(mobile.evidence_asset_file ?? "").trim(),
    audio_unlock_result: mobile.audio_unlock_result,
    back_behavior_result: mobile.back_behavior_result,
    scroll_result: mobile.scroll_result,
    public_test_decision: mobile.public_test_decision,
    touch_response_notes: String(mobile.touch_response_notes ?? "").trim(),
    first_three_minute_notes: String(mobile.first_three_minute_notes ?? "").trim(),
    notes: [transcript, ...noteParts, String(exportData.challenge_phrase ?? "").trim()].filter(Boolean).join("\n"),
  };
  output.safety_note =
    "Mobile/Toss capture fields were merged from a validated operator export. Public GO still depends on the importer, post-manual review, final scorecard, and completion path.";
  return output;
}

function buildReport({
  status,
  pass,
  exportPath,
  inputPath,
  outputPath,
  dryRun,
  exportPresent,
  inputPresent,
  mobileAudit,
  mobileAuditRun,
  exportData,
  inputEvidence,
  outputEvidence,
  errors = [],
  warnings = [],
}) {
  return {
    schema: "donggrol.part1.mobile_toss_capture_apply_audit.v1",
    generated_at: new Date().toISOString(),
    pass,
    status,
    dry_run: dryRun,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    physical_toss_proven: false,
    writes_filled_evidence: pass && status === "filled_evidence_ready_for_import" && dryRun !== true,
    export_path: exportPath,
    input_path: inputPath,
    output_path: outputPath,
    export_present: exportPresent,
    input_present: inputPresent,
    mobile_export_audit_pass: mobileAudit?.pass === true,
    mobile_export_audit_status: mobileAudit?.status ?? "missing",
    mobile_export_ready_for_filled_evidence: mobileAudit?.export_ready_for_filled_evidence === true,
    mobile_export_audit_run_exit_code: mobileAuditRun?.exitCode ?? null,
    tts_filled_evidence_ready: ttsReady(inputEvidence),
    output_public_test_ready: outputEvidence?.public_test_ready === true,
    output_mobile_score: Number(outputEvidence?.mobile?.first_three_minute_score ?? 0) || null,
    output_mobile_viewport: Number(outputEvidence?.mobile?.viewport_width ?? 0) || null,
    output_screenshot_sha256: outputEvidence?.mobile?.screenshot_sha256 ?? "",
    output_video_sha256: outputEvidence?.mobile?.video_sha256 ?? "",
    export_flags_safe: mobileExportFlagsSafe(exportData),
    errors,
    warnings,
    artifacts: {
      json: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.json",
      markdown: "docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.md",
    },
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 Mobile/Toss Capture Apply Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- dry_run: ${report.dry_run}`,
    `- export_present: ${report.export_present}`,
    `- input_present: ${report.input_present}`,
    `- mobile_export_audit_pass: ${report.mobile_export_audit_pass}`,
    `- mobile_export_audit_status: ${report.mobile_export_audit_status}`,
    `- mobile_export_ready_for_filled_evidence: ${report.mobile_export_ready_for_filled_evidence}`,
    `- tts_filled_evidence_ready: ${report.tts_filled_evidence_ready}`,
    `- writes_filled_evidence: ${report.writes_filled_evidence}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- physical_toss_proven: ${report.physical_toss_proven}`,
    "",
    "## Errors",
    "",
    ...(report.errors.length > 0 ? report.errors.map((item) => `- ${normalize(item)}`) : ["- none"]),
    "",
    "## Warnings",
    "",
    ...(report.warnings.length > 0 ? report.warnings.map((item) => `- ${normalize(item)}`) : ["- none"]),
    "",
    "## Reading",
    "",
    report.status === "filled_evidence_ready_for_import"
      ? "- Validated Mobile/Toss fields were merged into filled evidence. The importer and post-manual review must still prove final GO."
      : report.status === "waiting_for_operator_export"
        ? "- No Mobile/Toss capture export exists yet. This is a safe waiting state and does not open Public GO."
        : report.status === "waiting_for_tts_filled_evidence"
          ? "- Mobile/Toss export is valid, but TTS filled evidence is not ready. Apply the TTS comparison export first."
          : "- Mobile/Toss export cannot be applied. Fix the listed errors before importing filled evidence.",
    "",
  ].join("\n");
}

function runMobileAudit(exportPath) {
  const result = spawnSync(process.execPath, ["scripts/audit-part1-mobile-toss-capture-export.mjs", "--export", exportPath], {
    cwd: root,
    encoding: "utf8",
    shell: false,
  });
  return {
    exitCode: typeof result.status === "number" ? result.status : 1,
    parsed: parseLastJson(result.stdout),
    stderr: result.stderr,
  };
}

function fixtureEvidence(tts = true) {
  return {
    schema: "donggrol.part1.manual_evidence_export.v1",
    template_only: false,
    source_packet: "docs/ops/PART1_MANUAL_EVIDENCE_PACKET.html",
    generated_at: "2099-01-01T00:00:00.000Z",
    source_fingerprint: {},
    exported_at: "2099-01-01T00:05:00.000Z",
    tts: {
      rows: 20,
      scored_rows: tts ? 20 : 0,
      unscored_rows: tts ? 0 : 20,
      score_average: tts ? 94 : null,
      critical_defect_count: 0,
      pass: tts,
      rows_detail: Array.from({ length: 20 }, (_, index) => ({
        no: index + 1,
        runtime_event_id: `EV_SELF_${index + 1}`,
        total: tts ? 94 : null,
      })),
    },
    regeneration: {
      decision: tts ? "waived" : "pending",
      decision_owner: tts ? "self-test" : "",
      notes: tts ? "self-test TTS comparison decisions are complete" : "",
      comparison_decided_rows: tts ? 20 : 0,
    },
    manual_session_challenge: {},
    mobile: {},
    public_test_ready: false,
  };
}

function fixtureExport(falseGo = false) {
  return {
    schema: "donggrol.part1.mobile_toss_capture_export.v1",
    target_filled_evidence_path: "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json",
    challenge_phrase: "DGB-P1-SELFTEST000000",
    challenge_source_hash: "a".repeat(64),
    asset_manifest: "docs/ops/PART1_MANUAL_EVIDENCE_ASSET_MANIFEST.json",
    exported_at: "2099-01-01T00:15:00.000Z",
    ready_for_manual_import: true,
    template_only: false,
    physical_toss_proven: falseGo,
    public_go_allowed: falseGo,
    manual_score_autofill_allowed: falseGo,
    use_as_proof: falseGo,
    writes_filled_evidence: falseGo,
    writes_asset_sidecar: falseGo,
    mobile: {
      operator: "self-test",
      device_model: "iPhone 15",
      os_browser: "iOS Safari",
      webview_shell: "Toss WebView",
      viewport_width: 390,
      first_three_minute_score: 94,
      test_started_at: "2099-01-01T00:10:00.000Z",
      audio_unlock_observed_at: "2099-01-01T00:10:10.000Z",
      first_three_minute_completed_at: "2099-01-01T00:13:15.000Z",
      first_three_minute_elapsed_seconds: 195,
      screenshot_sha256: "b".repeat(64),
      video_sha256: "",
      evidence_asset_file: "docs/ops/manual-evidence-assets/self-test.png",
      audio_unlock_result: "pass",
      back_behavior_result: "pass",
      scroll_result: "pass",
      public_test_decision: "go",
      operator_visual_ack: true,
      challenge_phrase_visible: true,
      visible_text_transcript: "Self-test capture contains DGB-P1-SELFTEST000000.",
      touch_response_notes: "Tap and route selection were responsive on the test phone.",
      first_three_minute_notes: "First three minutes completed with stable audio and readable text.",
      notes: "Self-test physical mobile session note with challenge visible.",
    },
  };
}

async function runSelfTest(mode) {
  const waiting = mode === "waiting";
  const invalidAudit = mode === "invalid-audit";
  const noTts = mode === "no-tts";
  const falseGo = mode === "false-go";
  const exportData = waiting ? null : fixtureExport(falseGo);
  const inputEvidence = fixtureEvidence(!noTts);
  const mobileAudit = waiting
    ? { schema: "donggrol.part1.mobile_toss_capture_export_audit.v1", pass: true, status: "waiting_for_operator_export", export_present: false }
    : {
        schema: "donggrol.part1.mobile_toss_capture_export_audit.v1",
        pass: !invalidAudit && !falseGo,
        status: invalidAudit || falseGo ? "export_invalid" : "export_valid_ready_for_filled_evidence",
        export_present: true,
        export_ready_for_filled_evidence: !invalidAudit && !falseGo,
        public_go_allowed: false,
        manual_score_autofill_allowed: false,
        physical_toss_proven: false,
      };
  const { report, outputEvidence } = evaluateApply({
    exportPath: "self-test",
    inputPath: "self-test",
    outputPath: "self-test",
    dryRun: true,
    exportPresent: !waiting,
    inputPresent: true,
    mobileAudit,
    mobileAuditRun: { exitCode: invalidAudit || falseGo ? 1 : 0 },
    exportData,
    inputEvidence,
  });
  const expected =
    mode === "valid"
      ? report.pass === true && report.status === "filled_evidence_ready_for_import" && outputEvidence?.public_test_ready === true
      : mode === "waiting"
        ? report.pass === true && report.status === "waiting_for_operator_export"
        : mode === "no-tts"
          ? report.pass === true && report.status === "waiting_for_tts_filled_evidence"
          : report.pass === false && report.status === "export_invalid";
  console.log(
    JSON.stringify(
      {
        self_test: mode,
        pass: expected,
        report_pass: report.pass,
        status: report.status,
        errors: report.errors,
        output_public_test_ready: outputEvidence?.public_test_ready ?? null,
      },
      null,
      2,
    ),
  );
  if (!expected) process.exitCode = 1;
}

function evaluateApply({
  exportPath,
  inputPath,
  outputPath,
  dryRun,
  exportPresent,
  inputPresent,
  mobileAudit,
  mobileAuditRun,
  exportData,
  inputEvidence,
}) {
  const errors = [];
  const warnings = [];
  let status = "export_invalid";
  let pass = false;
  let outputEvidence = null;

  if (!exportPresent) {
    status = "waiting_for_operator_export";
    pass = mobileAudit?.pass === true && mobileAudit?.status === "waiting_for_operator_export";
  } else if (!auditAllowsApply(mobileAudit) || !mobileExportFlagsSafe(exportData)) {
    status = "export_invalid";
    errors.push("Mobile/Toss export audit does not allow apply or export flags are unsafe");
  } else if (!inputPresent || !ttsReady(inputEvidence)) {
    status = "waiting_for_tts_filled_evidence";
    pass = true;
    warnings.push("Apply TTS comparison export into filled evidence before merging Mobile/Toss capture evidence");
  } else {
    outputEvidence = applyMobileExport({ inputEvidence, exportData });
    status = "filled_evidence_ready_for_import";
    pass = true;
  }

  const report = buildReport({
    status,
    pass,
    exportPath,
    inputPath,
    outputPath,
    dryRun,
    exportPresent,
    inputPresent,
    mobileAudit,
    mobileAuditRun,
    exportData,
    inputEvidence,
    outputEvidence,
    errors,
    warnings,
  });
  return { report, outputEvidence };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.selfTest) {
    await runSelfTest(args.selfTest);
    return;
  }

  const exportPresent = await exists(args.exportPath);
  const mobileAuditRun = runMobileAudit(args.exportPath);
  const mobileAudit = await readJson(mobileAuditJson, mobileAuditRun.parsed ?? {});
  const exportData = exportPresent ? await readJson(args.exportPath, null) : null;
  const inputPresent = await exists(args.inputPath);
  const actualInputPath = inputPresent ? args.inputPath : fallbackInputPath;
  const inputEvidence = await readJson(actualInputPath, null);
  const { report, outputEvidence } = evaluateApply({
    exportPath: args.exportPath,
    inputPath: actualInputPath,
    outputPath: args.outputPath,
    dryRun: args.dryRun,
    exportPresent,
    inputPresent: Boolean(inputEvidence),
    mobileAudit,
    mobileAuditRun,
    exportData,
    inputEvidence,
  });

  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, renderMarkdown(report), "utf8");
  if (report.pass && report.status === "filled_evidence_ready_for_import" && !args.dryRun) {
    await writeFile(path.join(root, args.outputPath), `${JSON.stringify(outputEvidence, null, 2)}\n`, "utf8");
  }

  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        status: report.status,
        dry_run: report.dry_run,
        export_present: report.export_present,
        mobile_export_audit_pass: report.mobile_export_audit_pass,
        tts_filled_evidence_ready: report.tts_filled_evidence_ready,
        output_written: report.writes_filled_evidence ? args.outputPath : null,
        public_go_allowed: report.public_go_allowed,
        errors: report.errors.length,
        warnings: report.warnings.length,
        json: report.artifacts.json,
        markdown: report.artifacts.markdown,
      },
      null,
      2,
    ),
  );
  if (!report.pass) process.exitCode = 1;
}

await main();
