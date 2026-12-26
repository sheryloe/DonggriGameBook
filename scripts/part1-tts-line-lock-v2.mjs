#!/usr/bin/env node
// P1 voice v2 script lock (2026-10-03): every spoken scene-block line of CH01–CH05 (dialogue, narration, system) with the
// acting direction it will be recorded with. Replaces the dialogue-only PART1_TTS_DIALOGUE_LINE_LOCK (167) as the authority
// the voice v2 recording and promotion read from. It grants no audio-generation authority by itself.
//
//   node scripts/part1-tts-line-lock-v2.mjs --write --directions=<directions-p1-754.json>   (re)write the lock
//   node scripts/part1-tts-line-lock-v2.mjs                                                    audit (default)
//   node scripts/part1-tts-line-lock-v2.mjs --self-test-text-drift                             negative fixture
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { isUnrecordedBlock, readUnrecordedBlocks, staleUnrecordedBlocks } from "./part1-unrecorded-scene-blocks.mjs";

const ROOT = process.cwd();
const LOCK = "docs/ops/PART1_TTS_LINE_LOCK_V2.json";
const CHAPTERS = [1, 2, 3, 4, 5].map((n) => `private/content/data/chapters/ch0${n}.json`);
const TONES = new Set(["calm", "urgent", "firm", "weary", "held_anger", "casual", "threat", "hesitant", "worried", "grave", "hushed", "dry", "bitter", "tender", "tense", "resolved", "cold_polite", "sorrow", "command", "wry", "pleading", "defensive", "relief", "earnest"]);
const sha256 = (v) => createHash("sha256").update(v).digest("hex");
const stable = (v) => (Array.isArray(v) ? v.map(stable) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable(v[k])])) : v);
const digest = (v) => sha256(JSON.stringify(stable(v)));
const args = process.argv.slice(2);
const arg = (p) => args.find((a) => a.startsWith(p))?.slice(p.length) ?? null;

/** Current spoken lines in scene order, keyed CHxx.blockId.L<lineIndex>. */
function currentLines(mutate, mutateChapters) {
  const sources = [];
  const lines = [];
  const unrecorded = readUnrecordedBlocks(ROOT);
  const chapters = [];
  for (const file of CHAPTERS) {
    const raw = readFileSync(resolve(ROOT, file));
    const chapter = JSON.parse(raw.toString("utf8"));
    chapters.push(chapter);
    sources.push({ chapter_id: chapter.chapter_id, path: file, bytes: raw.length, sha256: sha256(raw) });
  }
  if (mutateChapters) mutateChapters(chapters);
  for (const chapter of chapters) {
    for (const event of chapter.events ?? []) {
      for (const block of event.text?.scene_blocks ?? []) {
        // Only the blocks named one by one in PART1_UNRECORDED_SCENE_BLOCKS.json are left out.
        if (isUnrecordedBlock(unrecorded, event.event_id, block)) continue;
        (block.lines ?? []).forEach((text, lineIndex) => {
          lines.push({
            id: `${chapter.chapter_id}.${block.block_id}.L${lineIndex}`,
            chapter_id: chapter.chapter_id,
            event_id: event.event_id,
            block_id: block.block_id,
            line_index: lineIndex,
            kind: block.kind,
            speaker: block.kind === "dialogue" ? block.speaker_id ?? null : block.kind === "system" ? "system" : "narrator",
            conditional: (block.conditions?.length ?? 0) > 0,
            transcript: String(text),
          });
        });
      }
    }
  }
  if (mutate) mutate(lines);
  return { sources, lines, unrecorded, stale: staleUnrecordedBlocks(unrecorded, chapters) };
}

function write() {
  const directionsPath = arg("--directions=");
  if (!directionsPath) throw new Error("--directions=<path> required");
  const directions = new Map(JSON.parse(readFileSync(directionsPath, "utf8")).map((r) => [`${r.chapter}.${r.block_id}.L${r.line_index}`, r]));
  const { sources, lines } = currentLines();
  const problems = [];
  const entries = lines.map((line, index) => {
    const d = directions.get(line.id);
    if (!d) problems.push(`direction_missing:${line.id}`);
    else if (d.text !== line.transcript) problems.push(`direction_text_drift:${line.id}`);
    else if (!TONES.has(d.tone)) problems.push(`tone:${line.id}:${d.tone}`);
    return { line_number: index + 1, ...line, transcript_sha256: sha256(line.transcript), direction: d?.direction ?? null, tone: d?.tone ?? null, pace: d?.pace ?? null };
  });
  if (problems.length) throw new Error(`lock_refused:${problems.slice(0, 5).join(",")} (+${Math.max(0, problems.length - 5)})`);
  const counts = entries.reduce((acc, e) => ({ ...acc, [e.kind]: (acc[e.kind] ?? 0) + 1 }), {});
  const lock = {
    schema: "donggrol.p1_tts_line_lock.v2",
    created_for: "P1 voice v2 (2026-10-03): whole-line local generation — narration/system: Qwen3 VoiceDesign voice A + flow direction; dialogue: CosyVoice3 instruct2 + tone",
    audio_generation_authority: false,
    sources,
    line_count: entries.length,
    kind_counts: counts,
    speaker_count: new Set(entries.map((e) => e.speaker)).size,
    tuple_projection_sha256: digest(entries.map(({ id, kind, speaker, transcript_sha256 }) => ({ id, kind, speaker, transcript_sha256 }))),
    direction_projection_sha256: digest(entries.map(({ id, direction, tone, pace }) => ({ id, direction, tone, pace }))),
    entries,
  };
  writeFileSync(resolve(ROOT, LOCK), `${JSON.stringify(lock, null, 2)}\n`);
  console.log(JSON.stringify({ written: LOCK, line_count: lock.line_count, kind_counts: counts, speaker_count: lock.speaker_count }));
}

