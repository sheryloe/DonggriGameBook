import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const planPath = "docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.json";
const promptPath = "docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.md";
const usageLogPath = "docs/ops/PART1_GEMINI_USAGE_LOG.json";
const auditJsonPath = path.join(outputDir, "PART1_POST_MANUAL_GEMINI_REVIEW_RUN_AUDIT.json");
const auditMdPath = path.join(outputDir, "PART1_POST_MANUAL_GEMINI_REVIEW_RUN_AUDIT.md");

function parseArgs(argv) {
  return {
    execute: argv.includes("--execute"),
    selfTestReadyFixture: argv.includes("--self-test-ready-fixture"),
  };
}

async function readJson(relativePath, fallback = null) {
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

async function appendUsage(entry) {
  const current = await readJson(usageLogPath, []);
  const next = Array.isArray(current) ? current : [];
  next.push(entry);
  await writeFile(path.join(root, usageLogPath), `${JSON.stringify(next, null, 2)}\n`, "utf8");
}

function runId(modelRole) {
  const stamp = new Date().toISOString().replace(/[-:]/gu, "").replace(/\.\d{3}Z$/u, "Z");
  return `part1-gemini-${modelRole}-director-98-post-manual-${stamp}`;
}

function sha256Text(text) {
  return crypto.createHash("sha256").update(String(text ?? ""), "utf8").digest("hex");
}

function runGemini({ runIdValue, model, prompt, outputArtifact, errorArtifact, metaArtifact }) {
  const startedAt = new Date().toISOString();
  const versionResult = spawnSync("gemini", ["--version"], {
    cwd: root,
    encoding: "utf8",
    shell: false,
  });
  const result = spawnSync("gemini", ["-m", model, "--approval-mode", "plan", "--skip-trust"], {
    cwd: root,
    encoding: "utf8",
    shell: false,
    input: prompt,
  });
  const endedAt = new Date().toISOString();
  const stdout = result.stdout ?? "";
  const stderr = result.stderr ?? "";
  const exitCode = typeof result.status === "number" ? result.status : 1;
  const meta = {
    run_id: runIdValue,
    model,
    prompt_scope: "DonggrolGameBook Part 1 CH01-CH05 post-manual 98+ director review",
    input_artifact: promptPath,
    output_artifact: outputArtifact,
    error_artifact: errorArtifact,
    meta_artifact: metaArtifact,
    started_at: startedAt,
    ended_at: endedAt,
    cli_version: (versionResult.stdout || versionResult.stderr || "").trim() || "unknown",
    exit_code: exitCode,
    usage: { status: "usage_unavailable" },
    prompt_sha256: sha256Text(prompt),
    output_sha256: sha256Text(stdout),
    error_sha256: sha256Text(stderr),
  };
  return { stdout, stderr, meta, exitCode };
}

function artifactTriplet(role) {
  return {
    output: `docs/ops/PART1_GEMINI_${role}_DIRECTOR_98_POST_MANUAL.md`,
    error: `docs/ops/PART1_GEMINI_${role}_DIRECTOR_98_POST_MANUAL.err.txt`,
    meta: `docs/ops/PART1_GEMINI_${role}_DIRECTOR_98_POST_MANUAL.meta.json`,
  };
}

async function writeRunArtifacts(run) {
  await writeFile(path.join(root, run.meta.output_artifact), run.stdout, "utf8");
  await writeFile(path.join(root, run.meta.error_artifact), run.stderr, "utf8");
  await writeFile(path.join(root, run.meta.meta_artifact), `${JSON.stringify(run.meta, null, 2)}\n`, "utf8");
  await appendUsage({
    run_id: run.meta.run_id,
    model: run.meta.model,
    prompt_scope: run.meta.prompt_scope,
    input_artifact: run.meta.input_artifact,
    output_artifact: run.meta.output_artifact,
    error_artifact: run.meta.error_artifact,
    meta_artifact: run.meta.meta_artifact,
    started_at: run.meta.started_at,
    ended_at: run.meta.ended_at,
    cli_version: run.meta.cli_version,
    exit_code: run.meta.exit_code,
    usage: run.meta.usage,
  });
}

function markdown(report) {
  return [
    "# Part 1 Post-Manual Gemini Review Runner Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- runner_status: ${report.runner_status}`,
    `- execute: ${report.execute}`,
    `- ready_for_post_manual_review: ${report.ready_for_post_manual_review}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    "",
    "## Commands",
    "",
    ...report.planned_runs.map((item) => `- ${item.role}: ${item.model} -> ${item.output_artifact}`),
    "",
    "## Result",
    "",
    report.note,
    "",
  ].join("\n");
}

const args = parseArgs(process.argv.slice(2));
await mkdir(outputDir, { recursive: true });

const plan = await readJson(planPath, {});
if (args.selfTestReadyFixture) {
  plan.ready_for_post_manual_review = true;
}
const prompt = await readText(promptPath);
const flashPreferred = artifactTriplet("FLASH");
const flashFallback = artifactTriplet("FLASH_FALLBACK");
const pro = artifactTriplet("PRO");
const plannedRuns = [
  {
    role: "flash_preferred",
    model: "gemini-3-flash-preview",
    output_artifact: flashPreferred.output,
    error_artifact: flashPreferred.error,
    meta_artifact: flashPreferred.meta,
  },
  {
    role: "flash_fallback",
    model: "gemini-2.5-flash",
    output_artifact: flashFallback.output,
    error_artifact: flashFallback.error,
    meta_artifact: flashFallback.meta,
  },
  {
    role: "pro_final",
    model: "gemini-3.1-pro-preview",
    output_artifact: pro.output,
    error_artifact: pro.error,
    meta_artifact: pro.meta,
  },
];

let runnerStatus = "hard_stopped_manual_evidence_pending";
let note = "ready_for_post_manual_review=false, so the runner did not call Gemini and did not create Public GO evidence.";
let executedRuns = [];

if (plan.ready_for_post_manual_review === true && !args.execute) {
  runnerStatus = "dry_run_ready_execute_required";
  note = "Post-manual evidence appears ready, but --execute was not provided. Gemini was not called and Public GO was not claimed.";
} else if (plan.ready_for_post_manual_review === true && args.execute) {
  const flashRun = runGemini({
    runIdValue: runId("flash"),
    model: "gemini-3-flash-preview",
    prompt,
    outputArtifact: flashPreferred.output,
    errorArtifact: flashPreferred.error,
    metaArtifact: flashPreferred.meta,
  });
  await writeRunArtifacts(flashRun);
  executedRuns.push(flashRun.meta);

  if (flashRun.exitCode !== 0) {
    const fallbackRun = runGemini({
      runIdValue: runId("flash-fallback"),
      model: "gemini-2.5-flash",
      prompt,
      outputArtifact: flashFallback.output,
      errorArtifact: flashFallback.error,
      metaArtifact: flashFallback.meta,
    });
    await writeRunArtifacts(fallbackRun);
    executedRuns.push(fallbackRun.meta);
  }

  const proRun = runGemini({
    runIdValue: runId("pro"),
    model: "gemini-3.1-pro-preview",
    prompt,
    outputArtifact: pro.output,
    errorArtifact: pro.error,
    metaArtifact: pro.meta,
  });
  await writeRunArtifacts(proRun);
  executedRuns.push(proRun.meta);

  runnerStatus = "executed_review_outputs_written_status_artifact_still_required";
  note =
    "Gemini output and usage-log entries were written. A reviewer/status synthesis must still create docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json and pass the post-manual verifier.";
}

const report = {
  schema: "donggrol.part1.post_manual_gemini_review_runner_audit.v1",
  generated_at: new Date().toISOString(),
  pass: true,
  execute: args.execute,
  ready_for_post_manual_review: plan.ready_for_post_manual_review === true,
  runner_status: runnerStatus,
  public_go_allowed: false,
  plan: planPath,
  prompt: promptPath,
  usage_log_artifact: usageLogPath,
  required_output_artifact: plan.required_output_artifact ?? "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
  planned_runs: plannedRuns,
  executed_runs: executedRuns,
  note,
};

await writeFile(auditJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(auditMdPath, markdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      runner_status: report.runner_status,
      execute: report.execute,
      ready_for_post_manual_review: report.ready_for_post_manual_review,
      public_go_allowed: report.public_go_allowed,
      planned_runs: report.planned_runs.length,
      executed_runs: report.executed_runs.length,
      json: path.relative(root, auditJsonPath),
      markdown: path.relative(root, auditMdPath),
    },
    null,
    2,
  ),
);
