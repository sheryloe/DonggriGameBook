import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const reportRoot = path.resolve(repoRoot, "../../storage/codex-control/reports/DonggrolGameBook/2026-08-15/p1-full-completion-ledgers");
const writeRequested = process.argv.includes("--write");
const confirmed = process.argv.includes("--confirm-ledger-write");
if (writeRequested !== confirmed) throw new Error("writing requires both --write and --confirm-ledger-write");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const formulaFamilies = [
  "얻은 것은", "이번 선택으로", "확보한 것은", "손에 남은 것은", "가져가는 값으로",
  "값으로 치렀다", "다음 구간의 조건으로 넘어간다", "다음 방에서 다시 계산된다", "챙기고 자리를 떴다",
];
const formulaPattern = new RegExp(`(${formulaFamilies.join("|")})`, "u");
const chapters = [];
const sourceFiles = [];

for (let number = 1; number <= 5; number += 1) {
  const id = `CH${String(number).padStart(2, "0")}`;
  const sourcePath = path.join(repoRoot, "private/content/data/chapters", `ch${String(number).padStart(2, "0")}.json`);
  const raw = await readFile(sourcePath, "utf8");
  chapters.push({ id, data: JSON.parse(raw) });
  sourceFiles.push({
    chapter_id: id,
    relative_path: path.relative(repoRoot, sourcePath).replaceAll("\\", "/"),
    bytes: Buffer.byteLength(raw),
    sha256: sha256(raw),
  });
}

const sourceFingerprint = sha256(sourceFiles.map((row) => `${row.relative_path}\0${row.bytes}\0${row.sha256}`).join("\n"));
const formulaRows = [];
const outcomeRows = [];

for (const chapter of chapters) {
  for (const event of chapter.data.events) {
    const textRows = [
      { field: "summary", index: 0, block_id: null, block_kind: null, text: event.text?.summary },
      ...(event.text?.body ?? []).map((text, index) => ({ field: "body", index, block_id: null, block_kind: null, text })),
      { field: "carry_line", index: 0, block_id: null, block_kind: null, text: event.text?.carry_line },
      ...(event.text?.scene_blocks ?? []).flatMap((block) => (block.lines ?? []).map((text, index) => ({
        field: "scene_blocks.lines", index, block_id: block.block_id ?? null, block_kind: block.kind ?? null, text,
      }))),
    ].filter((row) => typeof row.text === "string" && row.text.length > 0);

    for (const row of textRows) {
      const match = row.text.match(formulaPattern);
      if (!match) continue;
      formulaRows.push({
        row_id: `FORMULA-${String(formulaRows.length + 1).padStart(4, "0")}`,
        chapter_id: chapter.id,
        event_id: event.event_id,
        field: row.field,
        field_index: row.index,
        block_id: row.block_id,
        block_kind: row.block_kind,
        family: match[1],
        text: row.text,
        decision: null,
        decision_reason: null,
        reviewer_1: null,
        reviewer_2: null,
      });
    }

    if (event.event_type !== "outcome") continue;
    const blocks = event.text?.scene_blocks ?? [];
    const effects = [
      ...(event.on_enter_effects ?? []),
      ...(event.on_complete_effects ?? []),
      ...(event.choices ?? []).flatMap((choice) => choice.effects ?? []),
    ];
    const hasDialogue = blocks.some((block) => block.kind === "dialogue");
    const hasNarrativeTexture = blocks.some((block) => ["dialogue", "narration", "quote", "memory", "transmission"].includes(block.kind));
    const suggestedClass = hasDialogue ? "unique-emotional-beat" : effects.length > 0 && !hasNarrativeTexture ? "numeric-only-receipt" : "merge-safe";
    outcomeRows.push({
      row_id: `OUTCOME-${String(outcomeRows.length + 1).padStart(3, "0")}`,
      chapter_id: chapter.id,
      event_id: event.event_id,
      node_id: event.node_id ?? null,
      title: event.title ?? null,
      next_event_id: event.next_event_id ?? null,
      choice_ids: (event.choices ?? []).map((choice) => choice.choice_id),
      choice_previews: (event.choices ?? []).map((choice) => choice.preview ?? null),
      effect_count: effects.length,
      effect_ops: [...new Set(effects.map((effect) => effect.op).filter(Boolean))],
      block_kinds: [...new Set(blocks.map((block) => block.kind).filter(Boolean))],
      npc_ids: event.npc_ids ?? [],
      suggested_class: suggestedClass,
      suggestion_reason: hasDialogue ? "contains a dialogue block" : effects.length > 0 && !hasNarrativeTexture ? "effects exist without dialogue or narrative-texture blocks" : "no dialogue and no purely numeric receipt signature",
      decision: null,
      decision_reason: null,
      reviewer_1: null,
      reviewer_2: null,
    });
  }
}