function audit(mutate, mutateChapters) {
  const lock = JSON.parse(readFileSync(resolve(ROOT, LOCK), "utf8"));
  const { lines, unrecorded, stale } = currentLines(mutate, mutateChapters);
  const failures = stale.map((id) => `unrecorded_block_missing_or_changed:${id}`);
  for (const entry of lock.entries) if (unrecorded.has(entry.block_id)) failures.push(`recorded_block_listed_as_unrecorded:${entry.id}`);
  if (lock.schema !== "donggrol.p1_tts_line_lock.v2") failures.push("schema");
  if (lock.line_count !== lines.length || lock.entries.length !== lines.length) failures.push(`line_count:${lock.line_count}->${lines.length}`);
  const byId = new Map(lock.entries.map((e) => [e.id, e]));
  for (const line of lines) {
    const e = byId.get(line.id);
    if (!e) failures.push(`unlocked_line:${line.id}`);
    else if (e.transcript !== line.transcript || e.transcript_sha256 !== sha256(line.transcript)) failures.push(`text_drift:${line.id}`);
    else if (e.kind !== line.kind || e.speaker !== line.speaker) failures.push(`speaker_drift:${line.id}`);
    else if (!e.direction || !TONES.has(e.tone)) failures.push(`direction_missing:${line.id}`);
  }
  const tuple = digest(lock.entries.map(({ id, kind, speaker, transcript_sha256 }) => ({ id, kind, speaker, transcript_sha256 })));
  if (tuple !== lock.tuple_projection_sha256) failures.push("tuple_projection");
  return { pass: failures.length === 0, line_count: lines.length, unrecorded_block_count: unrecorded.size, kind_counts: lock.kind_counts, failures: failures.slice(0, 20), failure_count: failures.length };
}

if (args.includes("--write")) write();
else if (args.includes("--self-test-text-drift")) {
  const result = audit((lines) => { lines[0].transcript += "x"; });
  if (result.pass || !result.failures.some((f) => f.startsWith("text_drift:"))) throw new Error("negative_not_rejected:text_drift");
  console.log("[P1 TTS line lock v2] PASS negative=text-drift");
} else if (args.includes("--self-test-unrecorded")) {
  // A line without a recording must be on the list by its own id, event and text; a familiar id prefix or an extra line in a listed block is not enough.
  const returning = (chapters) => chapters.flatMap((chapter) => chapter.events.map((event) => event.text?.scene_blocks ?? [])).find((blocks) => blocks.some((block) => block.block_id.includes("_r286_")));
  const listed = (blocks) => blocks.find((block) => block.block_id.includes("_r286_"));
  const cases = {
    "unlisted-block": [(chapters) => { const blocks = returning(chapters); blocks.push({ ...structuredClone(listed(blocks)), block_id: `${listed(blocks).block_id}_extra` }); }, "unlocked_line:"],
    "changed-text": [(chapters) => { listed(returning(chapters)).lines[0] += " 변조"; }, "unlocked_line:"],
    "extra-line": [(chapters) => { listed(returning(chapters)).lines.push("목록에 없는 줄."); }, "unlocked_line:"],
    "missing-block": [(chapters) => { const blocks = returning(chapters); blocks.splice(blocks.indexOf(listed(blocks)), 1); }, "unrecorded_block_missing_or_changed:"],
  };
  for (const [name, [mutateChapters, code]] of Object.entries(cases)) {
    const result = audit(undefined, mutateChapters);
    if (result.pass || !result.failures.some((f) => f.startsWith(code))) throw new Error(`negative_not_rejected:${name}`);
    console.log(`[P1 TTS line lock v2] PASS negative=${name} (${result.failures[0]})`);
  }
} else {
  const result = audit();
  console.log(JSON.stringify(result, null, 2));
  if (!result.pass) process.exitCode = 1;
}
