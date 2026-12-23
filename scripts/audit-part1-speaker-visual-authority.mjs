import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const readJson = (relative) => JSON.parse(fs.readFileSync(path.join(root, relative), "utf8"));
const fixture = process.argv.find((arg) => arg.startsWith("--self-test="))?.slice("--self-test=".length) ?? null;
if (process.argv.slice(2).some((arg) => !arg.startsWith("--self-test="))) throw new Error("unknown_argument");

const authority = structuredClone(readJson("apps/part1/src/content/speakerVisualAuthority.json"));
if (fixture === "wrong-person") authority.speakers.npc_yoon_haein.subject_id = "npc_jung_noah";
if (fixture === "missing-fallback") authority.fallback.label_ko = "";
if (fixture && !["wrong-person", "missing-fallback"].includes(fixture)) throw new Error(`unknown_fixture:${fixture}`);

const registry = readJson("private/content/data/npc.registry.json");
const registryById = new Map(registry.npcs.map((row) => [row.npc_id, row]));
const media = readJson("packages/app-runtime/src/assets/part1ImmutableMediaIndex.json");
const mediaPaths = new Set(media.rows.map((row) => row.runtime_path));
const rows = [];
for (let chapter = 1; chapter <= 5; chapter += 1) {
  const chapterId = `CH${String(chapter).padStart(2, "0")}`;
  const source = readJson(`private/content/data/chapters/ch${String(chapter).padStart(2, "0")}.json`);
  for (const event of source.events ?? []) {
    for (const block of event.text?.scene_blocks ?? []) {
      if (!Object.hasOwn(block, "speaker_id") && !Object.hasOwn(block, "speaker_label")) continue;
      const visual = authority.speakers[block.speaker_id] ?? null;
      const assetPath = visual?.runtime_path ? path.join(root, "public", visual.runtime_path.slice(1)) : null;
      const failures = [];
      if (!block.speaker_id) failures.push("missing_speaker_id");
      if (!block.speaker_label) failures.push("missing_speaker_label");
      if (!registryById.has(block.speaker_id)) failures.push("unknown_speaker_id");
      if (registryById.get(block.speaker_id)?.name_ko !== block.speaker_label) failures.push("speaker_label_mismatch");
      if (!visual) failures.push("missing_visual_classification");
      if (visual && visual.subject_id !== block.speaker_id) failures.push("wrong_person");
      if (visual && visual.kind !== "bust") failures.push("invalid_visual_kind");
      if (visual && !mediaPaths.has(visual.runtime_path)) failures.push("media_index_missing");
      if (assetPath && !fs.existsSync(assetPath)) failures.push("asset_missing");
      rows.push({ chapter_id: chapterId, event_id: event.event_id, block_id: block.block_id, speaker_id: block.speaker_id ?? null, speaker_label: block.speaker_label ?? null, classification: visual?.kind ?? "unclassified", runtime_path: visual?.runtime_path ?? null, failures });
    }
  }
}

const screen = fs.readFileSync(path.join(root, "apps/part1/src/screens/EventScreen.tsx"), "utf8");
const sourceFailures = [];
if (screen.includes("event.npc_ids?.[0]") || screen.includes("NPC_PORTRAIT") || screen.includes("NPC_BUST")) sourceFailures.push("event_participant_used_as_active_portrait");
for (const token of ["const speakerId = block.kind === \"dialogue\" ? block.speaker_id", "speakerVisual(speakerId)", "data-speaker-id={block.speaker_id", "data-speaker-visual={visual.kind}", "alt={`${speakerLabel} 초상`}", "scene-speaker-silhouette", "stats[`trust.${speakerId}`]"]) if (!screen.includes(token)) sourceFailures.push(`consumer_token_missing:${token}`);
if (authority.schema !== "donggrol.p1_speaker_visual_authority.v1" || authority.fallback.kind !== "neutral-silhouette" || !authority.fallback.label_ko) sourceFailures.push("fallback_contract_invalid");

const failures = [...rows.flatMap((row) => row.failures.map((reason) => `${row.chapter_id}:${row.event_id}:${row.block_id}:${reason}`)), ...sourceFailures];
const expectedRejected = fixture !== null;
const pass = expectedRejected ? failures.length > 0 : failures.length === 0 && rows.length === 99; // 2026-09-17: 96 → 99 (lane 6 split blocks + lane 10), measured
const result = {
  schema: "donggrol.p1_speaker_visual_authority_audit.v1",
  pass,
  fixture,
  expected_rejected: expectedRejected,
  speaker_blocks: rows.length,
  resolved_real_art: rows.filter((row) => row.classification === "bust" && row.failures.length === 0).length,
  explicit_fallbacks: rows.filter((row) => row.classification !== "bust").length,
  wrong_person: rows.filter((row) => row.failures.includes("wrong_person")).length,
  unique_speakers: new Set(rows.map((row) => row.speaker_id)).size,
  failures
};
console.log(JSON.stringify(result, null, 2));
if (!pass) process.exit(1);