if (formulaRows.length !== 528) throw new Error(`formula ledger drift: expected 528, observed ${formulaRows.length}`);
if (new Set(formulaRows.map((row) => row.event_id)).size !== 211) throw new Error("formula event coverage drift: expected 211 unique events");
if (outcomeRows.length !== 211) throw new Error(`outcome ledger drift: expected 211, observed ${outcomeRows.length}`);
if (outcomeRows.some((row) => row.choice_previews.some((preview) => preview !== ""))) throw new Error("outcome preview drift: every outcome choice preview must be exactly empty");

const countBy = (rows, key) => Object.fromEntries([...new Set(rows.map((row) => row[key]))].sort((a, b) => String(a).localeCompare(String(b))).map((value) => [value, rows.filter((row) => row[key] === value).length]));
const generatedAt = new Date().toISOString();
const formulaPayload = {
  schema_version: 1, generated_at: generatedAt, source_fingerprint_sha256: sourceFingerprint, source_files: sourceFiles,
  selection_contract: {
    included_fields: ["text.summary", "text.body[]", "text.carry_line", "text.scene_blocks[].lines[]"],
    excluded_fields: ["title", "choice.label", "choice.preview", "choice gain/cost/risk/condition labels"],
    regex_source: formulaPattern.source,
  },
  totals: { rows: formulaRows.length, unique_events: new Set(formulaRows.map((row) => row.event_id)).size, by_chapter: countBy(formulaRows, "chapter_id"), by_field: countBy(formulaRows, "field"), by_family: countBy(formulaRows, "family") },
  rows: formulaRows,
};
const outcomePayload = {
  schema_version: 1, generated_at: generatedAt, source_fingerprint_sha256: sourceFingerprint, source_files: sourceFiles,
  classification_contract: { allowed_decisions: ["unique-emotional-beat", "numeric-only-receipt", "merge-safe"], suggestion_is_not_decision: true, completion_requires_reviewed_rows: 211 },
  totals: { rows: outcomeRows.length, by_chapter: countBy(outcomeRows, "chapter_id"), by_suggestion: countBy(outcomeRows, "suggested_class"), decided: 0 },
  rows: outcomeRows,
};
const formulaJson = `${JSON.stringify(formulaPayload, null, 2)}\n`;
const outcomeJson = `${JSON.stringify(outcomePayload, null, 2)}\n`;
const manifest = {
  schema_version: 1, generated_at: generatedAt, source_fingerprint_sha256: sourceFingerprint, mode: writeRequested ? "write" : "plan",
  outputs: [
    { name: "formula-pattern-ledger.json", rows: 528, bytes: Buffer.byteLength(formulaJson), sha256: sha256(formulaJson) },
    { name: "outcome-classification-ledger.json", rows: 211, bytes: Buffer.byteLength(outcomeJson), sha256: sha256(outcomeJson) },
  ],
};
const manifestJson = `${JSON.stringify(manifest, null, 2)}\n`;

if (writeRequested) {
  await mkdir(reportRoot, { recursive: true });
  for (const [name, body] of [["formula-pattern-ledger.json", formulaJson], ["outcome-classification-ledger.json", outcomeJson], ["manifest.json", manifestJson]]) {
    const target = path.join(reportRoot, name);
    try {
      await readFile(target);
      throw new Error(`refusing to overwrite existing report: ${target}`);
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    await writeFile(target, body, "utf8");
  }
}

console.log(manifestJson.trim());
