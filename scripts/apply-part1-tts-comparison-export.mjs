import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "docs", "ops");
const currentPacketPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json";
const defaultExportPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json";
const defaultInputPath = "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.template.json";
const defaultOutputPath = "docs/ops/PART1_MANUAL_EVIDENCE_FILLED.json";
const auditJsonPath = path.join(outDir, "PART1_TTS_COMPARISON_EXPORT_APPLY_AUDIT.json");
const auditMdPath = path.join(outDir, "PART1_TTS_COMPARISON_EXPORT_APPLY_AUDIT.md");
const validDecisions = new Set(["keep_runtime", "promote_chatterbox", "regen_needed", "waive"]);

function parseArgs(argv) {
  const args = {
    exportPath: defaultExportPath,
    inputPath: defaultInputPath,
    outputPath: defaultOutputPath,
    owner: "",
    dryRun: false,
    selfTest: "",
  };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--export") args.exportPath = argv[++index] ?? args.exportPath;
    else if (token === "--input") args.inputPath = argv[++index] ?? args.inputPath;
    else if (token === "--output") args.outputPath = argv[++index] ?? args.outputPath;
    else if (token === "--owner") args.owner = argv[++index] ?? "";
    else if (token === "--dry-run") args.dryRun = true;
    else if (token === "--self-test") args.selfTest = "valid";
    else if (token === "--self-test-missing-decision") args.selfTest = "missing-decision";
    else if (token === "--self-test-stale-packet") args.selfTest = "stale-packet";
    else if (token === "--self-test-unknown-event") args.selfTest = "unknown-event";
    else if (token === "--self-test-no-owner") args.selfTest = "no-owner";
  }
  return args;
}

