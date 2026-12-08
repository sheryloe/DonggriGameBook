import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_POST_MANUAL_GEMINI_REVIEW_RUNNER_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_POST_MANUAL_GEMINI_REVIEW_RUNNER_AUDIT.md");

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

function check(id, requirement, passed, evidence, artifact) {
  return { id, status: passed ? "pass" : "fail", requirement, evidence, artifact };
}

function markdown(report) {
  return [
    "# Part 1 Post-Manual Gemini Review Runner Contract Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    "",
    "| ID | status | requirement | evidence |",
    "| --- | --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${item.requirement} | ${String(item.evidence).replaceAll("|", "/")} |`),
    "",
    "This audit proves the runner contract and hard-stop behavior only. It does not prove Public GO or replace real post-manual Gemini/director review.",
    "",
  ].join("\n");
}

const [packageJson, plan, runnerSource] = await Promise.all([
  readJson("package.json", { scripts: {} }),
  readJson("docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.json", {}),
  readText("scripts/run-part1-post-manual-gemini-review.mjs"),
]);

const hardStopRun = spawnSync(process.execPath, ["scripts/run-part1-post-manual-gemini-review.mjs"], {
  cwd: root,
  encoding: "utf8",
  shell: false,
});
const hardStopParsed = parseLastJson(hardStopRun.stdout);
const runnerAudit = await readJson("docs/ops/PART1_POST_MANUAL_GEMINI_REVIEW_RUN_AUDIT.json", {});

const checks = [
  check(
    "GEMINI-RUNNER-001",
    "package scripts expose post-manual Gemini runner ops and QA commands.",
    packageJson.scripts?.["ops:part1:post-manual-gemini-review"] === "node scripts/run-part1-post-manual-gemini-review.mjs" &&
      packageJson.scripts?.["qa:part1:post-manual-gemini-review-runner"] === "node scripts/audit-part1-post-manual-gemini-review-runner.mjs",
    `ops=${packageJson.scripts?.["ops:part1:post-manual-gemini-review"]}, qa=${packageJson.scripts?.["qa:part1:post-manual-gemini-review-runner"]}`,
    "package.json",
  ),
  check(
    "GEMINI-RUNNER-002",
    "runner hard-stops without calling Gemini while manual evidence is pending.",
    hardStopRun.status === 0 &&
      hardStopParsed?.runner_status === "hard_stopped_manual_evidence_pending" &&
      hardStopParsed?.ready_for_post_manual_review === false &&
      hardStopParsed?.executed_runs === 0 &&
      runnerAudit.public_go_allowed === false,
    `exit=${hardStopRun.status}, status=${hardStopParsed?.runner_status}, executed=${hardStopParsed?.executed_runs}`,
    "scripts/run-part1-post-manual-gemini-review.mjs",
  ),
  check(
    "GEMINI-RUNNER-003",
    "runner source supports Flash preferred, Flash fallback, Pro final, usage log, and usage_unavailable records.",
    ["gemini-3-flash-preview", "gemini-2.5-flash", "gemini-3.1-pro-preview", "PART1_GEMINI_USAGE_LOG.json", "usage_unavailable"].every((needle) =>
      runnerSource.includes(needle),
    ),
    "models=flash/fallback/pro, usageLog=true",
    "scripts/run-part1-post-manual-gemini-review.mjs",
  ),
  check(
    "GEMINI-RUNNER-004",
    "runner writes Gemini output/error/meta artifacts but keeps final director status as a required separate artifact.",
    ["PART1_GEMINI_FLASH_DIRECTOR_98_POST_MANUAL.md", "PART1_GEMINI_PRO_DIRECTOR_98_POST_MANUAL.md", "PART1_DIRECTOR_98_POST_MANUAL_STATUS.json"].every((needle) =>
      runnerSource.includes(needle) || JSON.stringify(plan).includes(needle),
    ) && runnerAudit.required_output_artifact === "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json",
    `required=${runnerAudit.required_output_artifact}`,
    "scripts/run-part1-post-manual-gemini-review.mjs; docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.json",
  ),
  check(
    "GEMINI-RUNNER-005",
    "runner uses spawnSync without shell redirection for the Gemini CLI path.",
    runnerSource.includes('spawnSync("gemini"') && runnerSource.includes("shell: false") && !runnerSource.includes(" > docs/ops/PART1_GEMINI"),
    "spawnSyncGemini=true, shellFalse=true",
    "scripts/run-part1-post-manual-gemini-review.mjs",
  ),
  check(
    "GEMINI-RUNNER-006",
    "current prompt plan still says real post-manual review is not ready, so Public GO stays locked.",
    plan.ready_for_post_manual_review === false && plan.hard_stop_rule?.includes("do not run Gemini") && plan.hard_stop_rule?.includes("do not claim Public GO"),
    `ready=${plan.ready_for_post_manual_review}, hardStop=${plan.hard_stop_rule}`,
    "docs/ops/PART1_POST_MANUAL_GEMINI_PROMPT.json",
  ),
];

const report = {
  schema: "donggrol.part1.post_manual_gemini_review_runner_contract_audit.v1",
  generated_at: new Date().toISOString(),
  pass: checks.every((item) => item.status === "pass"),
  public_go_allowed: false,
  checks,
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      checks: checks.length,
      failed: checks.filter((item) => item.status !== "pass").map((item) => item.id),
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
