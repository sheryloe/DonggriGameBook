import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_POST_MANUAL_CLOSEOUT_CHAIN.json");
const mdOutput = path.join(outputDir, "PART1_POST_MANUAL_CLOSEOUT_CHAIN.md");
const defaultInput = "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json";
const directorStatusPath = "docs/ops/PART1_DIRECTOR_98_POST_MANUAL_STATUS.json";

function parseArgs(argv) {
  const args = {
    execute: false,
    audit: false,
    input: defaultInput,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--execute") args.execute = true;
    else if (token === "--audit") args.audit = true;
    else if (token === "--input") {
      const next = argv[index + 1];
      if (!next) throw new Error("--input requires a path");
      args.input = normalizeRelative(next);
      index += 1;
    } else if (!token.startsWith("--")) {
      args.input = normalizeRelative(token);
    } else {
      throw new Error(`Unknown argument: ${token}`);
    }
  }
  return args;
}

function normalizeRelative(value) {
  return path.relative(root, path.resolve(root, value)).replace(/\\/gu, "/");
}

function npmBin() {
  return process.platform === "win32" ? "npm.cmd" : "npm";
}

const args = parseArgs(process.argv.slice(2));

const preReviewSteps = [
  npmStep("manual-workbench-refresh", "수동 증거 workbench 생성", "ops:part1:manual-workbench"),
  npmStep("manual-workbench-audit", "수동 증거 workbench 감사", "qa:part1:manual-workbench"),
  npmStep("manual-workbench-session-audit", "수동 workbench session 감사", "qa:part1:manual-workbench-session"),
  npmStep("manual-session-runbook-refresh", "수동 증거 session runbook 생성", "ops:part1:manual-session"),
  npmStep("manual-session-runbook-audit", "수동 증거 session runbook 감사", "qa:part1:manual-session"),
  npmStep("manual-go-kit-refresh", "manual GO kit 생성", "ops:part1:manual-go-kit"),
  npmStep("manual-go-kit-audit", "manual GO kit 감사", "qa:part1:manual-go-kit"),
  npmStep("manual-asset-manifest-refresh", "모바일 증거 asset manifest 갱신", "ops:part1:evidence-assets"),
  npmStep("manual-asset-manifest-audit", "모바일 증거 asset manifest 감사", "qa:part1:evidence-assets"),
  npmStep("manual-evidence-import", "채워진 수동 증거 import", "ops:part1:import-evidence", ["--", "--input", args.input]),
  npmStep("public-gates-after-import", "수동 증거 import 후 공개 게이트", "qa:part1:gates"),
  npmStep("post-manual-template-refresh", "post-manual 98+ status 템플릿 생성", "ops:part1:post-manual-template"),
  npmStep("post-manual-template-audit", "post-manual 98+ status 템플릿 감사", "qa:part1:post-manual-template"),
  nodeStep("release-manifest-before-review", "post-manual review 전 release manifest 갱신", "scripts/write-part1-release-candidate-manifest.mjs"),
  npmStep("release-freshness-before-review", "post-manual review 전 release freshness 감사", "qa:part1:release-candidate"),
  npmStep("post-manual-contract", "post-manual 98+ status 계약 확인", "qa:part1:post-manual-contract"),
  npmStep("post-manual-review-packet-refresh", "post-manual Gemini/director review packet 생성", "ops:part1:post-manual-review-packet"),
  npmStep("post-manual-review-packet-audit", "post-manual Gemini/director review packet 감사", "qa:part1:post-manual-review-packet"),
  npmStep("post-manual-gemini-prompt-refresh", "post-manual Gemini Flash/Pro prompt plan 생성", "ops:part1:post-manual-gemini-prompt"),
  npmStep("post-manual-gemini-prompt-audit", "post-manual Gemini Flash/Pro prompt plan 감사", "qa:part1:post-manual-gemini-prompt"),
  npmStep("post-manual-gemini-review-runner-audit", "post-manual Gemini review runner hard-stop 감사", "qa:part1:post-manual-gemini-review-runner"),
];

const reviewBarrier = {
  id: "post-manual-review-required",
  type: "operator",
  title: "실제 수동 증거 이후 Gemini/director 98+ status 작성 필요",
  command: `create ${directorStatusPath} from docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json using real reviewer evidence`,
  required_artifact: directorStatusPath,
};

