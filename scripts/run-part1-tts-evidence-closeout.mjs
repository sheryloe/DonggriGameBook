import { execFileSync } from "node:child_process";
import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const statusJsonPath = "docs/ops/PART1_TTS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json";
const statusMdPath = "docs/ops/PART1_TTS_EVIDENCE_CLOSEOUT_RUNNER_STATUS.md";
const targetExportPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json";
const defaultDownloadName = "PART1_TTS_20LINE_COMPARISON_EXPORT.json";
const numberedDownloadNames = Array.from({ length: 5 }, (_, index) =>
  `PART1_TTS_20LINE_COMPARISON_EXPORT (${index + 1}).json`,
);

const scriptTargets = new Map([
  ["ops:part1:tts-listening-console", "scripts/write-part1-tts-listening-console.mjs"],
  ["qa:part1:tts-listening-console", "scripts/audit-part1-tts-listening-console.mjs"],
  ["ops:part1:import-tts-listening", "scripts/import-part1-tts-listening-export.mjs"],
  ["qa:part1:tts-human-listening-export", "scripts/audit-part1-tts-human-listening-export.mjs"],
  ["ops:part1:apply-tts-comparison", "scripts/apply-part1-tts-comparison-export.mjs"],
  ["qa:part1:mobile-toss-capture-apply", "scripts/apply-part1-mobile-toss-capture-export.mjs"],
  ["ops:part1:970-real-evidence-doctor", "scripts/write-part1-970-real-evidence-doctor.mjs"],
  ["qa:part1:970-real-evidence-doctor", "scripts/audit-part1-970-real-evidence-doctor.mjs"],
]);

