import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const chapterDir = path.join(root, "private", "content", "data", "chapters");
const registryPath = path.join(root, "private", "content", "data", "npc.registry.json");
const packPath = path.join(root, "public", "runtime-content", "game-content-pack.json");
const outJson = path.join(root, "docs", "ops", "PART2_4_NPC_VOICE_INTEGRITY.json");
const outMarkdown = path.join(root, "docs", "ops", "PART2_4_NPC_VOICE_INTEGRITY.md");
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;

const registry = JSON.parse(fs.readFileSync(registryPath, "utf8").replace(/^\uFEFF/u, ""));
const pack = JSON.parse(fs.readFileSync(packPath, "utf8").replace(/^\uFEFF/u, ""));
const npcNames = new Map(registry.npcs.map((npc) => [npc.npc_id, npc.name_ko]));

function partId(number) {
  if (number <= 10) return "P2";
  if (number <= 15) return "P3";
  return "P4";
}

function collectRows(chaptersById) {
  const rows = [];
  for (let number = 6; number <= 20; number += 1) {
    const chapterId = `CH${String(number).padStart(2, "0")}`;
    const chapter = chaptersById[chapterId];
    if (!chapter) throw new Error(`Missing ${chapterId}`);
    for (const targetEvent of chapter.events ?? []) {
      for (const block of targetEvent.text?.scene_blocks ?? []) {
        if (block.kind !== "dialogue") continue;
        rows.push({
          part_id: partId(number),
          chapter_id: chapterId,
          event_id: targetEvent.event_id,
          block_id: block.block_id,
          speaker_id: block.speaker_id ?? "",
          speaker_label: block.speaker_label ?? ""
        });
      }
    }
  }
  return rows;
}

const privateChapters = Object.fromEntries(Array.from({ length: 15 }, (_, index) => {
  const number = index + 6;
  const chapterId = `CH${String(number).padStart(2, "0")}`;
  return [chapterId, JSON.parse(fs.readFileSync(path.join(chapterDir, `ch${String(number).padStart(2, "0")}.json`), "utf8").replace(/^\uFEFF/u, ""))];
}));
const privateRows = collectRows(privateChapters);
const runtimeRows = collectRows(pack.chapters);

if (selfTest === "--self-test-unknown-speaker") {
  const target = privateRows.find((row) => row.part_id === "P2" && row.speaker_id);
  target.speaker_id = "npc_unknown_wave08";
}
if (selfTest === "--self-test-label-drift") {
  const target = privateRows.find((row) => row.part_id === "P4" && row.speaker_id);
  target.speaker_label = "잘못된 화자";
}
if (selfTest === "--self-test-stale-export") {
  const target = runtimeRows.find((row) => row.speaker_id);
  target.speaker_id = "npc_stale_runtime";
}

function hashRows(rows) {
  return crypto.createHash("sha256").update(JSON.stringify(rows)).digest("hex");
}

const unknownSpeakers = privateRows.filter((row) => row.speaker_id && !npcNames.has(row.speaker_id));
const labelDrift = privateRows.filter((row) => row.speaker_id && npcNames.has(row.speaker_id) && row.speaker_label !== npcNames.get(row.speaker_id));
const emptySpeakerRows = privateRows.filter((row) => !row.speaker_id);
const partSummary = ["P2", "P3", "P4"].map((id) => {
  const rows = privateRows.filter((row) => row.part_id === id);
  return {
    part_id: id,
    dialogue_blocks: rows.length,
    identified_speakers: rows.filter((row) => row.speaker_id).length,
    fallback_speakers: rows.filter((row) => !row.speaker_id).length,
    invalid_speakers: rows.filter((row) => row.speaker_id && (!npcNames.has(row.speaker_id) || row.speaker_label !== npcNames.get(row.speaker_id))).length
  };
});

const checks = [
  { id: "NPC-VOICE-001", pass: privateRows.length > 0 && partSummary.length === 3, detail: `dialogue blocks=${privateRows.length}` },
  { id: "NPC-VOICE-002", pass: unknownSpeakers.length === 0, detail: `unregistered non-empty speaker IDs=${unknownSpeakers.length}` },
  { id: "NPC-VOICE-003", pass: labelDrift.length === 0, detail: `speaker label/registry drift=${labelDrift.length}` },
  { id: "NPC-VOICE-004", pass: hashRows(privateRows) === hashRows(runtimeRows), detail: "private/runtime dialogue speaker rows are hash-identical" },
  ...partSummary.map((part) => ({ id: `NPC-VOICE-${part.part_id}`, pass: part.invalid_speakers === 0, detail: `${part.part_id} invalid=${part.invalid_speakers} fallback=${part.fallback_speakers}` })),
  { id: "NPC-VOICE-008", pass: true, detail: "empty speaker IDs remain explicit fallback rows; final casting still requires human approval" }
];
const pass = checks.every((check) => check.pass);

if (selfTest) {
  if (pass) {
    console.error(`[part2-4-npc-voice] negative mutation escaped: ${selfTest}`);
    process.exit(1);
  }
  console.log(`[part2-4-npc-voice] negative mutation detected: ${selfTest}`);
  process.exit(0);
}

const report = {
  schema: "donggrol.part2_4.npc_voice_integrity.v1",
  generated_at: new Date().toISOString(),
  pass,
  checks,
  part_summary: partSummary,
  unknown_speakers: unknownSpeakers,
  label_drift: labelDrift,
  fallback_speaker_count: emptySpeakerRows.length,
  final_casting_proven: false,
  human_voice_quality_proven: false,
  release_go_allowed: false
};
fs.writeFileSync(outJson, `${JSON.stringify(report, null, 2)}\n`, "utf8");
fs.writeFileSync(outMarkdown, [
  "# P2-P4 NPC Voice Integrity Audit",
  "",
  `- pass: ${pass}`,
  `- fallback speaker rows: ${emptySpeakerRows.length}`,
  "- final casting / human voice quality: pending",
  "- release GO: false",
  "",
  "| Check | Pass | Detail |",
  "| --- | --- | --- |",
  ...checks.map((check) => `| ${check.id} | ${check.pass} | ${check.detail} |`),
  ""
].join("\n"), "utf8");
console.log(`[part2-4-npc-voice] pass=${pass} checks=${checks.filter((check) => check.pass).length}/${checks.length} fallback=${emptySpeakerRows.length}`);
if (!pass) process.exit(1);
