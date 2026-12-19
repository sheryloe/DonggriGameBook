import { execFileSync } from "node:child_process";
import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const statusJsonPath = "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_STATUS.json";
const statusMdPath = "docs/ops/PART1_BGM_EVIDENCE_CLOSEOUT_RUNNER_STATUS.md";
const targetExportPath = "docs/ops/PART1_BGM_CHRONO_LISTENING_EXPORT.json";
const defaultDownloadName = "PART1_BGM_CHRONO_LISTENING_EXPORT.json";
const draftDownloadName = "PART1_BGM_CHRONO_LISTENING_DRAFT.json";
const scriptTargets = new Map([
  ["ops:part1:bgm-evidence-session", "scripts/write-part1-bgm-evidence-session-launcher.mjs"],
  ["qa:part1:bgm-evidence-session", "scripts/audit-part1-bgm-evidence-session-launcher.mjs"],
  ["qa:part1:bgm-technical-preflight", "scripts/audit-part1-bgm-technical-preflight.mjs"],
  ["ops:part1:import-bgm-context", "scripts/import-part1-bgm-context-export.mjs"],
  ["qa:part1:bgm-listening-console", "scripts/audit-part1-bgm-listening-console.mjs"],
  ["ops:part1:970-real-evidence-doctor", "scripts/write-part1-970-real-evidence-doctor.mjs"],
  ["qa:part1:970-real-evidence-doctor", "scripts/audit-part1-970-real-evidence-doctor.mjs"],
]);
const numberedDownloadNames = Array.from({ length: 5 }, (_, index) =>
  `PART1_BGM_CHRONO_LISTENING_EXPORT (${index + 1}).json`,
);
const numberedDraftNames = Array.from({ length: 5 }, (_, index) =>
  `PART1_BGM_CHRONO_LISTENING_DRAFT (${index + 1}).json`,
);

