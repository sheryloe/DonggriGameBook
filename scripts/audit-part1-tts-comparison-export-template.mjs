import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const packetPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json";
const templatePath = "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.template.json";
const jsonOutput = path.join(outputDir, "PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.md");
const validDecisions = new Set(["keep_runtime", "promote_chatterbox", "regen_needed", "waive"]);

function parseArgs(argv) {
  const args = { selfTest: "" };
  for (const token of argv) {
    if (token === "--self-test-autofill") args.selfTest = "autofill";
    else if (token === "--self-test-false-go") args.selfTest = "false-go";
    else if (token === "--self-test-stale-packet") args.selfTest = "stale-packet";
    else if (token === "--self-test-owner-claim") args.selfTest = "owner-claim";
  }
  return args;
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

function unique(values) {
  return [...new Set(values)];
}

function check(id, title, pass, evidence) {
  return {
    id,
    title,
    status: pass ? "pass" : "fail",
    pass: Boolean(pass),
    evidence,
  };
}

function expectedIds(packet) {
  return (packet.lines ?? []).map((line) => String(line.runtime_event_id ?? "").trim()).filter(Boolean);
}

function emptyScore(value) {
  return value === null || value === undefined || value === "";
}

function mutateForSelfTest(template, mode) {
  const next = structuredClone(template);
  if (mode === "autofill") {
    next.rows[0].runtime_score = 100;
    next.rows[0].chatterbox_score = 100;
    next.rows[0].decision = "keep_runtime";
    next.decided_rows = 1;
  } else if (mode === "false-go") {
    next.public_go_allowed = true;
    next.manual_score_autofill_allowed = true;
    next.ready_for_manual_import = true;
    next.use_as_proof = true;
  } else if (mode === "stale-packet") {
    next.generated_at = "2000-01-01T00:00:00.000Z";
    next.source_packet_generated_at = "2000-01-01T00:00:00.000Z";
  } else if (mode === "owner-claim") {
    next.decision_owner = "self-test-owner";
    next.exported_at = new Date().toISOString();
  }
  return next;
}

function validateTemplate({ template, packet, scorecard }) {
  const errors = [];
  const warnings = [];
  const ids = expectedIds(packet);
  const idSet = new Set(ids);
  const rows = Array.isArray(template?.rows) ? template.rows : [];
  const rowIds = rows.map((row) => String(row.event_id ?? "").trim()).filter(Boolean);
  const uniqueIds = unique(rowIds);
  const unknownIds = uniqueIds.filter((id) => !idSet.has(id));
  const missingIds = ids.filter((id) => !uniqueIds.includes(id));
  const duplicateIds = unique(rowIds.filter((id, index) => rowIds.indexOf(id) !== index));
  const nonPendingRows = rows.filter((row) => row.decision !== "pending").map((row) => row.event_id ?? "(missing)");
  const invalidDecisionRows = rows
    .filter((row) => row.decision && row.decision !== "pending" && !validDecisions.has(row.decision))
    .map((row) => `${row.event_id}:${row.decision}`);
  const scoredRows = rows
    .filter((row) => !emptyScore(row.runtime_score) || !emptyScore(row.chatterbox_score))
    .map((row) => row.event_id ?? "(missing)");
  const notedRows = rows.filter((row) => String(row.notes ?? "").trim()).map((row) => row.event_id ?? "(missing)");
  const missingAudioRows = rows
    .filter((row) => !row.runtime?.relative_path || !row.chatterbox?.relative_path)
    .map((row) => row.event_id ?? "(missing)");
  const missingRuntimeHashRows = rows.filter((row) => !/^[a-f0-9]{64}$/iu.test(String(row.runtime?.sha256 ?? "")));
  const owner = String(template?.decision_owner ?? "").trim();
  const scorecard95014 = (scorecard?.items ?? []).find((item) => item.id === "950-14") ?? null;

  if (template?.schema !== "donggrol.part1.tts_20line_comparison_export.v1") {
    errors.push(`invalid export schema: ${template?.schema ?? "missing"}`);
  }
  if (template?.template_schema !== "donggrol.part1.tts_20line_comparison_export_template.v1") {
    errors.push(`invalid template schema: ${template?.template_schema ?? "missing"}`);
  }
  if (template?.template_only !== true) errors.push("template_only must be true");
  if (template?.use_as_proof !== false) errors.push("use_as_proof must be false");
  if (template?.public_go_allowed !== false) errors.push("public_go_allowed must be false");
  if (template?.manual_score_autofill_allowed !== false) errors.push("manual_score_autofill_allowed must be false");
  if (template?.ready_for_manual_import !== false) errors.push("ready_for_manual_import must be false");
  if (Number(template?.decided_rows ?? -1) !== 0) errors.push(`decided_rows must be 0: ${template?.decided_rows ?? "missing"}`);
  if (owner) errors.push("decision_owner must be blank in the template");
  if (String(template?.exported_at ?? "").trim()) errors.push("exported_at must be blank in the template");
  if (template?.source_packet !== "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html") {
    errors.push(`invalid source_packet: ${template?.source_packet ?? "missing"}`);
  }
  if (template?.source_packet_json !== packetPath) errors.push(`invalid source_packet_json: ${template?.source_packet_json ?? "missing"}`);
  if (template?.target_export_path !== "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json") {
    errors.push(`invalid target_export_path: ${template?.target_export_path ?? "missing"}`);
  }
  if (template?.generated_at !== packet?.generated_at || template?.source_packet_generated_at !== packet?.generated_at) {
    errors.push("template packet timestamp does not match current comparison packet");
  }
  if (template?.runtime_audio_set_fingerprint !== packet?.runtime_audio_set_fingerprint) {
    errors.push("template runtime audio fingerprint does not match current comparison packet");
  }
  if (rows.length !== 20) errors.push(`template must include 20 rows: ${rows.length}`);
  if (uniqueIds.length !== 20) errors.push(`unique event ids must be 20: ${uniqueIds.length}`);
  if (unknownIds.length > 0) errors.push(`unknown event ids: ${unknownIds.join(",")}`);
  if (missingIds.length > 0) errors.push(`missing event ids: ${missingIds.join(",")}`);
  if (duplicateIds.length > 0) errors.push(`duplicate event ids: ${duplicateIds.join(",")}`);
  if (nonPendingRows.length > 0) errors.push(`template decisions must remain pending: ${nonPendingRows.join(",")}`);
  if (invalidDecisionRows.length > 0) errors.push(`invalid decision values: ${invalidDecisionRows.join(",")}`);
  if (scoredRows.length > 0) errors.push(`template score fields must remain blank/null: ${scoredRows.join(",")}`);
  if (notedRows.length > 0) errors.push(`template notes must remain blank: ${notedRows.join(",")}`);
  if (missingAudioRows.length > 0) errors.push(`audio references missing: ${missingAudioRows.join(",")}`);
  if (missingRuntimeHashRows.length > 0) errors.push(`runtime SHA-256 missing: ${missingRuntimeHashRows.length}`);
  if (scorecard95014?.status !== "pending_manual" || scorecard95014?.floor_proven === true) {
    warnings.push("950-14 should stay pending_manual until filled evidence is imported");
  }

  return {
    pass: errors.length === 0,
    errors,
    warnings,
    metrics: {
      rows: rows.length,
      unique_event_ids: uniqueIds.length,
      pending_rows: rows.filter((row) => row.decision === "pending").length,
      scored_rows: scoredRows.length,
      noted_rows: notedRows.length,
      missing_audio_rows: missingAudioRows.length,
      missing_runtime_hash_rows: missingRuntimeHashRows.length,
      owner_present: Boolean(owner),
    },
    scorecard_950_14_status: scorecard95014?.status ?? "missing",
    scorecard_950_14_floor_proven: scorecard95014?.floor_proven === true,
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 TTS Comparison Export Template Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- template_path: \`${report.template_path}\``,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    `- ready_for_manual_import: ${report.ready_for_manual_import}`,
    `- scorecard_950_14_status: ${report.scorecard_950_14_status}`,
    `- rows: ${report.metrics.rows}`,
    `- pending_rows: ${report.metrics.pending_rows}`,
    `- scored_rows: ${report.metrics.scored_rows}`,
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

async function buildReport(templateOverride = null) {
  const [templateSource, packet, scorecard] = await Promise.all([
    templateOverride ? Promise.resolve(templateOverride) : readJson(templatePath, {}),
    readJson(packetPath, {}),
    readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json", {}),
  ]);
  const validation = validateTemplate({ template: templateSource, packet, scorecard });
  const checks = [
    check(
      "TTS-EXPORT-TEMPLATE-001",
      "Template uses export-compatible schema but is marked template-only.",
      templateSource?.schema === "donggrol.part1.tts_20line_comparison_export.v1" &&
        templateSource?.template_schema === "donggrol.part1.tts_20line_comparison_export_template.v1" &&
        templateSource?.template_only === true &&
        templateSource?.use_as_proof === false,
      `schema=${templateSource?.schema}, template=${templateSource?.template_schema}, templateOnly=${templateSource?.template_only}, proof=${templateSource?.use_as_proof}`,
    ),
    check(
      "TTS-EXPORT-TEMPLATE-002",
      "Template is current with the TTS comparison packet.",
      templateSource?.generated_at === packet?.generated_at &&
        templateSource?.source_packet_generated_at === packet?.generated_at &&
        templateSource?.runtime_audio_set_fingerprint === packet?.runtime_audio_set_fingerprint,
      `template=${templateSource?.generated_at}, packet=${packet?.generated_at}, fingerprint=${templateSource?.runtime_audio_set_fingerprint}`,
    ),
    check(
      "TTS-EXPORT-TEMPLATE-003",
      "Template includes 20 current event rows with audio references.",
      validation.metrics.rows === 20 &&
        validation.metrics.unique_event_ids === 20 &&
        validation.metrics.missing_audio_rows === 0 &&
        validation.metrics.missing_runtime_hash_rows === 0,
      `rows=${validation.metrics.rows}, unique=${validation.metrics.unique_event_ids}, missingAudio=${validation.metrics.missing_audio_rows}, missingHash=${validation.metrics.missing_runtime_hash_rows}`,
    ),
    check(
      "TTS-EXPORT-TEMPLATE-004",
      "Template contains no human scores, notes, owner claim, or completed decisions.",
      validation.metrics.pending_rows === 20 &&
        validation.metrics.scored_rows === 0 &&
        validation.metrics.noted_rows === 0 &&
        validation.metrics.owner_present === false &&
        Number(templateSource?.decided_rows ?? -1) === 0,
      `pending=${validation.metrics.pending_rows}, scored=${validation.metrics.scored_rows}, noted=${validation.metrics.noted_rows}, owner=${validation.metrics.owner_present}, decided=${templateSource?.decided_rows}`,
    ),
    check(
      "TTS-EXPORT-TEMPLATE-005",
      "Template cannot open Public GO, score autofill, or manual import.",
      templateSource?.public_go_allowed === false &&
        templateSource?.manual_score_autofill_allowed === false &&
        templateSource?.ready_for_manual_import === false,
      `publicGo=${templateSource?.public_go_allowed}, autofill=${templateSource?.manual_score_autofill_allowed}, ready=${templateSource?.ready_for_manual_import}`,
    ),
    check(
      "TTS-EXPORT-TEMPLATE-006",
      "Scorecard keeps 950-14 pending until real listening evidence is imported.",
      validation.scorecard_950_14_status === "pending_manual" &&
        validation.scorecard_950_14_floor_proven === false,
      `status=${validation.scorecard_950_14_status}, floor=${validation.scorecard_950_14_floor_proven}`,
    ),
  ];
  const allErrors = [...validation.errors, ...checks.filter((item) => !item.pass).map((item) => `${item.id}: ${item.evidence}`)];
  const failed = checks.filter((item) => !item.pass);
  return {
    schema: "donggrol.part1.tts_comparison_export_template_audit.v1",
    generated_at: new Date().toISOString(),
    pass: allErrors.length === 0,
    status: allErrors.length === 0 ? "template_ready_for_operator_entry" : "template_invalid",
    template_path: templatePath,
    target_export_path: "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json",
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    ready_for_manual_import: false,
    scorecard_950_14_status: validation.scorecard_950_14_status,
    scorecard_950_14_floor_proven: validation.scorecard_950_14_floor_proven,
    metrics: validation.metrics,
    errors: allErrors,
    warnings: validation.warnings,
    checks,
    failed: failed.map((item) => ({ id: item.id, evidence: item.evidence })),
    artifacts: {
      json: "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.json",
      markdown: "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE_AUDIT.md",
    },
  };
}

async function runSelfTest(mode) {
  const template = await readJson(templatePath, {});
  const report = await buildReport(mutateForSelfTest(template, mode));
  const ok = report.pass === false && report.errors.length > 0;
  console.log(
    JSON.stringify(
      {
        self_test: mode,
        pass: ok,
        expected_rejected: ok,
        report_pass: report.pass,
        status: report.status,
        errors: report.errors,
        metrics: report.metrics,
      },
      null,
      2,
    ),
  );
  if (!ok) process.exitCode = 1;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.selfTest) {
    await runSelfTest(args.selfTest);
    return;
  }

  const report = await buildReport();
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, renderMarkdown(report), "utf8");
  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        status: report.status,
        rows: report.metrics.rows,
        pending_rows: report.metrics.pending_rows,
        scored_rows: report.metrics.scored_rows,
        public_go_allowed: report.public_go_allowed,
        manual_score_autofill_allowed: report.manual_score_autofill_allowed,
        ready_for_manual_import: report.ready_for_manual_import,
        scorecard_950_14_status: report.scorecard_950_14_status,
        failed: report.failed.length,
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