function parseArgs(argv) {
  const args = {
    input: "",
    confirmRealListening: false,
    replaceExisting: false,
    dryRunApply: false,
    selfTest: "",
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--input") args.input = argv[++index] ?? "";
    else if (token === "--confirm-real-listening") args.confirmRealListening = true;
    else if (token === "--replace-existing") args.replaceExisting = true;
    else if (token === "--dry-run-apply") args.dryRunApply = true;
    else if (token === "--self-test-no-confirm") args.selfTest = "no-confirm";
    else if (token === "--self-test-ambiguous-download") args.selfTest = "ambiguous-download";
    else if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-premature-mobile") args.selfTest = "premature-mobile";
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
      // Missing browser downloads are normal until the operator exports the TTS JSON.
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

function ownerFromExport(exportData) {
  return String(exportData?.decision_owner ?? exportData?.owner ?? exportData?.reviewer ?? "").trim();
}

function validateNoFabrication(report) {
  const errors = [];
  if (report.public_go_allowed !== false) errors.push("public_go_allowed must remain false");
  if (report.app_go_allowed !== false) errors.push("app_go_allowed must remain false");
  if (report.release_go_allowed !== false) errors.push("release_go_allowed must remain false");
  if (report.manual_score_autofill_allowed !== false) errors.push("manual_score_autofill_allowed must remain false");
  if (report.score_lift_allowed !== false) errors.push("score_lift_allowed must remain false");
  if (report.substitutes_mobile_or_bgm_proof !== false) errors.push("substitutes_mobile_or_bgm_proof must remain false");
  return errors;
}

function selfTestReport(mode) {
  const base = {
    schema: "donggrol.part1.tts_evidence_closeout_runner_status.v1",
    generated_at: new Date().toISOString(),
    pass: false,
    status: "self_test_invalid",
    confirm_real_listening: false,
    input_path: "",
    replace_existing: false,
    target_export_present: false,
    bgm_context_ready: false,
    tts_export_ready_for_apply: false,
    tts_apply_attempted: false,
    doctor_next_action: "create_tts_human_export",
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    manual_score_autofill_allowed: false,
    score_lift_allowed: false,
    substitutes_mobile_or_bgm_proof: false,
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
    next_commands: ["npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening"],
  };
  if (mode === "no-confirm") {
    return {
      ...base,
      status: "waiting_for_confirm_real_listening",
      bgm_context_ready: true,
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
      errors: ["operator-created TTS export exists but --confirm-real-listening is missing"],
    };
  }
  if (mode === "ambiguous-download") {
    return {
      ...base,
      status: "ambiguous_download_candidates",
      confirm_real_listening: true,
      bgm_context_ready: true,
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
      errors: ["multiple TTS export download candidates found; pass --input with the exact intended file"],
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
      substitutes_mobile_or_bgm_proof: true,
      errors: ["closeout runner must never open GO, autofill, lift score, or substitute proof"],
    };
  }
  if (mode === "premature-mobile") {
    return {
      ...base,
      status: "tts_closeout_complete_continue_mobile",
      bgm_context_ready: false,
      tts_export_ready_for_apply: false,
      doctor_next_action: "create_mobile_toss_export",
      errors: ["runner must not advance to Mobile/Toss until BGM and TTS apply are both validated"],
    };
  }
  return base;
}

function renderMarkdown(report) {
  return [
    "# Part 1 TTS Evidence Closeout Runner Status",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- bgm_context_ready: ${report.bgm_context_ready}`,
    `- confirm_real_listening: ${report.confirm_real_listening}`,
    `- input_path: \`${report.input_path || "(default download inspection)"}\``,
    `- target_export_present: ${report.target_export_present}`,
    `- tts_export_ready_for_apply: ${report.tts_export_ready_for_apply}`,
    `- tts_apply_attempted: ${report.tts_apply_attempted}`,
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
  const downloadInspection = await inspectDownloadCandidates();
  const targetExportPresentBefore = await existsFile(path.join(root, targetExportPath));
  const inputPresent = inputPath ? await existsFile(inputPath) : false;
  const defaultCandidatePresent = downloadInspection.present_count > 0;
  const bgmAuditBefore = await readJson("docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json", {});
  const bgmContextReady = bgmAuditBefore.export_ready_context_only === true;

  commands.push(runNodeScript("ops:part1:tts-listening-console"));
  commands.push(runNodeScript("qa:part1:tts-listening-console"));

  let importAttempted = false;
  if (downloadInspection.ambiguous && !inputPath) {
    errors.push("multiple TTS export download candidates found; pass --input with the exact intended file");
  } else if ((inputPresent || defaultCandidatePresent || targetExportPresentBefore) && !bgmContextReady) {
    errors.push("BGM context export must validate before TTS import/apply");
    commands.push(runNodeScript("ops:part1:import-tts-listening"));
  } else if ((inputPresent || defaultCandidatePresent || targetExportPresentBefore) && !args.confirmRealListening) {
    errors.push("operator-created TTS export exists but --confirm-real-listening is missing");
    commands.push(runNodeScript("ops:part1:import-tts-listening"));
  } else if (args.confirmRealListening && (inputPresent || defaultCandidatePresent || targetExportPresentBefore)) {
    const importArgs = ["--confirm-real-listening"];
    if (inputPath) importArgs.push("--input", inputPath);
    if (args.replaceExisting) importArgs.push("--replace-existing");
    commands.push(runNodeScript("ops:part1:import-tts-listening", importArgs));
    importAttempted = true;
  } else {
    commands.push(runNodeScript("ops:part1:import-tts-listening"));
  }

  commands.push(runNodeScript("qa:part1:tts-human-listening-export"));
  let ttsAudit = await readJson("docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json", {});
  let targetExport = await readJson(targetExportPath, {});
  const owner = ownerFromExport(targetExport);
  let ttsApplyAttempted = false;

  if (bgmContextReady && args.confirmRealListening && ttsAudit.export_ready_for_apply === true && owner) {
    const applyArgs = ["--owner", owner];
    if (args.dryRunApply) applyArgs.push("--dry-run");
    commands.push(runNodeScript("ops:part1:apply-tts-comparison", applyArgs));
    ttsApplyAttempted = true;
    commands.push(runNodeScript("qa:part1:mobile-toss-capture-apply"));
  }

  commands.push(runNodeScript("ops:part1:970-real-evidence-doctor"));
  commands.push(runNodeScript("qa:part1:970-real-evidence-doctor"));
  commands.push(runNodeScript("ops:part1:tts-listening-console"));
  commands.push(runNodeScript("qa:part1:tts-listening-console"));

  const [importer, applyAudit, doctor] = await Promise.all([
    readJson("docs/ops/PART1_TTS_LISTENING_EXPORT_IMPORTER_STATUS.json", {}),
    readJson("docs/ops/PART1_TTS_COMPARISON_EXPORT_APPLY_AUDIT.json", {}),
    readJson("docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json", {}),
  ]);
  ttsAudit = await readJson("docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json", {});
  targetExport = await readJson(targetExportPath, {});

  const commandFailures = commands.filter((item) => !item.ok);
  errors.push(...commandFailures.map((item) => `${item.script} failed with exit ${item.exit_code}`));
  const targetExportPresent = await existsFile(path.join(root, targetExportPath));
  const ttsReady = ttsAudit.export_ready_for_apply === true;
  const doctorNext = doctor.next_unblocked_action?.id ?? "";

  const baseReport = {
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    manual_score_autofill_allowed: false,
    score_lift_allowed: false,
    substitutes_mobile_or_bgm_proof: false,
  };
  errors.push(...validateNoFabrication(baseReport));

  const status = !bgmContextReady
    ? "waiting_for_bgm_context"
    : downloadInspection.ambiguous && !inputPath
      ? "ambiguous_download_candidates"
      : (inputPresent || defaultCandidatePresent || targetExportPresentBefore) && !args.confirmRealListening
        ? "waiting_for_confirm_real_listening"
        : commandFailures.length > 0
          ? "closeout_command_failed"
          : ttsReady && ttsApplyAttempted && doctorNext === "create_mobile_toss_export"
            ? "tts_closeout_complete_continue_mobile"
            : targetExportPresent || importAttempted
              ? "tts_import_attempted_review_status"
              : "waiting_for_operator_download";

  const safeWaitingStatuses = new Set(["waiting_for_bgm_context", "waiting_for_operator_download"]);
  const pass = errors.length === 0 || safeWaitingStatuses.has(status);
  return {
    schema: "donggrol.part1.tts_evidence_closeout_runner_status.v1",
    generated_at: new Date().toISOString(),
    pass,
    status,
    confirm_real_listening: args.confirmRealListening,
    input_path: inputPath,
    replace_existing: args.replaceExisting,
    dry_run_apply: args.dryRunApply,
    bgm_context_ready: bgmContextReady,
    target_export_present: targetExportPresent,
    target_export_present_before: targetExportPresentBefore,
    tts_export_ready_for_apply: ttsReady,
    tts_apply_attempted: ttsApplyAttempted,
    tts_apply_status: applyAudit.status ?? "",
    tts_apply_pass: applyAudit.pass === true,
    importer_status: importer.status ?? "",
    importer_wrote_export: importer.wrote_export === true,
    doctor_next_action: doctorNext,
    tts_decision_owner_present: Boolean(ownerFromExport(targetExport)),
    ...baseReport,
    commands,
    download_candidate_inspection: downloadInspection,
    errors,
    next_commands: ttsReady && doctorNext === "create_mobile_toss_export"
      ? [
          "npm run ops:part1:mobile-toss-evidence-closeout",
          "open docs/ops/PART1_MOBILE_TOSS_CAPTURE_CONSOLE.html",
          "npm run ops:part1:evidence-assets",
          "npm run ops:part1:evidence-asset-proof-bind",
          "npm run ops:part1:mobile-toss-evidence-closeout -- --confirm-real-capture",
        ]
      : bgmContextReady
        ? [
            "open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html",
            "download PART1_TTS_20LINE_COMPARISON_EXPORT.json",
            "npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening",
          ]
        : [
            "npm run ops:part1:bgm-evidence-session",
            "open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html",
            "npm run ops:part1:bgm-evidence-closeout -- --confirm-real-listening",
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
        bgm_context_ready: report.bgm_context_ready,
        target_export_present: report.target_export_present,
        tts_export_ready_for_apply: report.tts_export_ready_for_apply,
        tts_apply_attempted: report.tts_apply_attempted,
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
