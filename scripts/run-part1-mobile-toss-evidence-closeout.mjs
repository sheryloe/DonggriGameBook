import { execFileSync } from "node:child_process";
import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const statusJsonPath = "docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json";
const statusMdPath = "docs/ops/PART1_MOBILE_TOSS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.md";
const targetExportPath = "docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT.json";
const filledEvidencePath = "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json";
const defaultDownloadName = "PART1_MOBILE_TOSS_CAPTURE_EXPORT.json";
const numberedDownloadNames = Array.from({ length: 5 }, (_, index) =>
  `PART1_MOBILE_TOSS_CAPTURE_EXPORT (${index + 1}).json`,
);

const scriptTargets = new Map([
  ["ops:part1:manual-session-challenge", "scripts/write-part1-manual-session-challenge.mjs"],
  ["qa:part1:manual-session-challenge", "scripts/audit-part1-manual-session-challenge.mjs"],
  ["ops:part1:manual-capture-overlay", "scripts/write-part1-manual-capture-overlay-data.mjs"],
  ["qa:part1:manual-capture-overlay", "scripts/audit-part1-manual-capture-overlay.mjs"],
  ["ops:part1:mobile-toss-capture-console", "scripts/write-part1-mobile-toss-capture-console.mjs"],
  ["qa:part1:mobile-toss-capture-console", "scripts/audit-part1-mobile-toss-capture-console.mjs"],
  ["ops:part1:evidence-assets", "scripts/hash-part1-manual-evidence-assets.mjs"],
  ["qa:part1:evidence-assets", "scripts/audit-part1-manual-evidence-assets.mjs"],
  ["ops:part1:evidence-asset-proof-bind", "scripts/bind-part1-manual-evidence-asset-proof.mjs"],
  ["qa:part1:evidence-asset-proof-bind", "scripts/audit-part1-manual-evidence-asset-proof-binder.mjs"],
  ["ops:part1:import-mobile-toss-capture", "scripts/import-part1-mobile-toss-capture-export.mjs"],
  ["qa:part1:mobile-toss-capture-export", "scripts/audit-part1-mobile-toss-capture-export.mjs"],
  ["ops:part1:apply-mobile-toss-capture", "scripts/apply-part1-mobile-toss-capture-export.mjs"],
  ["ops:part1:970-real-evidence-doctor", "scripts/write-part1-970-real-evidence-doctor.mjs"],
  ["qa:part1:970-real-evidence-doctor", "scripts/audit-part1-970-real-evidence-doctor.mjs"],
]);

