import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const jsonOutput = path.join(outputDir, "PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_GEMINI_DIRECTOR_EVIDENCE_AUDIT.md");
const selfTestGenericScope = process.argv.includes("--self-test-generic-scope");

const requiredRuns = [
  {
    id: "GEMINI-001",
    runId: "flash-director-98-manual-gate-v2-20260529-181815",
    model: "gemini-3-flash-preview",
    output: "docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_MANUAL_GATE_V2.md",
    meta: "docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_MANUAL_GATE_V2.meta.json",
    purpose: "Flash manual-gate v2 director 98 reassessment",
  },
  {
    id: "GEMINI-002",
    runId: "pro-director-98-manual-gate-v2-20260529-181901",
    model: "gemini-3.1-pro-preview",
    output: "docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_MANUAL_GATE_V2.md",
    meta: "docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_MANUAL_GATE_V2.meta.json",
    purpose: "Pro manual-gate v2 director 98 reassessment",
  },
  {
    id: "GEMINI-003",
    runId: "flash-director-98-cdp-recheck-20260529-180510",
    model: "gemini-3-flash-preview",
    output: "docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_CDP_RECHECK.md",
    meta: "docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_CDP_RECHECK.meta.json",
    purpose: "Flash mobile/audio CDP recheck",
  },
  {
    id: "GEMINI-004",
    runId: "pro-director-98-cdp-recheck-20260529-180626",
    model: "gemini-3.1-pro-preview",
    output: "docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_CDP_RECHECK.md",
    meta: "docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_CDP_RECHECK.meta.json",
    purpose: "Pro mobile/audio CDP recheck",
  },
  {
    id: "GEMINI-005",
    runId: "flash-director-98-post-polish-20260529-174200",
    model: "gemini-3-flash-preview",
    output: "docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_POLISH.md",
    meta: "docs/ops/PART1_GEMINI_FLASH_DIRECTOR_98_POST_POLISH.meta.json",
    purpose: "Flash post-polish director 98 reassessment",
  },
  {
    id: "GEMINI-006",
    runId: "pro-director-98-post-polish-20260529-174304",
    model: "gemini-3.1-pro-preview",
    output: "docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_POLISH.md",
    meta: "docs/ops/PART1_GEMINI_PRO_DIRECTOR_98_POST_POLISH.meta.json",
    purpose: "Pro post-polish director 98 reassessment",
  },
  {
    id: "GEMINI-007",
    runId: "part1-gemini-flash-storyline-review-20260529",
    model: "gemini-3-flash-preview",
    output: "docs/ops/PART1_GEMINI_FLASH_STORYLINE_REVIEW.md",
    meta: "docs/ops/PART1_GEMINI_FLASH_STORYLINE_REVIEW.meta.json",
    purpose: "Flash storyline review",
    boundaryOptional: true,
    evidenceAnchorOptional: true,
  },
  {
    id: "GEMINI-008",
    runId: "part1-gemini-pro-storyline-review-20260529",
    model: "gemini-3.1-pro-preview",
    output: "docs/ops/PART1_GEMINI_PRO_STORYLINE_REVIEW.md",
    meta: "docs/ops/PART1_GEMINI_PRO_STORYLINE_REVIEW.meta.json",
    purpose: "Pro storyline review",
    boundaryOptional: true,
    evidenceAnchorOptional: true,
  },
  {
    id: "GEMINI-009",
    runId: "part1-gemini-flash-storyline-98-recheck-20260530",
    model: "gemini-3-flash-preview",
    output: "docs/ops/PART1_GEMINI_FLASH_STORYLINE_98_RECHECK_20260530.md",
    meta: "docs/ops/PART1_GEMINI_FLASH_STORYLINE_98_RECHECK_20260530.meta.json",
    purpose: "Flash final storyline 98 recheck after zero-awkwardness polish",
    boundaryOptional: true,
  },
  {
    id: "GEMINI-010",
    runId: "part1-gemini-pro-storyline-98-recheck-20260530",
    model: "gemini-3.1-pro-preview",
    output: "docs/ops/PART1_GEMINI_PRO_STORYLINE_98_RECHECK_20260530.md",
    meta: "docs/ops/PART1_GEMINI_PRO_STORYLINE_98_RECHECK_20260530.meta.json",
    purpose: "Pro final storyline 98 recheck after zero-awkwardness polish",
    boundaryOptional: true,
  },
  {
    id: "GEMINI-011",
    runId: "part1-gemini-flash-current-98-recheck-20260602",
    model: "gemini-3-flash-preview",
    output: "docs/ops/PART1_GEMINI_FLASH_CURRENT_98_RECHECK_20260602.md",
    meta: "docs/ops/PART1_GEMINI_FLASH_CURRENT_98_RECHECK_20260602.meta.json",
    purpose: "Flash current evidence 98 recheck after 2026-06-02 completion-path refresh",
  },
  {
    id: "GEMINI-012",
    runId: "part1-gemini-pro-current-98-recheck-20260602",
    model: "gemini-3.1-pro-preview",
    output: "docs/ops/PART1_GEMINI_PRO_CURRENT_98_RECHECK_20260602.md",
    meta: "docs/ops/PART1_GEMINI_PRO_CURRENT_98_RECHECK_20260602.meta.json",
    purpose: "Pro current evidence deep 98 recheck after 2026-06-02 completion-path refresh",
  },
];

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

