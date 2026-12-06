import { access, mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_GEMINI_USAGE_EVIDENCE_AUDIT.md");
const usagePath = "docs/ops/PART1_GEMINI_USAGE_LOG.json";
const directorAuditPath = "docs/ops/PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json";

async function readText(relativePath) {
  const buffer = await readFile(path.join(root, relativePath));
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.subarray(2).toString("utf16le");
  }
  if (buffer.length >= 2 && buffer[0] === 0xfe && buffer[1] === 0xff) {
    const swapped = Buffer.alloc(buffer.length - 2);
    for (let index = 2; index + 1 < buffer.length; index += 2) {
      swapped[index - 2] = buffer[index + 1];
      swapped[index - 1] = buffer[index];
    }
    return swapped.toString("utf16le");
  }
  const evenNulls = [...buffer].filter((byte, index) => index % 2 === 1 && byte === 0).length;
  if (buffer.length > 20 && evenNulls > buffer.length / 4) return buffer.toString("utf16le");
  return buffer.toString("utf8");
}

async function readJson(relativePath) {
  const text = await readText(relativePath);
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

async function exists(relativePath) {
  try {
    await access(path.join(root, relativePath));
    return true;
  } catch {
    return false;
  }
}

async function fileBytes(relativePath) {
  try {
    const result = await stat(path.join(root, relativePath));
    return result.size;
  } catch {
    return 0;
  }
}

function parseTime(value) {
  const time = Date.parse(value ?? "");
  return Number.isFinite(time) ? time : null;
}

function addCheck(checks, id, requirement, errors, evidence, artifact) {
  checks.push({
    id,
    requirement,
    status: errors.length === 0 ? "pass" : "fail",
    errors,
    evidence,
    artifact,
  });
}

function asArray(value) {
  return Array.isArray(value) ? value : value == null ? [] : [value];
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function hasPart1ChapterScope(text) {
  return /Part\s*1|파트\s*1|CH01\s*(?:-|~|–|—|부터|to)\s*CH05|CH01[\s\S]{0,80}CH05/u.test(String(text ?? ""));
}

function hasOpsEvidenceAnchor(text) {
  return /PART1_|output\/part1|part1-mobile-cdp|game-content-pack|Awkwardness|Extraction|sameNext|completion_path|MANUAL-|manual evidence|TTS|CDP|public_test_ready/iu.test(
    String(text ?? ""),
  );
}

function statusKo(value) {
  if (value === "pass") return "통과 (pass)";
  if (value === "fail") return "실패 (fail)";
  return String(value ?? "");
}

function compareField(errors, label, usageRun, meta, field) {
  const usageValue = usageRun?.[field] ?? null;
  const metaValue = meta?.[field] ?? null;
  if (JSON.stringify(usageValue) !== JSON.stringify(metaValue)) {
    errors.push(`${label} ${field} mismatch`);
  }
}

function compareOptionalField(errors, label, usageRun, meta, field) {
  if (!(field in meta)) return;
  compareField(errors, label, usageRun, meta, field);
}

const [usageLog, directorAudit] = await Promise.all([readJson(usagePath), readJson(directorAuditPath)]);
const checks = [];
const now = Date.now() + 5 * 60 * 1000;

const schemaErrors = [];
if (usageLog.schema !== "donggrol.part1.gemini_usage_log.v1") schemaErrors.push("unexpected usage log schema");
if (!Array.isArray(usageLog.runs)) schemaErrors.push("usage log runs is not an array");
const updatedAt = parseTime(usageLog.updated_at);
if (updatedAt === null) schemaErrors.push("updated_at is not a valid timestamp");
if (updatedAt !== null && updatedAt > now) schemaErrors.push("updated_at is in the future");
addCheck(
  checks,
  "GEMINI-USAGE-001",
  "Usage log has the expected schema, timestamp, and run array.",
  schemaErrors,
  `updated_at=${usageLog.updated_at}, runs=${usageLog.runs?.length ?? 0}`,
  usagePath,
);

const runIds = (usageLog.runs ?? []).map((run) => run.run_id);
const duplicateRunIds = runIds.filter((runId, index) => runIds.indexOf(runId) !== index);
addCheck(
  checks,
  "GEMINI-USAGE-002",
  "Every Gemini usage entry has a unique run id.",
  duplicateRunIds.map((runId) => `duplicate run_id ${runId}`),
  `unique=${new Set(runIds).size}, total=${runIds.length}`,
  usagePath,
);

const requiredRuns = directorAudit.run_results ?? [];
const requiredErrors = [];
if (directorAudit.pass !== true) requiredErrors.push("director evidence audit is not passing");
if (directorAudit.public_go_allowed !== false) requiredErrors.push("director audit must keep public_go_allowed false");
if (requiredRuns.length < 8) requiredErrors.push(`expected at least 8 director runs, found ${requiredRuns.length}`);
for (const run of requiredRuns) {
  const matches = (usageLog.runs ?? []).filter((item) => item.run_id === run.runId);
  if (matches.length !== 1) requiredErrors.push(`${run.runId} usage entries=${matches.length}`);
}
addCheck(
  checks,
  "GEMINI-USAGE-003",
  "Director evidence audit required runs are present exactly once in the usage log.",
  requiredErrors,
  `required=${requiredRuns.length}, usage_runs=${usageLog.runs?.length ?? 0}, director_pass=${directorAudit.pass}`,
  `${directorAuditPath}; ${usagePath}`,
);

const modelCounts = {
  pro: (usageLog.runs ?? []).filter((run) => String(run.model ?? "").includes("pro")).length,
  flash: (usageLog.runs ?? []).filter((run) => String(run.model ?? "").includes("flash")).length,
};
const modelErrors = [];
if (modelCounts.pro < 4) modelErrors.push(`pro runs below 4: ${modelCounts.pro}`);
if (modelCounts.flash < 4) modelErrors.push(`flash runs below 4: ${modelCounts.flash}`);
addCheck(
  checks,
  "GEMINI-USAGE-004",
  "Usage log contains at least four Pro and four Flash review runs.",
  modelErrors,
  `pro=${modelCounts.pro}, flash=${modelCounts.flash}`,
  usagePath,
);

const runAudits = [];
for (const expected of requiredRuns) {
  const usageRun = (usageLog.runs ?? []).find((item) => item.run_id === expected.runId) ?? null;
  const errors = [];
  const warnings = [];
  let meta = null;
  if (!usageRun) {
    errors.push("missing usage run");
  }
  const outputArtifact = usageRun?.output_artifact ?? expected.output;
  const errorArtifact = usageRun?.error_artifact ?? null;
  const metaArtifact = usageRun?.meta_artifact ?? expected.meta;
  const inputArtifacts = asArray(usageRun?.input_artifact);

  if (usageRun) {
    if (usageRun.model !== expected.model) errors.push(`model mismatch: ${usageRun.model} != ${expected.model}`);
    if (!usageRun.prompt_scope || String(usageRun.prompt_scope).trim().length < 8) errors.push("prompt_scope is missing or too short");
    if (inputArtifacts.length < 1) errors.push("input_artifact is missing");
    if (!outputArtifact) errors.push("output_artifact is missing");
    if (!errorArtifact) errors.push("error_artifact is missing");
    if (!metaArtifact) errors.push("meta_artifact is missing");
    if (!usageRun.cli_version) errors.push("cli_version is missing");
    if (usageRun.exit_code !== 0) errors.push(`exit_code is ${usageRun.exit_code}`);
    const startedAt = parseTime(usageRun.started_at);
    const endedAt = parseTime(usageRun.ended_at);
    if (startedAt === null) errors.push("started_at is invalid");
    if (endedAt === null) errors.push("ended_at is invalid");
    if (startedAt !== null && startedAt > now) errors.push("started_at is in the future");
    if (endedAt !== null && endedAt > now) errors.push("ended_at is in the future");
    if (startedAt !== null && endedAt !== null && endedAt < startedAt) errors.push("ended_at is before started_at");
    if (startedAt !== null && endedAt !== null && endedAt - startedAt > 30 * 60 * 1000) {
      warnings.push("run duration exceeds 30 minutes");
    }
    if (usageRun.usage?.status === "usage_unavailable" && !usageRun.usage?.note) {
      errors.push("usage_unavailable requires a note");
    }
    if (!usageRun.usage) errors.push("usage object is missing");
  }

  const outputExists = outputArtifact ? await exists(outputArtifact) : false;
  const outputBytes = outputArtifact ? await fileBytes(outputArtifact) : 0;
  const outputText = outputExists ? await readText(outputArtifact) : "";
  const inputArtifactText = inputArtifacts.join(" ");
  const scopeSource = `${usageRun?.prompt_scope ?? ""}\n${inputArtifactText}\n${outputText}`;
  const hasScopeSignal = hasPart1ChapterScope(scopeSource);
  const hasEvidenceAnchor = hasOpsEvidenceAnchor(`${inputArtifactText}\n${outputText}`);
  if (!outputExists) errors.push("output artifact is missing");
  if (outputExists && outputBytes < 200) errors.push(`output artifact is too small: ${outputBytes} bytes`);
  if (!hasScopeSignal) errors.push("CH01-CH05/Part 1 scope signal is missing");
  if (!hasEvidenceAnchor) errors.push("ops/source evidence artifact anchor is missing");

  const errorExists = errorArtifact ? await exists(errorArtifact) : false;
  if (!errorExists) errors.push("error artifact is missing");

  const metaExists = metaArtifact ? await exists(metaArtifact) : false;
  if (!metaExists) {
    errors.push("meta artifact is missing");
  } else {
    try {
      meta = await readJson(metaArtifact);
    } catch {
      errors.push("meta artifact is not valid JSON");
    }
  }

  if (usageRun && meta) {
    const metaModel = meta.model ?? meta.model_used ?? meta.model_requested ?? null;
    const metaErrorArtifact = meta.error_artifact ?? meta.stderr_artifact ?? null;
    compareField(errors, expected.runId, usageRun, meta, "run_id");
    if (usageRun.model !== metaModel) errors.push(`${expected.runId} model mismatch`);
    compareOptionalField(errors, expected.runId, usageRun, meta, "prompt_scope");
    compareOptionalField(errors, expected.runId, usageRun, meta, "input_artifact");
    compareField(errors, expected.runId, usageRun, meta, "output_artifact");
    if (usageRun.error_artifact !== metaErrorArtifact) errors.push(`${expected.runId} error_artifact mismatch`);
    compareField(errors, expected.runId, usageRun, meta, "started_at");
    compareField(errors, expected.runId, usageRun, meta, "ended_at");
    compareField(errors, expected.runId, usageRun, meta, "cli_version");
    compareField(errors, expected.runId, usageRun, meta, "exit_code");
    if (meta.meta_artifact && meta.meta_artifact !== metaArtifact) errors.push("meta_artifact field mismatch");
  }

  runAudits.push({
    id: expected.id,
    run_id: expected.runId,
    model: expected.model,
    status: errors.length === 0 ? "pass" : "fail",
    errors,
    warnings,
    output_artifact: outputArtifact,
    output_bytes: outputBytes,
    has_scope_signal: hasScopeSignal,
    has_evidence_anchor: hasEvidenceAnchor,
    error_artifact: errorArtifact,
    error_exists: errorExists,
    meta_artifact: metaArtifact,
    meta_exists: metaExists,
    usage_status: usageRun?.usage?.status ?? null,
    duration_seconds:
      usageRun && parseTime(usageRun.ended_at) !== null && parseTime(usageRun.started_at) !== null
        ? Math.round((parseTime(usageRun.ended_at) - parseTime(usageRun.started_at)) / 1000)
        : null,
  });
}

const failedRuns = runAudits.filter((run) => run.status === "fail");
addCheck(
  checks,
  "GEMINI-USAGE-005",
  "Each required Gemini run has complete usage, meta, output, and error artifacts that agree with each other.",
  failedRuns.map((run) => `${run.run_id}: ${run.errors.join("; ")}`),
  `passed=${runAudits.length - failedRuns.length}, required=${runAudits.length}`,
  `${usagePath}; ${directorAuditPath}; docs/ops/PART1_GEMINI_*`,
);

const boundaryErrors = [];
if (directorAudit.summary?.director_internal_all_lenses_98_plus !== true) {
  boundaryErrors.push("director internal all-lens 98+ signal is missing");
}
if (directorAudit.summary?.director_public_go_proven !== false) {
  boundaryErrors.push("director_public_go_proven must remain false without manual evidence");
}
if (directorAudit.summary?.manual_gate_public_go_evidence_score >= 98) {
  boundaryErrors.push("manual gate public GO evidence score must stay below 98 before real manual proof");
}
if (directorAudit.director_status?.pass !== true) boundaryErrors.push("director status is not passing");
addCheck(
  checks,
  "GEMINI-USAGE-006",
  "Gemini/director evidence는 내부 자동 98+를 뒷받침하되 공개 테스트 GO를 닫아 둔다.",
  boundaryErrors,
  `internal98=${directorAudit.summary?.director_internal_all_lenses_98_plus}, publicGo=${directorAudit.summary?.director_public_go_proven}, publicGoScore=${directorAudit.summary?.manual_gate_public_go_evidence_score}`,
  directorAuditPath,
);

const failedChecks = checks.filter((check) => check.status === "fail");
const report = {
  schema: "donggrol.part1.gemini_usage_evidence_audit.v1",
  generated_at: new Date().toISOString(),
  pass: failedChecks.length === 0,
  public_go_allowed: false,
  summary: {
    usage_runs: usageLog.runs?.length ?? 0,
    required_director_runs: requiredRuns.length,
    passed_required_runs: runAudits.filter((run) => run.status === "pass").length,
    pro_runs: modelCounts.pro,
    flash_runs: modelCounts.flash,
    failed_checks: failedChecks.length,
    usage_unavailable_runs: (usageLog.runs ?? []).filter((run) => run.usage?.status === "usage_unavailable").length,
    usage_unavailable_accepted_with_note: (usageLog.runs ?? []).filter(
      (run) => run.usage?.status === "usage_unavailable" && Boolean(run.usage?.note),
    ).length,
    director_internal_all_lenses_98_plus: directorAudit.summary?.director_internal_all_lenses_98_plus === true,
    director_public_go_proven: directorAudit.summary?.director_public_go_proven === true,
  },
  checks,
  run_audits: runAudits,
  artifacts: {
    usage_log: usagePath,
    director_audit: directorAuditPath,
    json: "docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.json",
    markdown: "docs/ops/PART1_GEMINI_USAGE_EVIDENCE_AUDIT.md",
  },
};

function markdown() {
  return [
    "# Part 1 Gemini 사용량 증거 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 사용량 로그 실행: ${report.summary.usage_runs}`,
    `- 필수 감독단 실행: ${report.summary.passed_required_runs}/${report.summary.required_director_runs}`,
    `- Pro/Flash 실행: ${report.summary.pro_runs}/${report.summary.flash_runs}`,
    `- 공개 테스트 GO 허용: ${report.public_go_allowed}`,
    "",
    "## 검사",
    "",
    "| ID | 상태 | 요구사항 | 증거 |",
    "|---|---|---|---|",
    ...checks.map((check) => `| ${check.id} | ${statusKo(check.status)} | ${normalize(check.requirement)} | ${normalize(check.evidence)} |`),
    "",
    "## 필수 실행",
    "",
    "| 실행 | 모델 | 상태 | 시간 | 출력 bytes | usage |",
    "|---|---|---:|---:|---:|---|",
    ...runAudits.map(
      (run) =>
        `| ${run.run_id} | ${run.model} | ${statusKo(run.status)} | ${run.duration_seconds ?? "n/a"} | ${run.output_bytes} | ${run.usage_status ?? "missing"} |`,
    ),
    "",
    "## 경계",
    "",
    "- 이 감사는 기록된 read-only Gemini/20년차 감독단 증거 체인만 검증한다.",
    "- 공개 테스트 GO에는 실제 사람 TTS 청취, 실제 모바일/audio 증거, fresh 수동 증거 후 전체 렌즈 98+ 상태가 필요하다.",
    "",
  ].join("\n");
}

await mkdir(outputDir, { recursive: true });
await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
await writeFile(mdOutput, markdown(), "utf8");

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      required_runs: report.summary.required_director_runs,
      passed_runs: report.summary.passed_required_runs,
      pro_runs: report.summary.pro_runs,
      flash_runs: report.summary.flash_runs,
      failed_checks: report.summary.failed_checks,
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (!report.pass) process.exitCode = 1;