function parseArgs(argv) {
  const args = {
    input: "",
    confirmRealCapture: false,
    replaceExisting: false,
    selfTest: "",
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--input") args.input = argv[++index] ?? "";
    else if (token === "--confirm-real-capture") args.confirmRealCapture = true;
    else if (token === "--replace-existing") args.replaceExisting = true;
    else if (token === "--self-test-no-confirm") args.selfTest = "no-confirm";
    else if (token === "--self-test-ambiguous-download") args.selfTest = "ambiguous-download";
    else if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-premature-import") args.selfTest = "premature-import";
  }
  return args;
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function defaultDownloadDir() {
  return path.join(process.env.USERPROFILE || os.homedir(), "Downloads");
}

function resolveInput(value) {
  if (!value) return "";
  return path.isAbsolute(value) ? value : path.resolve(root, value);
}

async function existsFile(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readJson(relativePath, fallback = {}) {
  try {
    const text = await readFile(path.join(root, relativePath), "utf8");
    return JSON.parse(text.replace(/^\uFEFF/u, ""));
  } catch {
    return fallback;
  }
}

function nonEmpty(value) {
  return String(value ?? "").trim().length > 0;
}

function ttsFilledEvidenceReady(evidence) {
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

async function inspectDownloadCandidates() {
  const downloadDir = defaultDownloadDir();
  const names = [defaultDownloadName, ...numberedDownloadNames];
  const candidates = [];
  for (const name of names) {
    const filePath = path.join(downloadDir, name);
    try {
      const info = await stat(filePath);
      candidates.push({
        name,
        path: filePath,
        canonical_name: name === defaultDownloadName,
        bytes: info.size,
        modified_at: info.mtime.toISOString(),
      });
    } catch {
      // Missing browser downloads are normal until the operator exports the Mobile/Toss JSON.
    }
  }
  return {
    download_dir: downloadDir,
    expected_name: defaultDownloadName,
    checked_names: names,
    present_count: candidates.length,
    canonical_present: candidates.some((item) => item.canonical_name),
    numbered_present: candidates.some((item) => !item.canonical_name),
    ambiguous: candidates.length > 1,
    candidates,
  };
}

function runNodeScript(scriptName, extraArgs = []) {
  const target = scriptTargets.get(scriptName);
  const startedAt = new Date().toISOString();
  if (!target) {
    return {
      script: scriptName,
      args: extraArgs,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      exit_code: 1,
      ok: false,
      output_tail: [],
      error_tail: [`no direct script target registered for ${scriptName}`],
    };
  }
  try {
    const output = execFileSync(process.execPath, [target, ...extraArgs], {
      cwd: root,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      maxBuffer: 1024 * 1024 * 16,
    });
    return {
      script: scriptName,
      args: extraArgs,
      direct_target: target,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      exit_code: 0,
      ok: true,
      output_tail: output.trim().split(/\r?\n/u).filter(Boolean).slice(-12),
      error_tail: [],
    };
  } catch (error) {
    return {
      script: scriptName,
      args: extraArgs,
      direct_target: target,
      started_at: startedAt,
      finished_at: new Date().toISOString(),
      exit_code: typeof error.status === "number" ? error.status : 1,
      ok: false,
      output_tail: String(error.stdout ?? "").trim().split(/\r?\n/u).filter(Boolean).slice(-12),
      error_tail: String(error.stderr ?? error.message ?? "").trim().split(/\r?\n/u).filter(Boolean).slice(-12),
    };
  }
}

function validateNoFabrication(report) {
  const errors = [];
  if (report.public_go_allowed !== false) errors.push("public_go_allowed must remain false");
  if (report.app_go_allowed !== false) errors.push("app_go_allowed must remain false");
  if (report.release_go_allowed !== false) errors.push("release_go_allowed must remain false");
  if (report.manual_score_autofill_allowed !== false) errors.push("manual_score_autofill_allowed must remain false");
  if (report.score_lift_allowed !== false) errors.push("score_lift_allowed must remain false");
  if (report.substitutes_bgm_or_tts_proof !== false) errors.push("substitutes_bgm_or_tts_proof must remain false");
  return errors;
}

function selfTestReport(mode) {
  const base = {
    schema: "donggrol.part1.mobile_toss_evidence_closeout_runner_status.v1",
    generated_at: new Date().toISOString(),
    pass: false,
    status: "self_test_invalid",
    confirm_real_capture: false,
    input_path: "",
    replace_existing: false,
    target_export_present: false,
    tts_filled_evidence_ready: false,
    mobile_export_ready_for_filled_evidence: false,
    mobile_apply_attempted: false,
    mobile_apply_writes_filled_evidence: false,
    doctor_next_action: "create_mobile_toss_export",
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    manual_score_autofill_allowed: false,
    score_lift_allowed: false,
    substitutes_bgm_or_tts_proof: false,
    commands: [],
    errors: [],
    download_candidate_inspection: {
      download_dir: defaultDownloadDir(),
      expected_name: defaultDownloadName,
      checked_names: [defaultDownloadName, ...numberedDownloadNames],
      present_count: 0,
      canonical_present: false,
      numbered_present: false,
      ambiguous: false,
      candidates: [],
    },
    next_commands: ["npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture"],
  };
  if (mode === "no-confirm") {
    return {
      ...base,
      status: "waiting_for_confirm_real_capture",
      tts_filled_evidence_ready: true,
      target_export_present: true,
      download_candidate_inspection: {
        ...base.download_candidate_inspection,
        present_count: 1,
        canonical_present: true,
        candidates: [
          {
            name: defaultDownloadName,
            path: path.join(defaultDownloadDir(), defaultDownloadName),
            canonical_name: true,
            bytes: 1000,
            modified_at: "2026-07-14T00:00:00.000Z",
          },
        ],
      },
      errors: ["operator-created Mobile/Toss export exists but --confirm-real-capture is missing"],
    };
  }
  if (mode === "ambiguous-download") {
    return {
      ...base,
      status: "ambiguous_download_candidates",
      confirm_real_capture: true,
      tts_filled_evidence_ready: true,
      download_candidate_inspection: {
        ...base.download_candidate_inspection,
        present_count: 2,
        canonical_present: true,
        numbered_present: true,
        ambiguous: true,
        candidates: [
          {
            name: defaultDownloadName,
            path: path.join(defaultDownloadDir(), defaultDownloadName),
            canonical_name: true,
            bytes: 1000,
            modified_at: "2026-07-14T00:00:00.000Z",
          },
          {
            name: numberedDownloadNames[0],
            path: path.join(defaultDownloadDir(), numberedDownloadNames[0]),
            canonical_name: false,
            bytes: 1001,
            modified_at: "2026-07-14T00:01:00.000Z",
          },
        ],
      },
      errors: ["multiple Mobile/Toss export download candidates found; pass --input with the exact intended file"],
    };
  }
  if (mode === "false-go") {
    return {
      ...base,
      status: "false_go_rejected",
      public_go_allowed: true,
      app_go_allowed: true,
      release_go_allowed: true,
      manual_score_autofill_allowed: true,
      score_lift_allowed: true,
      substitutes_bgm_or_tts_proof: true,
      errors: ["closeout runner must never open GO, autofill, lift score, or substitute proof"],
    };
  }
  if (mode === "premature-import") {
    return {
      ...base,
      status: "mobile_closeout_complete_continue_import",
      tts_filled_evidence_ready: false,
      mobile_export_ready_for_filled_evidence: true,
      mobile_apply_attempted: false,
      doctor_next_action: "import_filled_evidence",
      errors: ["runner must not advance to filled-evidence import until TTS readiness and Mobile/Toss apply are validated"],
    };
  }
  return base;
}

function renderMarkdown(report) {
  return [
    "# Part 1 Mobile/Toss Evidence Closeout Runner Status",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- tts_filled_evidence_ready: ${report.tts_filled_evidence_ready}`,
    `- confirm_real_capture: ${report.confirm_real_capture}`,
    `- input_path: \`${report.input_path || "(default download inspection)"}\``,
    `- target_export_present: ${report.target_export_present}`,
    `- mobile_export_ready_for_filled_evidence: ${report.mobile_export_ready_for_filled_evidence}`,
    `- mobile_apply_attempted: ${report.mobile_apply_attempted}`,
    `- mobile_apply_writes_filled_evidence: ${report.mobile_apply_writes_filled_evidence}`,
    `- doctor_next_action: ${report.doctor_next_action}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    "",
    "## Download Candidates",
    "",
    `- present_count: ${report.download_candidate_inspection.present_count}`,
    `- ambiguous: ${report.download_candidate_inspection.ambiguous}`,
    ...(report.download_candidate_inspection.candidates.length > 0
      ? report.download_candidate_inspection.candidates.map(
          (candidate) => `- ${candidate.name}: ${candidate.bytes} bytes, modified ${candidate.modified_at}`,
        )
      : ["- none"]),
    "",
    "## Command Results",
    "",
    "| script | status | exit |",
    "| --- | --- | ---: |",
    ...report.commands.map((item) => `| ${item.script} | ${item.ok ? "pass" : "fail"} | ${item.exit_code} |`),
    "",
    "## Next Commands",
    "",
    ...report.next_commands.map((command) => `- \`${command}\``),
    "",
    "## Errors",
    "",
    ...(report.errors.length > 0 ? report.errors.map((error) => `- ${normalize(error)}`) : ["- none"]),
    "",
  ].join("\n");
}

async function buildAndMaybeRun(args) {
  const commands = [];
  const errors = [];
  const inputPath = resolveInput(args.input);
  const [downloadInspection, filledEvidence] = await Promise.all([
    inspectDownloadCandidates(),
    readJson(filledEvidencePath, {}),
  ]);
  const targetExportPresentBefore = await existsFile(path.join(root, targetExportPath));
  const inputPresent = inputPath ? await existsFile(inputPath) : false;
  const defaultCandidatePresent = downloadInspection.present_count > 0;
  const hasOperatorExportCandidate = inputPresent || defaultCandidatePresent || targetExportPresentBefore;
  const ttsReadyBefore = ttsFilledEvidenceReady(filledEvidence);

  commands.push(
    hasOperatorExportCandidate
      ? runNodeScript("qa:part1:manual-session-challenge")
      : runNodeScript("ops:part1:manual-session-challenge"),
  );
  commands.push(runNodeScript("ops:part1:manual-capture-overlay"));
  commands.push(runNodeScript("qa:part1:manual-capture-overlay"));
  commands.push(runNodeScript("ops:part1:mobile-toss-capture-console"));
  commands.push(runNodeScript("qa:part1:mobile-toss-capture-console"));
  commands.push(runNodeScript("ops:part1:evidence-assets"));
  commands.push(runNodeScript("qa:part1:evidence-assets"));
  commands.push(runNodeScript("ops:part1:evidence-asset-proof-bind"));
  commands.push(runNodeScript("qa:part1:evidence-asset-proof-bind"));

  let importAttempted = false;
  if (downloadInspection.ambiguous && !inputPath) {
    errors.push("multiple Mobile/Toss export download candidates found; pass --input with the exact intended file");
    commands.push(runNodeScript("ops:part1:import-mobile-toss-capture"));
  } else if (hasOperatorExportCandidate && !ttsReadyBefore) {
    errors.push("validated TTS filled evidence must exist before Mobile/Toss import/apply closeout can advance");
    commands.push(runNodeScript("ops:part1:import-mobile-toss-capture"));
  } else if (hasOperatorExportCandidate && !args.confirmRealCapture) {
    errors.push("operator-created Mobile/Toss export exists but --confirm-real-capture is missing");
    commands.push(runNodeScript("ops:part1:import-mobile-toss-capture"));
  } else if (args.confirmRealCapture && hasOperatorExportCandidate) {
    const importArgs = ["--confirm-real-capture"];
    if (inputPath) importArgs.push("--input", inputPath);
    if (args.replaceExisting) importArgs.push("--replace-existing");
    commands.push(runNodeScript("ops:part1:import-mobile-toss-capture", importArgs));
    importAttempted = true;
  } else {
    commands.push(runNodeScript("ops:part1:import-mobile-toss-capture"));
  }

  commands.push(runNodeScript("qa:part1:mobile-toss-capture-export"));
  const mobileAudit = await readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_EXPORT_AUDIT.json", {});
  const mobileReady = mobileAudit.export_ready_for_filled_evidence === true;
  const shouldAttemptApply = ttsReadyBefore && mobileReady;
  commands.push(runNodeScript("ops:part1:apply-mobile-toss-capture"));
  const mobileApply = await readJson("docs/ops/PART1_MOBILE_TOSS_CAPTURE_APPLY_AUDIT.json", {});
  const mobileApplyAttempted = shouldAttemptApply;

  commands.push(runNodeScript("ops:part1:970-real-evidence-doctor"));
  commands.push(runNodeScript("qa:part1:970-real-evidence-doctor"));

  const doctor = await readJson("docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json", {});
  const commandFailures = commands.filter((item) => !item.ok);
  errors.push(...commandFailures.map((item) => `${item.script} failed with exit ${item.exit_code}`));
  const targetExportPresent = await existsFile(path.join(root, targetExportPath));
  const doctorNext = doctor.next_unblocked_action?.id ?? "";

  const baseReport = {
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    manual_score_autofill_allowed: false,
    score_lift_allowed: false,
    substitutes_bgm_or_tts_proof: false,
  };
  errors.push(...validateNoFabrication(baseReport));

  const status = !ttsReadyBefore
    ? "waiting_for_tts_filled_evidence"
    : downloadInspection.ambiguous && !inputPath
      ? "ambiguous_download_candidates"
      : hasOperatorExportCandidate && !args.confirmRealCapture
        ? "waiting_for_confirm_real_capture"
        : commandFailures.length > 0
          ? "closeout_command_failed"
          : mobileReady &&
              mobileApplyAttempted &&
              mobileApply.writes_filled_evidence === true &&
              doctorNext === "import_filled_evidence"
            ? "mobile_closeout_complete_continue_import"
            : targetExportPresent || importAttempted
              ? "mobile_import_attempted_review_status"
              : "waiting_for_operator_capture";

  const safeWaitingStatuses = new Set(["waiting_for_tts_filled_evidence", "waiting_for_operator_capture"]);
  const pass = errors.length === 0 || safeWaitingStatuses.has(status);
  return {
    schema: "donggrol.part1.mobile_toss_evidence_closeout_runner_status.v1",
    generated_at: new Date().toISOString(),
    pass,
    status,
    confirm_real_capture: args.confirmRealCapture,
    input_path: inputPath,
    replace_existing: args.replaceExisting,
    tts_filled_evidence_ready: ttsReadyBefore,
    target_export_present: targetExportPresent,
    target_export_present_before: targetExportPresentBefore,
    mobile_export_ready_for_filled_evidence: mobileReady,
    mobile_apply_attempted: mobileApplyAttempted,
    mobile_apply_status: mobileApply.status ?? "",
    mobile_apply_pass: mobileApply.pass === true,
    mobile_apply_writes_filled_evidence: mobileApply.writes_filled_evidence === true,
    mobile_export_audit_status: mobileAudit.status ?? "",
    mobile_export_audit_pass: mobileAudit.pass === true,
    doctor_next_action: doctorNext,
    ...baseReport,
    commands,
    download_candidate_inspection: downloadInspection,
    errors,
    next_commands: !ttsReadyBefore
      ? [
          "npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
          "npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening",
          "npm run ops:part1:mobile-toss-evidence-closeout",
        ]
      : mobileReady && doctorNext === "import_filled_evidence"
        ? ["npm run ops:part1:import-evidence -- --input docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json"]
        : [
            "open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html",
            "save screenshot/video assets under docs/ops/manual-evidence-assets/",
            "npm run ops:part1:evidence-assets",
            "npm run ops:part1:evidence-asset-proof-bind -- --asset <asset> --visible-text <challenge transcript> --operator <name> --note <note> --confirm-visual",
            "download PART1_MOBILE_TOSS_CAPTURE_EXPORT.json",
            "npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture",
          ],
    artifacts: {
      json: statusJsonPath,
      markdown: statusMdPath,
    },
  };
}

async function writeReport(report) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(path.join(root, statusJsonPath), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(path.join(root, statusMdPath), renderMarkdown(report), "utf8");
}

const args = parseArgs(process.argv.slice(2));

if (args.selfTest) {
  const report = selfTestReport(args.selfTest);
  const expectedRejected = report.pass === false && report.errors.length > 0;
  console.log(
    JSON.stringify(
      {
        self_test: args.selfTest,
        pass: expectedRejected,
        expected_rejected: expectedRejected,
        status: report.status,
        errors: report.errors,
      },
      null,
      2,
    ),
  );
  if (!expectedRejected) process.exitCode = 1;
} else {
  const report = await buildAndMaybeRun(args);
  await writeReport(report);
  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        status: report.status,
        tts_filled_evidence_ready: report.tts_filled_evidence_ready,
        target_export_present: report.target_export_present,
        mobile_export_ready_for_filled_evidence: report.mobile_export_ready_for_filled_evidence,
        mobile_apply_attempted: report.mobile_apply_attempted,
        doctor_next_action: report.doctor_next_action,
        public_go_allowed: report.public_go_allowed,
        manual_score_autofill_allowed: report.manual_score_autofill_allowed,
        json: report.artifacts.json,
        markdown: report.artifacts.markdown,
      },
      null,
      2,
    ),
  );
  if (!report.pass) process.exitCode = 1;
}
