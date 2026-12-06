import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outputDir = path.join(root, "docs", "ops");
const packetPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.json";
const templateJsonPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.template.json";
const templateMdPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT_TEMPLATE.md";
const targetExportPath = "docs/ops/PART1_TTS_20LINE_COMPARISON_EXPORT.json";

async function readJson(relativePath) {
  const text = await readFile(path.join(root, relativePath), "utf8");
  return JSON.parse(text.replace(/^\uFEFF/u, ""));
}

function normalize(value) {
  return String(value ?? "").replaceAll("|", "/").replace(/\r?\n/gu, " ");
}

function rowFromPacketLine(line) {
  return {
    no: Number(line.no ?? 0),
    event_id: String(line.runtime_event_id ?? "").trim(),
    chapter_id: line.chapter_id ?? "",
    label: line.korean_label ?? line.runtime_event_id ?? "",
    runtime_score: null,
    chatterbox_score: null,
    decision: "pending",
    notes: "",
    runtime: {
      relative_path: line.runtime?.relative_path ?? "",
      browser_path: line.runtime?.browser_path ?? "",
      duration_seconds: line.runtime?.duration_seconds ?? null,
      avg_bitrate_kbps: line.runtime?.avg_bitrate_kbps ?? null,
      sha256: line.runtime?.sha256 ?? "",
      sha256_short: line.runtime?.sha256_short ?? "",
    },
    chatterbox: {
      relative_path: line.chatterbox?.relative_path ?? "",
      duration_seconds: line.chatterbox?.duration_seconds ?? null,
      provider: line.chatterbox?.provider ?? "chatterbox-multilingual-v2",
      status: line.chatterbox?.status ?? "missing",
    },
  };
}

function buildTemplate(packet) {
  const rows = (packet.lines ?? []).map(rowFromPacketLine);
  return {
    schema: "donggrol.part1.tts_20line_comparison_export.v1",
    template_schema: "donggrol.part1.tts_20line_comparison_export_template.v1",
    template_only: true,
    use_as_proof: false,
    source_packet: "docs/ops/PART1_TTS_20LINE_COMPARISON_PACKET.html",
    source_packet_json: packetPath,
    source_packet_generated_at: packet.generated_at ?? "",
    generated_at: packet.generated_at ?? "",
    template_generated_at: new Date().toISOString(),
    runtime_audio_set_fingerprint: packet.runtime_audio_set_fingerprint ?? "",
    target_export_path: targetExportPath,
    exported_at: "",
    decision_owner: "",
    rows,
    decided_rows: 0,
    ready_for_manual_import: false,
    public_go_allowed: false,
    manual_score_autofill_allowed: false,
    scorecard_item: "950-14",
    allowed_decisions: ["keep_runtime", "promote_chatterbox", "regen_needed", "waive"],
    operator_notes: [
      "Fill every runtime_score and chatterbox_score by listening, 0-100.",
      "Choose one decision per row: keep_runtime, promote_chatterbox, regen_needed, or waive.",
      "Add concrete notes for every regen_needed or waive row.",
      "Set decision_owner and exported_at only after real listening.",
      "Keep public_go_allowed=false; this export only feeds the manual evidence importer.",
    ],
  };
}

function renderMarkdown(template) {
  const rows = template.rows.map(
    (row) =>
      `| ${row.no} | ${row.chapter_id} | ${row.event_id} | ${normalize(row.label)} | ${row.decision} | ${row.runtime_score ?? ""} | ${row.chatterbox_score ?? ""} | \`${normalize(row.runtime.relative_path)}\` | \`${normalize(row.chatterbox.relative_path)}\` |`,
  );
  return [
    "# Part 1 TTS 20-line Comparison Export Template",
    "",
    `- template_generated_at: ${template.template_generated_at}`,
    `- source_packet_generated_at: ${template.source_packet_generated_at}`,
    `- target_export_path: \`${template.target_export_path}\``,
    `- template_only: ${template.template_only}`,
    `- use_as_proof: ${template.use_as_proof}`,
    `- public_go_allowed: ${template.public_go_allowed}`,
    `- manual_score_autofill_allowed: ${template.manual_score_autofill_allowed}`,
    `- ready_for_manual_import: ${template.ready_for_manual_import}`,
    `- decided_rows: ${template.decided_rows}/${template.rows.length}`,
    `- runtime_audio_set_fingerprint: \`${template.runtime_audio_set_fingerprint}\``,
    "",
    "## Operator Fields",
    "",
    "- decision_owner is intentionally blank until a real listener owns the export.",
    "- exported_at is intentionally blank until the real listening export is finalized.",
    "- runtime_score and chatterbox_score are intentionally blank/null in this template.",
    "- decision is intentionally pending in this template.",
    "",
    "## Rows",
    "",
    "| no | chapter | event_id | label | decision | runtime_score | chatterbox_score | runtime_audio | chatterbox_audio |",
    "| ---: | --- | --- | --- | --- | ---: | ---: | --- | --- |",
    ...rows,
    "",
  ].join("\n");
}

const packet = await readJson(packetPath);
const template = buildTemplate(packet);
await mkdir(outputDir, { recursive: true });
await writeFile(path.join(root, templateJsonPath), `${JSON.stringify(template, null, 2)}\n`, "utf8");
await writeFile(path.join(root, templateMdPath), renderMarkdown(template), "utf8");

console.log(
  JSON.stringify(
    {
      schema: template.template_schema,
      generated_at: template.template_generated_at,
      source_packet_generated_at: template.source_packet_generated_at,
      rows: template.rows.length,
      decided_rows: template.decided_rows,
      ready_for_manual_import: template.ready_for_manual_import,
      public_go_allowed: template.public_go_allowed,
      manual_score_autofill_allowed: template.manual_score_autofill_allowed,
      template_only: template.template_only,
      use_as_proof: template.use_as_proof,
      json: templateJsonPath,
      markdown: templateMdPath,
    },
    null,
    2,
  ),
);