async function readJson(relativePath, fallback = null) {
  try {
    const text = await readText(relativePath);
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

function extractScores(text) {
  const scores = [];
  for (const match of text.matchAll(/(?:^|[^0-9])([9][0-9]|100)(?:\s*\/\s*100)?/g)) {
    scores.push(Number(match[1]));
  }
  return scores;
}

function statusKo(value) {
  return value ? "통과 (pass)" : "실패 (fail)";
}

function hasPart1ChapterScope(text) {
  return /Part\s*1|파트\s*1|CH01\s*(?:-|~|–|—|부터|to)\s*CH05|CH01[\s\S]{0,80}CH05/u.test(String(text ?? ""));
}

function hasOpsEvidenceAnchor(text) {
  return /PART1_|output\/part1|part1-mobile-cdp|game-content-pack|Awkwardness|Extraction|sameNext|completion_path|MANUAL-|manual evidence|TTS|CDP|public_test_ready/iu.test(
    String(text ?? ""),
  );
}

const [usageLog, directorStatus] = await Promise.all([
  readJson("docs/ops/PART1_GEMINI_USAGE_LOG.json", { runs: [] }),
  readJson("docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json", null),
]);

const runResults = [];
for (const expected of requiredRuns) {
  const usageRun = usageLog.runs?.find((item) => item.run_id === expected.runId) ?? null;
  const meta = await readJson(expected.meta, null);
  const outputExists = await exists(expected.output);
  const originalOutputText = outputExists ? await readText(expected.output) : "";
  const outputText = selfTestGenericScope
    ? "Generic 98/100 review. Looks good. Public GO hold until later."
    : originalOutputText;
  const usageInputText = Array.isArray(usageRun?.input_artifact)
    ? usageRun.input_artifact.join(" ")
    : String(usageRun?.input_artifact ?? "");
  const scopeSource = `${usageRun?.prompt_scope ?? ""}\n${usageInputText}\n${outputText}`;
  const scores = extractScores(outputText);
  const has98Signal = outputText.includes("98") || scores.some((score) => score >= 98);
  const hasBoundarySignal = /Public GO|NO-GO|manual|mobile|audio|TTS|physical|human|gate|hold/i.test(outputText);
  const hasScopeSignal = hasPart1ChapterScope(scopeSource);
  const hasEvidenceAnchor = expected.evidenceAnchorOptional || hasOpsEvidenceAnchor(`${usageInputText}\n${outputText}`);
  const metaModel = meta?.model ?? meta?.model_used ?? meta?.model_requested ?? null;
  const pass = Boolean(
    usageRun &&
      usageRun.model === expected.model &&
      usageRun.exit_code === 0 &&
      meta &&
      metaModel === expected.model &&
      meta.exit_code === 0 &&
      outputExists &&
      outputText.length > 200 &&
      has98Signal &&
      hasScopeSignal &&
      hasEvidenceAnchor &&
      (expected.boundaryOptional || hasBoundarySignal),
  );
  runResults.push({
    ...expected,
    pass,
    usage_logged: Boolean(usageRun),
    usage_exit_code: usageRun?.exit_code ?? null,
    meta_model: metaModel,
    meta_exit_code: meta?.exit_code ?? null,
    output_exists: outputExists,
    output_bytes: Buffer.byteLength(outputText, "utf8"),
    has_98_signal: has98Signal,
    has_boundary_signal: hasBoundarySignal,
    has_scope_signal: hasScopeSignal,
    has_evidence_anchor: hasEvidenceAnchor,
    score_count: scores.length,
    score_min: scores.length ? Math.min(...scores) : null,
    score_max: scores.length ? Math.max(...scores) : null,
    usage_status: usageRun?.usage?.status ?? usageRun?.usage ?? null,
  });
}

const lensScores = directorStatus?.scores ?? [];
const directorPass = Boolean(
  directorStatus?.internal_all_lenses_98_plus === true &&
    directorStatus?.public_go_proven === false &&
    lensScores.length >= 6 &&
    lensScores.every((item) => item.is_98_plus === true && item.flash_score >= 98 && item.pro_score >= 98),
);
const manualGatePass = Boolean(
  directorStatus?.manual_gate_v2?.gemini_flash_manual_gate_v2?.overall >= 98 &&
    directorStatus?.manual_gate_v2?.gemini_pro_manual_gate_v2?.overall_proven >= 98 &&
    directorStatus?.manual_gate_v2?.gemini_flash_manual_gate_v2?.public_go_evidence < 98 &&
    directorStatus?.manual_gate_v2?.gemini_pro_manual_gate_v2?.public_go_evidence_score < 98,
);
const proRuns = runResults.filter((item) => item.model.includes("pro"));
const flashRuns = runResults.filter((item) => item.model.includes("flash"));
const pass = Boolean(
  runResults.every((item) => item.pass) &&
    proRuns.length >= 4 &&
    flashRuns.length >= 4 &&
    directorPass &&
    manualGatePass,
);

const report = {
  schema: "donggrol.part1.gemini_director_evidence_audit.v1",
  generated_at: new Date().toISOString(),
  pass,
  public_go_allowed: false,
  summary: {
    required_runs: requiredRuns.length,
    passed_runs: runResults.filter((item) => item.pass).length,
    pro_runs: proRuns.length,
    flash_runs: flashRuns.length,
    director_internal_all_lenses_98_plus: directorStatus?.internal_all_lenses_98_plus === true,
    director_public_go_proven: directorStatus?.public_go_proven === true,
    manual_gate_flash_overall: directorStatus?.manual_gate_v2?.gemini_flash_manual_gate_v2?.overall ?? null,
    manual_gate_pro_overall: directorStatus?.manual_gate_v2?.gemini_pro_manual_gate_v2?.overall_proven ?? null,
    manual_gate_public_go_evidence_score:
      directorStatus?.manual_gate_v2?.gemini_pro_manual_gate_v2?.public_go_evidence_score ??
      directorStatus?.manual_gate_v2?.gemini_flash_manual_gate_v2?.public_go_evidence ??
      null,
    usage_log_runs: usageLog.runs?.length ?? 0,
    scope_enforced: true,
    evidence_anchor_enforced: true,
  },
  run_results: runResults,
  director_status: {
    pass: directorPass,
    manual_gate_pass: manualGatePass,
    artifact: "docs/ops/PART1_DIRECTOR_98_POST_POLISH_STATUS.json",
  },
};

function markdown() {
  return [
    "# Part 1 Gemini/감독단 증거 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- 필수 Gemini 실행: ${report.summary.passed_runs}/${report.summary.required_runs}`,
    `- Pro 실행: ${report.summary.pro_runs}`,
    `- Flash 실행: ${report.summary.flash_runs}`,
    `- 감독단 내부 98+ 렌즈: ${report.summary.director_internal_all_lenses_98_plus}`,
    `- 공개 테스트 GO 증명: ${report.summary.director_public_go_proven}`,
    `- 수동 게이트 Flash 종합: ${report.summary.manual_gate_flash_overall}`,
    `- 수동 게이트 Pro 종합: ${report.summary.manual_gate_pro_overall}`,
    `- 공개 테스트 GO 증거 점수: ${report.summary.manual_gate_public_go_evidence_score}`,
    "",
    "## 실행 증거",
    "",
    "| ID | 모델 | 상태 | usage | meta | output | 98 신호 | 경계 신호 |",
    "|---|---|---|---|---|---|---|---|",
    ...runResults.map((item) =>
      `| ${item.id} | ${item.model} | ${statusKo(item.pass)} | ${item.usage_logged}/${item.usage_exit_code} | ${item.meta_exit_code} | ${item.output_bytes} bytes | ${item.has_98_signal} | ${item.has_boundary_signal} |`,
    ),
    "",
    "## 판정",
    "",
    report.pass
      ? "- Gemini Pro/Flash read-only review evidence와 20년차 감독단 상태가 내부 자동 98+ 주장을 뒷받침한다. 공개 테스트 GO는 실제 수동 증거 전까지 닫혀 있다."
      : "- Gemini/감독단 증거 사슬에 누락 또는 실패가 있다.",
    "",
  ].join("\n");
}

const expectedRejected = selfTestGenericScope ? report.pass === false && runResults.some((item) => item.has_scope_signal === false) : null;

if (!selfTestGenericScope) {
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, markdown(), "utf8");
}

console.log(
  JSON.stringify(
    {
      pass: report.pass,
      expected_rejected: expectedRejected,
      required_runs: report.summary.required_runs,
      passed_runs: report.summary.passed_runs,
      pro_runs: report.summary.pro_runs,
      flash_runs: report.summary.flash_runs,
      director_internal_all_lenses_98_plus: report.summary.director_internal_all_lenses_98_plus,
      public_go_allowed: report.public_go_allowed,
      json: path.relative(root, jsonOutput),
      markdown: path.relative(root, mdOutput),
    },
    null,
    2,
  ),
);

if (selfTestGenericScope) {
  if (!expectedRejected) process.exitCode = 1;
} else if (!report.pass) process.exitCode = 1;