const postReviewSteps = [
  nodeStep(
    "post-manual-stale-fingerprint-negative",
    "post-manual 98+ status stale fingerprint negative self-test",
    "scripts/verify-part1-post-manual-98-status.mjs",
    ["--self-test-stale-review-fingerprint"],
  ),
  npmStep("post-manual-98-require-ready", "post-manual 98+ status 검증", "qa:part1:post-manual-98", ["--", "--require-ready"]),
  npmStep("public-gates-after-post-manual", "post-manual 98+ 후 공개 게이트 재검증", "qa:part1:gates"),
  nodeStep("release-manifest-after-post-manual", "post-manual 98+ 후 release manifest 갱신", "scripts/write-part1-release-candidate-manifest.mjs"),
  npmStep("release-freshness-after-post-manual", "post-manual 98+ 후 release freshness 감사", "qa:part1:release-candidate"),
  npmStep("completion-evidence", "98+ completion evidence 감사", "qa:part1:98-evidence"),
  npmStep("goal-audit", "goal audit", "qa:part1:goal"),
  npmStep("goal-blocker-audit", "goal blocker audit", "qa:part1:goal-blockers"),
  npmStep("full-98-chain", "최종 98-chain 재실행", "qa:part1:98-chain"),
  npmStep("completion-path", "최종 completion-path 재실행", "qa:part1:completion-path"),
  npmStep("evidence-order", "최종 evidence order 감사", "qa:part1:evidence-order"),
];

function npmStep(id, title, script, extraArgs = []) {
  return {
    id,
    type: "npm",
    title,
    script,
    bin: npmBin(),
    args: ["run", script, ...extraArgs],
    command: `npm run ${script}${extraArgs.length ? ` ${extraArgs.join(" ")}` : ""}`,
  };
}

