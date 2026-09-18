import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const defaultExportPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json";
const jsonOutput = path.join(outputDir, "PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json");
const mdOutput = path.join(outputDir, "PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.md");
const validDecisions = new Set(["keep_runtime", "promote_chatterbox", "regen_needed", "waive"]);

function parseArgs(argv) {
  const args = {
    exportPath: defaultExportPath,
    selfTest: "",
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--export") args.exportPath = argv[++index] ?? args.exportPath;
    else if (token === "--self-test-valid") args.selfTest = "valid";
    else if (token === "--self-test-missing-decision") args.selfTest = "missing-decision";
    else if (token === "--self-test-stale-packet") args.selfTest = "stale-packet";
    else if (token === "--self-test-low-average") args.selfTest = "low-average";
    else if (token === "--self-test-no-owner") args.selfTest = "no-owner";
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

function packetLines(packet) {
  return packet?.lines ?? packet?.items ?? [];
}

function expectedIds(packet) {
  return packetLines(packet).map((line) => String(line.runtime_event_id ?? "").trim()).filter(Boolean);
}

function scoreForDecision(row) {
  const raw = row.decision === "promote_chatterbox" ? row.chatterbox_score : row.runtime_score;
  if (raw === null || raw === undefined || raw === "") return null;
  const score = Number(raw);
  return Number.isFinite(score) ? score : null;
}

function hasRiskNote(row) {
  return ["regen_needed", "waive"].includes(row.decision);
}

function noteLongEnough(value) {
  return String(value ?? "").trim().length >= 12;
}

function buildFixture(packet, mode) {
  const ids = expectedIds(packet);
  const rows = ids.map((id, index) => {
    let decision = "keep_runtime";
    if (index >= 10 && index < 15) decision = "promote_chatterbox";
    if (index >= 15 && index < 18) decision = "regen_needed";
    if (index >= 18) decision = "waive";
    return {
      no: index + 1,
      event_id: id,
      runtime_score: mode === "low-average" ? 86 : 92,
      chatterbox_score: decision === "promote_chatterbox" ? (mode === "low-average" ? 87 : 96) : 90,
      decision,
      notes: hasRiskNote({ decision }) ? `self-test ${decision} decision note` : "clear listening pass",
    };
  });
  if (mode === "missing-decision") rows[0].decision = "pending";
  const decidedRows = rows.filter((row) => row.decision && row.decision !== "pending").length;
  return {
    schema: "donggrol.part1.tts_20line_comparison_export.v1",
    source_packet: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
    generated_at: mode === "stale-packet" ? "2000-01-01T00:00:00.000Z" : packet.generated_at,
    exported_at: new Date().toISOString(),
    decision_owner: mode === "no-owner" ? "" : "self-test",
    rows,
    decided_rows: decidedRows,
    ready_for_manual_import: decidedRows === 20,
    public_go_allowed: mode === "false-go",
    manual_score_autofill_allowed: mode === "false-go",
  };
}

function validateExport({ exportData, packet, scorecard }) {
  const errors = [];
  const warnings = [];
  const ids = expectedIds(packet);
  const idSet = new Set(ids);
  const rows = Array.isArray(exportData?.rows) ? exportData.rows : [];
  const rowIds = rows.map((row) => String(row.event_id ?? "").trim()).filter(Boolean);
  const uniqueIds = unique(rowIds);
  const pendingRows = rows.filter((row) => !row.decision || row.decision === "pending").map((row) => row.event_id ?? "(missing)");
  const invalidRows = rows.filter((row) => row.decision && row.decision !== "pending" && !validDecisions.has(row.decision));
  const unknownIds = uniqueIds.filter((id) => !idSet.has(id));
  const missingIds = ids.filter((id) => !uniqueIds.includes(id));
  const duplicateIds = unique(rowIds.filter((id, index) => rowIds.indexOf(id) !== index));
  const selectedScores = rows.map(scoreForDecision);
  const scoredRows = selectedScores.filter((score) => score !== null);
  const selectedAverage =
    scoredRows.length === 20 ? Number((scoredRows.reduce((sum, score) => sum + score, 0) / scoredRows.length).toFixed(2)) : null;
  const outOfRangeRows = rows
    .filter((row) => {
      const scores = [row.runtime_score, row.chatterbox_score].filter((value) => value !== null && value !== undefined && value !== "");
      return scores.some((value) => !Number.isFinite(Number(value)) || Number(value) < 0 || Number(value) > 100);
    })
    .map((row) => row.event_id ?? "(missing)");
  const riskRowsWithoutNotes = rows.filter((row) => hasRiskNote(row) && !noteLongEnough(row.notes)).map((row) => row.event_id ?? "(missing)");
  const owner = exportData?.decision_owner ?? exportData?.owner ?? exportData?.reviewer ?? "";
  const scorecard95014 = (scorecard?.items ?? []).find((item) => item.id === "950-14") ?? null;

  if (exportData?.schema !== "donggrol.part1.tts_20line_comparison_export.v1") errors.push(`invalid schema: ${exportData?.schema ?? "missing"}`);
  if (exportData?.source_packet !== "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html") {
    errors.push(`invalid source_packet: ${exportData?.source_packet ?? "missing"}`);
  }
  if (exportData?.generated_at !== packet?.generated_at) errors.push("export generated_at does not match current TTS comparison packet");
  if (rows.length !== 20) errors.push(`export must include 20 rows: ${rows.length}`);
  if (Number(exportData?.decided_rows ?? 0) !== 20) errors.push(`decided_rows must be 20: ${exportData?.decided_rows ?? 0}`);
  if (pendingRows.length > 0) errors.push(`pending decisions remain: ${pendingRows.join(",")}`);
  if (invalidRows.length > 0) errors.push(`invalid decisions: ${invalidRows.map((row) => `${row.event_id}:${row.decision}`).join(",")}`);
  if (uniqueIds.length !== 20) errors.push(`unique event ids must be 20: ${uniqueIds.length}`);
  if (unknownIds.length > 0) errors.push(`unknown event ids: ${unknownIds.join(",")}`);
  if (missingIds.length > 0) errors.push(`missing event ids: ${missingIds.join(",")}`);
  if (duplicateIds.length > 0) errors.push(`duplicate event ids: ${duplicateIds.join(",")}`);
  if (outOfRangeRows.length > 0) errors.push(`score values must be 0-100: ${outOfRangeRows.join(",")}`);
  if (scoredRows.length !== 20) errors.push(`selected score rows must be 20: ${scoredRows.length}`);
  if (selectedAverage === null || selectedAverage < 90) errors.push(`selected score average must be >=90: ${selectedAverage ?? "pending"}`);
  if (!String(owner).trim()) errors.push("decision owner is required");
  if (riskRowsWithoutNotes.length > 0) errors.push(`regen/waiver rows require concrete notes: ${riskRowsWithoutNotes.join(",")}`);
  if (exportData?.public_go_allowed !== false) errors.push("TTS listening export must keep public_go_allowed=false");
  if (scorecard95014?.status !== "pending_manual" || scorecard95014?.floor_proven === true) {
    warnings.push("950-14 should remain pending until the filled manual evidence is imported");
  }
  if (exportData?.manual_score_autofill_allowed !== false) {
    errors.push("TTS listening export must keep manual_score_autofill_allowed=false");
  }

  return {
    pass: errors.length === 0,
    errors,
    warnings,
    owner_present: Boolean(String(owner).trim()),
    metrics: {
      rows: rows.length,
      decided_rows: rows.filter((row) => row.decision && row.decision !== "pending").length,
      unique_event_ids: uniqueIds.length,
      selected_score_rows: scoredRows.length,
      selected_score_average: selectedAverage,
      keep_runtime: rows.filter((row) => row.decision === "keep_runtime").length,
      promote_chatterbox: rows.filter((row) => row.decision === "promote_chatterbox").length,
      regen_needed: rows.filter((row) => row.decision === "regen_needed").length,
      waiver_rows: rows.filter((row) => row.decision === "waive").length,
      risk_rows_without_notes: riskRowsWithoutNotes.length,
    },
  };
}

function renderMarkdown(report) {
  return [
    "# Part 1 TTS Human Listening Export Audit",
    "",
    `- generated_at: ${report.generated_at}`,
    `- pass: ${report.pass}`,
    `- status: ${report.status}`,
    `- export_path: \`${report.export_path}\``,
    `- export_present: ${report.export_present}`,
    `- export_ready_for_apply: ${report.export_ready_for_apply}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${report.manual_score_autofill_allowed}`,
    `- scorecard_950_14_status: ${report.scorecard_950_14_status}`,
    `- selected_score_average: ${report.metrics.selected_score_average ?? "(pending)"}`,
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
    "## Reading",
    "",
    report.export_present
      ? report.export_ready_for_apply
        ? "- TTS human-listening export is ready to apply into the filled manual evidence path, but this audit still does not open Public GO by itself."
        : "- TTS human-listening export exists but is not safe to apply. Fix the listed errors before importing manual evidence."
      : "- No TTS human-listening export exists yet. This is a safe waiting state: 950-14 must remain pending until a real listening export is supplied.",
    "",
  ].join("\n");
}

async function buildReport({ exportPath, exportDataOverride = null }) {
  const [packet, workbenchAudit, scorecard] = await Promise.all([
    readJson("docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json", {}),
    readJson("docs/ops/PART1_MANUAL_EVIDENCE_WORKBENCH_AUDIT.json", {}),
    readJson("docs/ops/PART1_950_SCORECARD_AUDIT.json", {}),
  ]);
  const present = exportDataOverride ? true : await exists(exportPath);
  const exportData = exportDataOverride ?? (present ? await readJson(exportPath, null) : null);
  const validation = present ? validateExport({ exportData, packet, scorecard }) : null;
  const lines = packetLines(packet);
  const scorecard95014 = (scorecard?.items ?? []).find((item) => item.id === "950-14") ?? null;
  const waitingSafely = !present;
  const exportReady = present && validation?.pass === true;
  const checks = [
    check(
      "TTS-LISTEN-001",
      "Current TTS comparison packet has 20 runtime/Chatterbox rows and a runtime audio fingerprint.",
      packet?.schema === "donggrol.part1.tts_20line_comparison_packet.v1" &&
        lines.length === 20 &&
        /^[a-f0-9]{64}$/iu.test(String(packet?.runtime_audio_set_fingerprint ?? "")),
      `schema=${packet?.schema}, lines=${lines.length}, fingerprint=${packet?.runtime_audio_set_fingerprint ?? "missing"}`,
    ),
    check(
      "TTS-LISTEN-002",
      "Manual workbench audit is current enough to collect listening evidence.",
      workbenchAudit?.pass === true && Number(workbenchAudit?.metrics?.lines ?? 0) === 20,
      `workbenchPass=${workbenchAudit?.pass}, lines=${workbenchAudit?.metrics?.lines ?? "missing"}`,
    ),
    check(
      "TTS-LISTEN-003",
      "Scorecard keeps 950-14 pending until real listening evidence is imported.",
      scorecard95014?.status === "pending_manual" && scorecard95014?.floor_proven === false,
      `status=${scorecard95014?.status ?? "missing"}, floor=${scorecard95014?.floor_proven ?? "missing"}, score=${scorecard95014?.score ?? "missing"}`,
    ),
    check(
      "TTS-LISTEN-004",
      "Missing export is treated as safe waiting, not as proof.",
      waitingSafely || present,
      `export_present=${present}, waitingSafely=${waitingSafely}`,
    ),
    check(
      "TTS-LISTEN-005",
      "Existing export validates current packet, 20 decisions, score average, owner, and notes.",
      waitingSafely || exportReady,
      present ? `errors=${validation?.errors.join("; ") || "none"}` : "waiting_for_operator_export",
    ),
    check(
      "TTS-LISTEN-006",
      "This audit cannot open Public GO or score autofill.",
      exportData?.public_go_allowed !== true && exportData?.manual_score_autofill_allowed !== true,
      `exportPublicGo=${exportData?.public_go_allowed ?? "missing"}, exportAutofill=${exportData?.manual_score_autofill_allowed ?? "missing"}, auditPublicGo=false, auditAutofill=false`,
    ),
  ];
  const failed = checks.filter((item) => !item.pass);
  const report = {
    schema: "donggrol.part1.tts_human_listening_export_audit.v1",
    generated_at: new Date().toISOString(),
    pass: failed.length === 0,
    status: waitingSafely ? "waiting_for_operator_export" : exportReady ? "export_valid_ready_for_apply" : "export_invalid",
    export_path: exportPath,
    export_present: present,
    export_ready_for_apply: exportReady,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    scorecard_950_14_status: scorecard95014?.status ?? "missing",
    scorecard_950_14_score: scorecard95014?.score ?? null,
    scorecard_950_14_floor_proven: scorecard95014?.floor_proven === true,
    metrics: validation?.metrics ?? {
      rows: 0,
      decided_rows: 0,
      unique_event_ids: 0,
      selected_score_rows: 0,
      selected_score_average: null,
      keep_runtime: 0,
      promote_chatterbox: 0,
      regen_needed: 0,
      waiver_rows: 0,
      risk_rows_without_notes: 0,
    },
    errors: validation?.errors ?? [],
    warnings: validation?.warnings ?? [],
    checks,
    failed: failed.map((item) => ({ id: item.id, evidence: item.evidence })),
    artifacts: {
      json: "docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.json",
      markdown: "docs/ops/PART1_TTS_HUMAN_LISTENING_EXPORT_AUDIT.md",
    },
  };
  return report;
}

async function runSelfTest(mode) {
  const packet = await readJson("docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json", {});
  const exportData = buildFixture(packet, mode);
  const report = await buildReport({ exportPath: "self-test", exportDataOverride: exportData });
  const expectedValid = mode === "valid";
  const ok =
    report.pass === expectedValid &&
    (expectedValid
      ? report.export_ready_for_apply === true && report.public_go_allowed === false
      : report.errors.length > 0 && report.export_ready_for_apply === false);
  console.log(
    JSON.stringify(
      {
        self_test: mode,
        pass: ok,
        expected_valid: expectedValid,
        report_pass: report.pass,
        export_ready_for_apply: report.export_ready_for_apply,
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

  const report = await buildReport({ exportPath: args.exportPath });
  await mkdir(outputDir, { recursive: true });
  await writeFile(jsonOutput, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(mdOutput, renderMarkdown(report), "utf8");
  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        status: report.status,
        export_present: report.export_present,
        export_ready_for_apply: report.export_ready_for_apply,
        public_go_allowed: report.public_go_allowed,
        manual_score_autofill_allowed: report.manual_score_autofill_allowed,
        scorecard_950_14_status: report.scorecard_950_14_status,
        selected_score_average: report.metrics.selected_score_average,
        checks: report.checks.length,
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