async function readJson(relativePath) {
  return JSON.parse((await readFile(path.join(root, relativePath), "utf8")).replace(/^\uFEFF/u, ""));
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function unique(values) {
  return [...new Set(values)];
}

function rangeOk(value) {
  return value === null || value === undefined || (Number.isFinite(Number(value)) && Number(value) >= 0 && Number(value) <= 100);
}

function eventIdsFromPacket(packet) {
  return (packet.lines ?? []).map((line) => line.runtime_event_id);
}

function groupRows(rows) {
  return {
    keep_runtime_rows: rows.filter((row) => row.decision === "keep_runtime").map((row) => row.event_id),
    promote_chatterbox_rows: rows.filter((row) => row.decision === "promote_chatterbox").map((row) => row.event_id),
    regen_candidate_rows: rows.filter((row) => row.decision === "regen_needed").map((row) => row.event_id),
    waiver_rows: rows.filter((row) => row.decision === "waive").map((row) => row.event_id),
  };
}

function scoreForDecision(row) {
  const raw = row.decision === "promote_chatterbox" ? row.chatterbox_score : row.runtime_score;
  if (raw === null || raw === undefined || raw === "") return null;
  const score = Number(raw);
  return Number.isFinite(score) ? score : null;
}

function validateExport({ exportData, packet, owner }) {
  const errors = [];
  const warnings = [];
  const expectedIds = eventIdsFromPacket(packet);
  const expectedSet = new Set(expectedIds);
  const rows = Array.isArray(exportData.rows) ? exportData.rows : [];
  const rowIds = rows.map((row) => row.event_id);
  const uniqueIds = unique(rowIds);
  const decisions = rows.map((row) => row.decision);
  const pendingRows = rows.filter((row) => !row.decision || row.decision === "pending").map((row) => row.event_id ?? "(missing)");
  const invalidRows = rows.filter((row) => row.decision && row.decision !== "pending" && !validDecisions.has(row.decision));
  const unknownIds = uniqueIds.filter((id) => !expectedSet.has(id));
  const missingIds = expectedIds.filter((id) => !uniqueIds.includes(id));
  const duplicateIds = rowIds.filter((id, index) => rowIds.indexOf(id) !== index);
  const badScoreRows = rows
    .filter((row) => !rangeOk(row.runtime_score) || !rangeOk(row.chatterbox_score))
    .map((row) => row.event_id ?? "(missing)");
  const selectedScores = rows.map(scoreForDecision);
  const scoredRows = selectedScores.filter((score) => score !== null);
  const scoreAverage =
    scoredRows.length === 20 ? Number((scoredRows.reduce((sum, score) => sum + score, 0) / scoredRows.length).toFixed(2)) : null;
  const unnotedRiskRows = rows
    .filter((row) => ["regen_needed", "waive"].includes(row.decision) && !String(row.notes ?? "").trim())
    .map((row) => row.event_id ?? "(missing)");

  if (exportData.schema !== "donggrol.part1.tts_20line_comparison_export.v1") errors.push(`invalid export schema: ${exportData.schema}`);
  if (exportData.source_packet !== "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html") errors.push(`invalid source_packet: ${exportData.source_packet}`);
  if (exportData.generated_at !== packet.generated_at) errors.push("export generated_at does not match current comparison packet");
  if (rows.length !== 20) errors.push(`export must include 20 rows: ${rows.length}`);
  if (Number(exportData.decided_rows ?? 0) !== 20) errors.push(`decided_rows must be 20: ${exportData.decided_rows ?? 0}`);
  if (pendingRows.length > 0) errors.push(`pending decisions remain: ${pendingRows.join(",")}`);
  if (invalidRows.length > 0) errors.push(`invalid decisions: ${invalidRows.map((row) => `${row.event_id}:${row.decision}`).join(",")}`);
  if (uniqueIds.length !== 20) errors.push(`unique event decisions must be 20: ${uniqueIds.length}`);
  if (unknownIds.length > 0) errors.push(`unknown event ids: ${unknownIds.join(",")}`);
  if (missingIds.length > 0) errors.push(`missing event ids: ${missingIds.join(",")}`);
  if (duplicateIds.length > 0) errors.push(`duplicate event ids: ${unique(duplicateIds).join(",")}`);
  if (badScoreRows.length > 0) errors.push(`score values must be 0-100 or blank: ${badScoreRows.join(",")}`);
  if (unnotedRiskRows.length > 0) errors.push(`regen/waive rows require notes: ${unnotedRiskRows.join(",")}`);
  if (!String(owner ?? "").trim()) errors.push("decision owner is required");
  if (exportData.public_go_allowed !== false) warnings.push("export public_go_allowed should remain false");
  if (exportData.ready_for_manual_import !== true) warnings.push("ready_for_manual_import is not true even though a full decision export is required");

  return {
    pass: errors.length === 0,
    errors,
    warnings,
    rows,
    grouped: groupRows(rows),
    metrics: {
      rows: rows.length,
      decided_rows: rows.filter((row) => row.decision && row.decision !== "pending").length,
      unique_event_ids: uniqueIds.length,
      keep_runtime: rows.filter((row) => row.decision === "keep_runtime").length,
      promote_chatterbox: rows.filter((row) => row.decision === "promote_chatterbox").length,
      regen_needed: rows.filter((row) => row.decision === "regen_needed").length,
      waived_rows: rows.filter((row) => row.decision === "waive").length,
      selected_score_rows: scoredRows.length,
      selected_score_average: scoreAverage,
    },
  };
}

function buildNotes({ exportPath, exportData, validation }) {
  const parts = [
    `TTS comparison export applied from ${exportPath}.`,
    `packet_generated_at=${exportData.generated_at}`,
    `keep_runtime=${validation.metrics.keep_runtime}`,
    `promote_chatterbox=${validation.metrics.promote_chatterbox}`,
    `regen_needed=${validation.metrics.regen_needed}`,
    `waived_rows=${validation.metrics.waived_rows}`,
  ];
  const rowNotes = validation.rows
    .filter((row) => String(row.notes ?? "").trim())
    .map((row) => `${row.event_id}: ${String(row.notes).trim()}`);
  if (rowNotes.length > 0) parts.push(`row_notes=${rowNotes.join(" / ")}`);
  return parts.join("; ");
}

function applyExport({ manualEvidence, exportData, validation, owner, exportPath }) {
  const next = structuredClone(manualEvidence);
  const hasRegen = validation.grouped.regen_candidate_rows.length > 0;
  const scoreRowsByEvent = new Map(validation.rows.map((row) => [row.event_id, row]));
  next.template_only = false;
  next.exported_at = next.exported_at || new Date().toISOString();
  if (Array.isArray(next.tts?.rows_detail)) {
    const rowsDetail = next.tts.rows_detail.map((row) => {
      const exportRow = scoreRowsByEvent.get(row.runtime_event_id);
      const selectedScore = exportRow ? scoreForDecision(exportRow) : null;
      if (selectedScore === null) return row;
      const source = exportRow.decision === "promote_chatterbox" ? "chatterbox" : "runtime";
      const noteParts = [
        String(row.note ?? "").trim(),
        `comparison_selected=${source}`,
        String(exportRow.notes ?? "").trim(),
      ].filter(Boolean);
      return {
        ...row,
        total: selectedScore,
        note: unique(noteParts).join("; "),
      };
    });
    const scored = rowsDetail.filter((row) => Number.isFinite(Number(row.total)));
    const average =
      scored.length === rowsDetail.length && rowsDetail.length > 0
        ? Number((scored.reduce((sum, row) => sum + Number(row.total), 0) / scored.length).toFixed(2))
        : null;
    const critical = rowsDetail.filter((row) => /critical|fatal|p0_fail|fail|치명|실패|재생성/iu.test(String(row.note ?? ""))).length;
    next.tts = {
      ...(next.tts ?? {}),
      rows: rowsDetail.length,
      scored_rows: scored.length,
      unscored_rows: Math.max(0, rowsDetail.length - scored.length),
      score_average: average,
      critical_defect_count: critical,
      pass: rowsDetail.length === 20 && scored.length === 20 && average !== null && average >= 90 && critical === 0,
      rows_detail: rowsDetail,
    };
  }
  next.regeneration = {
    ...(next.regeneration ?? {}),
    decision: hasRegen ? "selected" : "waived",
    decision_owner: owner,
    notes: buildNotes({ exportPath, exportData, validation }),
    tts_comparison_packet: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
    comparison_packet_generated_at: exportData.generated_at,
    comparison_decided_rows: 20,
    keep_runtime_rows: validation.grouped.keep_runtime_rows,
    promote_chatterbox_rows: validation.grouped.promote_chatterbox_rows,
    regen_candidate_rows: validation.grouped.regen_candidate_rows,
    waiver_rows: validation.grouped.waiver_rows,
  };
  next.public_test_ready = false;
  next.safety_note =
    "TTS 비교 결정과 입력된 선택 점수만 병합된 상태다. 실제 모바일/audio 증거가 importer를 통과하기 전에는 Public GO 증거가 아니다.";
  return next;
}

function markdown(report) {
  return [
    "# Part 1 TTS 비교 Export 병합 감사",
    "",
    `- 생성 시각: ${report.generated_at}`,
    `- 통과: ${report.pass}`,
    `- dry run: ${report.dry_run}`,
    `- export: \`${report.inputs.export}\``,
    `- input: \`${report.inputs.input}\``,
    `- output: \`${report.inputs.output}\``,
    `- owner: ${report.owner || "(missing)"}`,
    `- rows: ${report.metrics.rows}`,
    `- decided: ${report.metrics.decided_rows}/20`,
    `- keep_runtime: ${report.metrics.keep_runtime}`,
    `- promote_chatterbox: ${report.metrics.promote_chatterbox}`,
    `- regen_needed: ${report.metrics.regen_needed}`,
    `- waived_rows: ${report.metrics.waived_rows}`,
    `- selected_score_rows: ${report.metrics.selected_score_rows}/20`,
    `- selected_score_average: ${report.metrics.selected_score_average ?? "(pending)"}`,
    `- public_go_allowed: ${report.public_go_allowed}`,
    "",
    "## Errors",
    "",
    ...(report.errors.length > 0 ? report.errors.map((item) => `- ${normalize(item)}`) : ["- 없음"]),
    "",
    "## Warnings",
    "",
    ...(report.warnings.length > 0 ? report.warnings.map((item) => `- ${normalize(item)}`) : ["- 없음"]),
    "",
    report.pass
      ? "- MANUAL-002 비교 결정과 입력된 선택 점수를 병합할 수 있다. 이 결과는 모바일 실증거를 대체하지 않는다."
      : "- Export 또는 입력 증거가 계약을 만족하지 않아 병합하지 않았다.",
    "",
  ].join("\n");
}

function buildFixtureExport(packet, mode) {
  const ids = eventIdsFromPacket(packet);
  const rows = ids.map((id, index) => {
    let decision = "keep_runtime";
    if (index >= 10 && index < 15) decision = "promote_chatterbox";
    if (index >= 15 && index < 18) decision = "regen_needed";
    if (index >= 18) decision = "waive";
    return {
      no: index + 1,
      event_id: id,
      runtime_score: 92,
      chatterbox_score: decision === "promote_chatterbox" ? 96 : 90,
      decision,
      notes: decision === "regen_needed" || decision === "waive" ? `self-test ${decision}` : "",
    };
  });
  if (mode === "missing-decision") {
    rows[0].decision = "pending";
  }
  if (mode === "unknown-event") {
    rows[0].event_id = "EV_CH99_UNKNOWN";
  }
  return {
    schema: "donggrol.part1.tts_20line_comparison_export.v1",
    source_packet: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
    generated_at: mode === "stale-packet" ? "2000-01-01T00:00:00.000Z" : packet.generated_at,
    exported_at: new Date().toISOString(),
    rows,
    decided_rows: rows.filter((row) => row.decision && row.decision !== "pending").length,
    regen_candidates: rows.filter((row) => row.decision === "regen_needed").map((row) => row.event_id),
    waiver_rows: rows.filter((row) => row.decision === "waive").map((row) => row.event_id),
    ready_for_manual_import: rows.length === 20 && rows.every((row) => row.decision && row.decision !== "pending"),
    public_go_allowed: false,
  };
}

async function runSelfTest(mode) {
  const packet = await readJson(currentPacketPath);
  const manualEvidence = await readJson(defaultInputPath);
  const owner = mode === "no-owner" ? "" : "self-test";
  const exportData = buildFixtureExport(packet, mode);
  const validation = validateExport({ exportData, packet, owner });
  const expectedPass = mode === "valid";
  let output = null;
  if (validation.pass) output = applyExport({ manualEvidence, exportData, validation, owner, exportPath: "self-test" });
  const ok =
    validation.pass === expectedPass &&
    (expectedPass
      ? output?.regeneration?.comparison_decided_rows === 20 &&
        output?.regeneration?.regen_candidate_rows?.length === 3 &&
        output?.regeneration?.decision === "selected" &&
        output?.public_test_ready === false
      : validation.errors.length > 0);
  console.log(
    JSON.stringify(
      {
        self_test: mode,
        pass: ok,
        expected_valid: expectedPass,
      validation_pass: validation.pass,
      errors: validation.errors,
      metrics: validation.metrics,
      output_tts: output?.tts
        ? {
            scored_rows: output.tts.scored_rows,
            score_average: output.tts.score_average,
            pass: output.tts.pass,
          }
        : null,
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

  const [packet, exportData, manualEvidence] = await Promise.all([
    readJson(currentPacketPath),
    readJson(args.exportPath),
    readJson(args.inputPath),
  ]);
  const validation = validateExport({ exportData, packet, owner: args.owner });
  const report = {
    schema: "donggrol.part1.tts_comparison_export_apply_audit.v1",
    generated_at: new Date().toISOString(),
    pass: validation.pass,
    dry_run: args.dryRun,
    public_go_allowed: false,
    owner: args.owner,
    inputs: {
      export: args.exportPath,
      input: args.inputPath,
      output: args.outputPath,
    },
    metrics: validation.metrics,
    errors: validation.errors,
    warnings: validation.warnings,
  };

  let output = null;
  if (validation.pass) {
    output = applyExport({
      manualEvidence,
      exportData,
      validation,
      owner: args.owner,
      exportPath: args.exportPath,
    });
    report.output_regeneration = {
      decision: output.regeneration.decision,
      comparison_decided_rows: output.regeneration.comparison_decided_rows,
      keep_runtime_rows: output.regeneration.keep_runtime_rows.length,
      promote_chatterbox_rows: output.regeneration.promote_chatterbox_rows.length,
      regen_candidate_rows: output.regeneration.regen_candidate_rows.length,
      waiver_rows: output.regeneration.waiver_rows.length,
    };
    report.output_tts = output.tts
      ? {
          scored_rows: output.tts.scored_rows,
          score_average: output.tts.score_average,
          pass: output.tts.pass,
        }
      : null;
  }

  await mkdir(outDir, { recursive: true });
  await writeFile(auditJsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  await writeFile(auditMdPath, markdown(report), "utf8");
  if (validation.pass && !args.dryRun) {
    await writeFile(path.join(root, args.outputPath), `${JSON.stringify(output, null, 2)}\n`, "utf8");
  }

  console.log(
    JSON.stringify(
      {
        pass: report.pass,
        dry_run: report.dry_run,
        output_written: report.pass && !args.dryRun ? args.outputPath : null,
        audit_json: path.relative(root, auditJsonPath),
        audit_markdown: path.relative(root, auditMdPath),
        errors: report.errors.length,
        warnings: report.warnings.length,
        public_go_allowed: report.public_go_allowed,
      },
      null,
      2,
    ),
  );
  if (!report.pass) process.exitCode = 1;
}

await main();
