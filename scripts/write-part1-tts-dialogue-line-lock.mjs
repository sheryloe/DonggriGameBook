import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = process.cwd();
const OUTPUT = "docs/ops/PART1_TTS_DIALOGUE_LINE_LOCK.json";
const CHAPTER_PATHS = [1, 2, 3, 4, 5].map(
  (chapter) => `private/content/data/chapters/ch0${chapter}.json`,
);
const REFERENCE_PATH = "private/reference/audio/voices/yoon_haein.wav";
// 2026-09-16 (lane 6, WI-105 P1 slice): one 41-char line split into two → 167.
const EXPECTED_LINE_COUNT = 167;
const EXPECTED_SPEAKER_COUNT = 10;

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const readBuffer = (filePath) => readFileSync(resolve(ROOT, filePath));
const readJson = (filePath) => JSON.parse(readBuffer(filePath).toString("utf8").replace(/^\uFEFF/u, ""));
const stable = (value) => Array.isArray(value)
  ? value.map(stable)
  : value && typeof value === "object"
    ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, stable(value[key])]))
    : value;
const digest = (value) => sha256(JSON.stringify(stable(value)));

function buildLock() {
  const sources = [];
  const entries = [];

  for (const filePath of CHAPTER_PATHS) {
    const raw = readBuffer(filePath);
    const chapter = JSON.parse(raw.toString("utf8").replace(/^\uFEFF/u, ""));
    sources.push({
      chapter_id: chapter.chapter_id,
      path: filePath,
      bytes: raw.length,
      sha256: sha256(raw),
    });

    for (const event of chapter.events ?? []) {
      for (const block of event.text?.scene_blocks ?? []) {
        if (block.kind !== "dialogue") continue;
        for (const [lineIndex, value] of (block.lines ?? []).entries()) {
          const transcript = String(value ?? "");
          const lineNumber = lineIndex + 1;
          entries.push({
            ordinal: entries.length + 1,
            chapter_id: chapter.chapter_id,
            event_id: event.event_id,
            block_id: block.block_id,
            line_number: lineNumber,
            pointer: `${chapter.chapter_id}/${event.event_id}/${block.block_id}/L${lineNumber}`,
            speaker_id: String(block.speaker_id ?? ""),
            speaker_label: String(block.speaker_label ?? ""),
            transcript,
            transcript_sha256: sha256(transcript),
            conditions: [...(block.conditions ?? [])],
          });
        }
      }
    }
  }

  const speakers = new Set(entries.map((entry) => entry.speaker_id));
  const pointers = entries.map((entry) => entry.pointer);
  const duplicatePointerCount = pointers.length - new Set(pointers).size;
  if (entries.length !== EXPECTED_LINE_COUNT) throw new Error(`line_count_drift:${entries.length}`);
  if (speakers.size !== EXPECTED_SPEAKER_COUNT) throw new Error(`speaker_count_drift:${speakers.size}`);
  if (duplicatePointerCount !== 0) throw new Error(`duplicate_pointer_count:${duplicatePointerCount}`);
  // 2026-09-06 (APR-DGB-QWEN-003): the reference recording was restored from the E snapshot for local canaries, so the
  // lock records its presence and hash truthfully; runtime audio generation authority stays false regardless.
  const referenceExists = existsSync(resolve(ROOT, REFERENCE_PATH));
  const referenceSha256 = referenceExists ? sha256(readFileSync(resolve(ROOT, REFERENCE_PATH))) : null;

  const byPointer = new Map(entries.map((entry) => [entry.pointer, entry]));
  const canaryPointers = [
    "CH01/EV_CH01_BRIEFING/EV_CH01_BRIEFING_lit_dialogue/L2",
    "CH03/EV_CH03_EXTRACTION/EV_CH03_EXTRACTION_han_yeji_testimony/L2",
    "CH05/EV_CH05_EXTRACTION/EV_CH05_EXTRACTION_oh_taesik_stay/L2",
  ];
  const canary = canaryPointers.map((pointer) => {
    const entry = byPointer.get(pointer);
    if (!entry) throw new Error(`missing_canary_pointer:${pointer}`);
    return {
      pointer,
      speaker_id: entry.speaker_id,
      speaker_label: entry.speaker_label,
      transcript_sha256: entry.transcript_sha256,
      proposed: true,
      generation_status: "blocked",
    };
  });

  return {
    schema: "donggrol.part1.tts_dialogue_line_lock.v1",
    version: "v1",
    authority: "P1 CH01-CH05 dialogue scene-block line identity only; no audio generation or promotion authority",
    audio_generation_authorized: false,
    event_level_lock: {
      included: false,
      status: "separate",
      authority: "event-level aggregated TTS remains governed by its own lock",
    },
    reference_authority: {
      path: REFERENCE_PATH,
      exists: referenceExists,
      sha256: referenceSha256,
      status: referenceExists ? "present" : "missing",
      generation_status: "blocked",
    },
    chapter_sources: sources,
    chapter_source_projection_sha256: digest(sources),
    line_count: entries.length,
    speaker_count: speakers.size,
    tuple_projection_sha256: digest(entries),
    duplicate_pointer_count: duplicatePointerCount,
    canary,
    entries,
  };
}

const report = buildLock();
writeFileSync(resolve(ROOT, OUTPUT), `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(JSON.stringify({
  output: OUTPUT,
  line_count: report.line_count,
  speaker_count: report.speaker_count,
  tuple_projection_sha256: report.tuple_projection_sha256,
  duplicate_pointer_count: report.duplicate_pointer_count,
  audio_generation_authorized: report.audio_generation_authorized,
}, null, 2));