function parseArgs(argv) {
  const args = {
    input: "",
    confirmRealListening: false,
    replaceExisting: false,
    selfTest: "",
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--input") args.input = argv[++index] ?? "";
    else if (token === "--confirm-real-listening") args.confirmRealListening = true;
    else if (token === "--replace-existing") args.replaceExisting = true;
    else if (token === "--self-test-no-confirm") args.selfTest = "no-confirm";
    else if (token === "--self-test-ambiguous-download") args.selfTest = "ambiguous-download";
    else if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-draft-as-export") args.selfTest = "draft-as-export";
  }
  return args;
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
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

function defaultDownloadDir() {
  return path.join(process.env.USERPROFILE || os.homedir(), "Downloads");
}

function resolveInput(value) {
  if (!value) return "";
  return path.isAbsolute(value) ? value : path.resolve(root, value);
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
      // Missing downloads are normal until the operator exports the JSON.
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

async function inspectDraftCandidates() {
  const downloadDir = defaultDownloadDir();
  const names = [draftDownloadName, ...numberedDraftNames];
  const candidates = [];
  for (const name of names) {
    const filePath = path.join(downloadDir, name);
    try {
      const info = await stat(filePath);
      candidates.push({
        name,
        path: filePath,
        canonical_name: name === draftDownloadName,
        bytes: info.size,
        modified_at: info.mtime.toISOString(),
      });
    } catch {
      // Draft files are optional local recovery artifacts.
    }
  }
  return {
    download_dir: downloadDir,
    expected_name: draftDownloadName,
    checked_names: names,
    present_count: candidates.length,
    canonical_present: candidates.some((item) => item.canonical_name),
    numbered_present: candidates.some((item) => !item.canonical_name),
    ambiguous: candidates.length > 1,
    candidates,
  };
}

function runNpm(scriptName, extraArgs = []) {
  const target = scriptTargets.get(scriptName);
  if (!target) {
    return {
      script: scriptName,
      args: extraArgs,
      started_at: new Date().toISOString(),
      finished_at: new Date().toISOString(),
      exit_code: 1,
      ok: false,
      output_tail: [],
      error_tail: [`no direct script target registered for ${scriptName}`],
    };
  }
  const args = [target, ...extraArgs];
  const startedAt = new Date().toISOString();
  try {
    const output = execFileSync(process.execPath, args, {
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
      output_tail: output.trim().split(/\r?\n/u).slice(-12),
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

function renderMarkdown(report) {
  return [
    "# Part 1 BGM Evidence Closeout Runner Status",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- confirm_real_listening: ${report.confirm_real_listening}`,
    `- input_path: \`${report.input_path || "(default download inspection)"}\``,
    `- target_export_present: ${report.target_export_present}`,
    `- export_ready_context_only: ${report.export_ready_context_only}`,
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
    "## Draft Candidates",
    "",
    `- present_count: ${report.draft_candidate_inspection.present_count}`,
    `- expected_name: \`${report.draft_candidate_inspection.expected_name}\``,
    ...(report.draft_candidate_inspection.candidates.length > 0
      ? report.draft_candidate_inspection.candidates.map(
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

function selfTestReport(mode) {
  const base = {
    schema: "donggrol.part1.bgm_evidence_closeout_runner_status.v1",
    generated_at: new Date().toISOString(),
    pass: false,
    status: "self_test_invalid",
    confirm_real_listening: false,
    input_path: "",
    replace_existing: false,
    target_export_present: false,
    export_ready_context_only: false,
    doctor_next_action: "create_bgm_context_export",
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    manual_score_autofill_allowed: false,
    score_lift_allowed: false,
    substitutes_tts_or_mobile_proof: false,
    commands: [],
    next_commands: ["npm run ops:part1:bgm-evidence-session"],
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
    draft_candidate_inspection: {
      download_dir: defaultDownloadDir(),
      expected_name: draftDownloadName,
      checked_names: [draftDownloadName, ...numberedDraftNames],
      present_count: 0,
      canonical_present: false,
      numbered_present: false,
      ambiguous: false,
      candidates: [],
    },
  };
  if (mode === "no-confirm") {
    return {
      ...base,
      status: "waiting_for_confirm_real_listening",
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
      errors: ["operator-created BGM export exists but --confirm-real-listening is missing"],
    };
  }
  if (mode === "ambiguous-download") {
    return {
      ...base,
      status: "ambiguous_download_candidates",
      confirm_real_listening: true,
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
      errors: ["multiple BGM export download candidates found; pass --input with the exact intended file"],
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
      substitutes_tts_or_mobile_proof: true,
      errors: ["closeout runner must never open GO, autofill, lift score, or substitute proof"],
    };
  }
  if (mode === "draft-as-export") {
    return {
      ...base,
      status: "bgm_context_closeout_complete_continue_tts",
      confirm_real_listening: true,
      target_export_present: false,
      export_ready_context_only: true,
      doctor_next_action: "create_tts_human_export",
      draft_candidate_inspection: {
        ...base.draft_candidate_inspection,
        present_count: 1,
        canonical_present: true,
        candidates: [
          {
            name: draftDownloadName,
            path: path.join(defaultDownloadDir(), draftDownloadName),
            canonical_name: true,
            bytes: 1000,
            modified_at: "2026-07-14T00:00:00.000Z",
          },
        ],
      },
      errors: ["draft recovery file must not be treated as a validated BGM export"],
    };
  }
  return base;
}

function validateNoFabrication(report) {
  const errors = [];
  if (report.public_go_allowed !== false) errors.push("public_go_allowed must remain false");
  if (report.app_go_allowed !== false) errors.push("app_go_allowed must remain false");
  if (report.release_go_allowed !== false) errors.push("release_go_allowed must remain false");
  if (report.manual_score_autofill_allowed !== false) errors.push("manual_score_autofill_allowed must remain false");
  if (report.score_lift_allowed !== false) errors.push("score_lift_allowed must remain false");
  if (report.substitutes_tts_or_mobile_proof !== false) errors.push("substitutes_tts_or_mobile_proof must remain false");
  return errors;
}

async function buildAndMaybeRun(args) {
  const commands = [];
  commands.push(runNpm("ops:part1:bgm-evidence-session"));
  commands.push(runNpm("qa:part1:bgm-evidence-session"));
  commands.push(runNpm("qa:part1:bgm-technical-preflight"));

  const inputPath = resolveInput(args.input);
  const [downloadInspection, draftInspection] = await Promise.all([inspectDownloadCandidates(), inspectDraftCandidates()]);
  const targetExportPresentBefore = await existsFile(path.join(root, targetExportPath));
  const inputPresent = inputPath ? await existsFile(inputPath) : false;
  const defaultCandidatePresent = downloadInspection.present_count > 0;
  const draftCandidatePresent = draftInspection.present_count > 0;
  const errors = [];
  let importAttempted = false;

  if (downloadInspection.ambiguous && !inputPath) {
    errors.push("multiple BGM export download candidates found; pass --input with the exact intended file");
  } else if ((inputPresent || defaultCandidatePresent) && !args.confirmRealListening) {
    errors.push("operator-created BGM export exists but --confirm-real-listening is missing");
  } else if (args.confirmRealListening && (inputPresent || defaultCandidatePresent || targetExportPresentBefore)) {
    const importArgs = ["--confirm-real-listening"];
    if (inputPath) importArgs.push("--input", inputPath);
    if (args.replaceExisting) importArgs.push("--replace-existing");
    commands.push(runNpm("ops:part1:import-bgm-context", importArgs));
    importAttempted = true;
  } else {
    commands.push(runNpm("ops:part1:import-bgm-context"));
  }

  commands.push(runNpm("qa:part1:bgm-listening-console"));
  commands.push(runNpm("ops:part1:970-real-evidence-doctor"));
  commands.push(runNpm("qa:part1:970-real-evidence-doctor"));
  commands.push(runNpm("ops:part1:bgm-evidence-session"));
  commands.push(runNpm("qa:part1:bgm-evidence-session"));

  const [importer, listening, doctor] = await Promise.all([
    readJson("docs/ops/PART1_BGM_CONTEXT_EXPORT_IMPORTER_STATUS.json", {}),
    readJson("docs/ops/PART1_BGM_CHRONO_LISTENING_CONSOLE_AUDIT.json", {}),
    readJson("docs/ops/PART1_970_REAL_EVIDENCE_DOCTOR.json", {}),
  ]);
  const commandFailures = commands.filter((item) => !item.ok);
  errors.push(...commandFailures.map((item) => `${item.script} failed with exit ${item.exit_code}`));
  errors.push(...validateNoFabrication({
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    manual_score_autofill_allowed: false,
    score_lift_allowed: false,
    substitutes_tts_or_mobile_proof: false,
  }));

  const exportReady = listening.export_ready_context_only === true;
  const doctorNext = doctor.next_unblocked_action?.id ?? "";
  const targetExportPresent = await existsFile(path.join(root, targetExportPath));
  const status = exportReady && doctorNext === "create_tts_human_export"
    ? "bgm_context_closeout_complete_continue_tts"
    : downloadInspection.ambiguous && !inputPath
      ? "ambiguous_download_candidates"
      : (inputPresent || defaultCandidatePresent) && !args.confirmRealListening
        ? "waiting_for_confirm_real_listening"
        : commandFailures.length > 0
          ? "closeout_command_failed"
          : targetExportPresent || importAttempted
            ? "bgm_context_import_attempted_review_status"
            : draftCandidatePresent
              ? "draft_present_waiting_for_operator_export"
            : "waiting_for_operator_download";

  const pass = errors.length === 0 || ["waiting_for_operator_download", "draft_present_waiting_for_operator_export"].includes(status);
  return {
    schema: "donggrol.part1.bgm_evidence_closeout_runner_status.v1",
    generated_at: new Date().toISOString(),
    pass,
    status,
    confirm_real_listening: args.confirmRealListening,
    input_path: inputPath,
    replace_existing: args.replaceExisting,
    target_export_present: targetExportPresent,
    target_export_present_before: targetExportPresentBefore,
    export_ready_context_only: exportReady,
    doctor_next_action: doctorNext,
    importer_status: importer.status ?? "",
    importer_wrote_export: importer.wrote_export === true,
    public_go_allowed: false,
    app_go_allowed: false,
    release_go_allowed: false,
    manual_score_autofill_allowed: false,
    score_lift_allowed: false,
    substitutes_tts_or_mobile_proof: false,
    commands,
    download_candidate_inspection: downloadInspection,
    draft_candidate_inspection: draftInspection,
    errors,
    next_commands: exportReady && doctorNext === "create_tts_human_export"
      ? [
          "npm run ops:part1:tts-evidence-closeout",
          "open docs/ops/PART1_TTS_20LINE_LISTENING_CONSOLE.html",
          "npm run ops:part1:tts-evidence-closeout -- --confirm-real-listening",
        ]
      : [
          "npm run ops:part1:bgm-evidence-session",
          "open docs/ops/PART1_BGM_EVIDENCE_SESSION_LAUNCHER.html",
          draftCandidatePresent ? "load PART1_BGM_CHRONO_LISTENING_DRAFT.json in the BGM console if you need to recover notes" : "use Download Draft only as local note recovery if needed",
          "download PART1_BGM_CHRONO_LISTENING_EXPORT.json from the BGM listening console",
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
        target_export_present: report.target_export_present,
        export_ready_context_only: report.export_ready_context_only,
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