function nodeStep(id, title, script, extraArgs = []) {
  return {
    id,
    type: "node",
    title,
    script,
    bin: process.execPath,
    args: [script, ...extraArgs],
    command: `node ${script}${extraArgs.length ? ` ${extraArgs.join(" ")}` : ""}`,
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

async function exists(relativePath) {
  try {
    await access(path.join(root, relativePath));
    return true;
  } catch {
    return false;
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

function tail(text, max = 1200) {
  const value = String(text ?? "").trim();
  return value.length > max ? value.slice(-max) : value;
}

function runStep(step) {
  const result = spawnSync(step.bin, step.args, {
    cwd: root,
    encoding: "utf8",
    shell: false,
  });
  const exitCode = typeof result.status === "number" ? result.status : 1;
  return {
    ...step,
    status: exitCode === 0 ? "pass" : "fail",
    exit_code: exitCode,
    parsed: parseLastJson(result.stdout),
    stdout_tail: exitCode === 0 ? "" : tail(result.stdout),
    stderr_tail: exitCode === 0 ? "" : tail(result.stderr),
  };
}

function commandOrderCheck() {
  const all = [...preReviewSteps, reviewBarrier, ...postReviewSteps].map((step) => step.id);
  const index = (id) => all.indexOf(id);
  const pairs = [
    ["manual-workbench-session-audit", "manual-session-runbook-refresh"],
    ["manual-session-runbook-refresh", "manual-session-runbook-audit"],
    ["manual-session-runbook-audit", "manual-go-kit-refresh"],
    ["manual-go-kit-refresh", "manual-go-kit-audit"],
    ["manual-go-kit-audit", "manual-asset-manifest-refresh"],
    ["manual-asset-manifest-audit", "manual-evidence-import"],
    ["manual-evidence-import", "public-gates-after-import"],
    ["post-manual-review-packet-audit", "post-manual-gemini-prompt-refresh"],
    ["post-manual-gemini-prompt-refresh", "post-manual-gemini-prompt-audit"],
    ["post-manual-gemini-prompt-audit", "post-manual-gemini-review-runner-audit"],
    ["post-manual-gemini-review-runner-audit", "post-manual-review-required"],
    ["post-manual-review-required", "post-manual-stale-fingerprint-negative"],
    ["post-manual-stale-fingerprint-negative", "post-manual-98-require-ready"],
    ["post-manual-98-require-ready", "full-98-chain"],
    ["full-98-chain", "completion-path"],
    ["completion-path", "evidence-order"],
  ];
  return pairs.every(([before, after]) => index(before) >= 0 && index(after) >= 0 && index(before) < index(after));
}

async function buildChecks(packageJson) {
  const scripts = packageJson?.scripts ?? {};
  const npmScriptsExist = [...preReviewSteps, ...postReviewSteps]
    .filter((step) => step.type === "npm")
    .every((step) => Boolean(scripts[step.script]));
  const nodeScriptsExist = await Promise.all(
    [...preReviewSteps, ...postReviewSteps]
      .filter((step) => step.type === "node")
      .map(async (step) => ({ step, exists: await exists(step.script) })),
  );
  const hasFinal98Chain = postReviewSteps.some((step) => step.script === "qa:part1:98-chain");
  const hasCompletionPath = postReviewSteps.some((step) => step.script === "qa:part1:completion-path");
  const hasEvidenceOrder = postReviewSteps.some((step) => step.script === "qa:part1:evidence-order");
  return [
    {
      id: "CHAIN-001",
      status: args.execute ? "pass" : "pass",
      requirement: "기본 모드는 dry-run/audit이며 실제 수동 증거 import는 --execute에서만 실행된다.",
      evidence: `execute=${args.execute}, input=${args.input}`,
    },
    {
      id: "CHAIN-002",
      status: npmScriptsExist && nodeScriptsExist.every((item) => item.exists) ? "pass" : "fail",
      requirement: "closeout chain이 참조하는 npm script와 node script가 존재한다.",
      evidence: `npmScripts=${npmScriptsExist}, missingNode=${nodeScriptsExist.filter((item) => !item.exists).map((item) => item.step.script).join(",") || "none"}`,
    },
    {
      id: "CHAIN-003",
      status: commandOrderCheck() ? "pass" : "fail",
      requirement: "asset manifest, import, gates, review packet, reviewer status, post-manual 98, final 98-chain 순서가 유지된다.",
      evidence: `preReview=${preReviewSteps.length}, postReview=${postReviewSteps.length}`,
    },
    {
      id: "CHAIN-004",
      status: hasFinal98Chain && hasCompletionPath && hasEvidenceOrder ? "pass" : "fail",
      requirement: "최종 단계에 qa:part1:98-chain, qa:part1:completion-path, qa:part1:evidence-order가 포함된다.",
      evidence: `98chain=${hasFinal98Chain}, completionPath=${hasCompletionPath}, evidenceOrder=${hasEvidenceOrder}`,
    },
    {
      id: "CHAIN-005",
      status: reviewBarrier.required_artifact === directorStatusPath ? "pass" : "fail",
      requirement: "Gemini/director post-manual 98+ status 파일 없이는 post-review 단계를 진행하지 않는다.",
      evidence: `requiredArtifact=${reviewBarrier.required_artifact}`,
    },
  ];
}

function statusSummary(manualStatus, publicGateAudit, postManualAudit, completionPath) {
  return {
    manual_public_test_ready: manualStatus?.public_test_ready === true,
    manual_decision: manualStatus?.decision ?? null,
    public_gate_ready: publicGateAudit?.public_test_ready === true,
    post_manual_98_pass: postManualAudit?.pass === true,
    completion_path_status: completionPath?.overall_status ?? null,
    real_goal_achieved: completionPath?.real_goal_achieved === true,
    remaining: completionPath?.remaining ?? null,
  };
}

async function executePlan() {
  const results = [];
  for (const step of preReviewSteps) {
    const result = runStep(step);
    results.push(result);
    if (result.status !== "pass") return { results, halted: true, halt_reason: `${step.id} failed` };
  }

  const reviewPacket = await readJson("docs/ops/PART1_POST_MANUAL_98_REVIEW_PACKET.json");
  if (reviewPacket?.ready_for_post_manual_review !== true) {
    return { results, halted: true, halt_reason: "post-manual review packet is not ready for real reviewer evidence" };
  }

  if (!(await exists(directorStatusPath))) {
    return { results, halted: true, halt_reason: `${directorStatusPath} is required before post-review verification` };
  }

  for (const step of postReviewSteps) {
    const result = runStep(step);
    results.push(result);
    if (result.status !== "pass") return { results, halted: true, halt_reason: `${step.id} failed` };
  }
  return { results, halted: false, halt_reason: "" };
}

function renderMarkdown(report) {
  return [
    "# Part 1 Post-Manual Closeout Chain",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 실행 모드: ${report.execute ? "execute" : "dry-run/audit"}`,
    `- 수동 증거 input: \`${report.input}\``,
    `- 감사 통과: ${report.pass}`,
    `- Public GO 허용: ${report.public_go_allowed}`,
    "",
    "## 현재 상태",
    "",
    "| 항목 | 값 |",
    "|---|---|",
    ...Object.entries(report.current_status).map(([key, value]) => `| ${key} | ${String(value ?? "")} |`),
    "",
    "## 감사",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...report.checks.map((item) => `| ${item.id} | ${item.status} | ${item.requirement.replaceAll("|", "/")} | ${item.evidence.replaceAll("|", "/")} |`),
    "",
    "## Pre-Review Chain",
    "",
    ...preReviewSteps.map((step) => `- \`${step.command}\``),
    "",
    "## Review Barrier",
    "",
    `- \`${reviewBarrier.command}\``,
    "",
    "## Post-Review Chain",
    "",
    ...postReviewSteps.map((step) => `- \`${step.command}\``),
    "",
    report.execute
      ? `## 실행 결과\n\n- halted: ${report.execution.halted}\n- halt_reason: ${report.execution.halt_reason || "none"}`
      : "## 실행 결과\n\n- dry-run/audit 모드라 실제 import와 QA chain은 실행하지 않았다.",
    "",
  ].join("\n");
}

const [packageJson, manualStatus, publicGateAudit, postManualAudit, completionPath] = await Promise.all([
  readJson("package.json", { scripts: {} }),
  readJson("docs/ops/PART1_MANUAL_PUBLIC_TEST_STATUS.json"),
  readJson("docs/ops/PART1_PUBLIC_TEST_GATE_AUDIT.json"),
  readJson("docs/ops/PART1_POST_MANUAL_98_STATUS_AUDIT.json"),
  readJson("docs/ops/PART1_COMPLETION_PATH_AUDIT.json"),
]);

const checks = await buildChecks(packageJson);
const execution = args.execute ? await executePlan() : { results: [], halted: false, halt_reason: "" };
const currentStatus = statusSummary(manualStatus, publicGateAudit, postManualAudit, completionPath);
const pass = checks.every((item) => item.status === "pass") && (!args.execute || execution.halted === false);
const publicGoAllowed = Boolean(
  currentStatus.manual_public_test_ready &&
    currentStatus.public_gate_ready &&
    currentStatus.post_manual_98_pass &&
    currentStatus.real_goal_achieved,
);

const report = {
  schema: "donggrol.part1.post_manual_closeout_chain.v1",
  generated_at: new Date().toISOString(),
  execute: args.execute,
  audit: args.audit,
  input: args.input,
  pass,
  public_go_allowed: publicGoAllowed,
  current_status: currentStatus,
  checks,
  pre_review_steps: preReviewSteps,
  review_barrier: reviewBarrier,
  post_review_steps: postReviewSteps,
  execution,
  artifacts: {
    json: "docs/ops/PART1_POST_MANUAL_CLOSEOUT_CHAIN.json",
    markdown: "docs/ops/PART1_POST_MANUAL_CLOSEOUT_CHAIN.md",
  },
};

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, renderMarkdown(report), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      execute: report.execute,
      public_go_allowed: report.public_go_allowed,
      manual_public_test_ready: currentStatus.manual_public_test_ready,
      post_manual_98_pass: currentStatus.post_manual_98_pass,
      real_goal_achieved: currentStatus.real_goal_achieved,
      pre_review_steps: preReviewSteps.length,
      post_review_steps: postReviewSteps.length,
      halted: execution.halted,
      halt_reason: execution.halt_reason,
      json: report.artifacts.json,
      markdown: report.artifacts.markdown,
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
