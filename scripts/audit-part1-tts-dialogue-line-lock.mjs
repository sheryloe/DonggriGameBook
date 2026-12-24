import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { isUnrecordedBlock, readUnrecordedBlocks } from "./part1-unrecorded-scene-blocks.mjs";

const ROOT = process.cwd();
const LOCK_PATH = "docs/ops/PART1_TTS_DIALOGUE_LINE_LOCK.json";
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
const clone = (value) => structuredClone(value);

function expectedLock() {
  const chapterSources = [];
  const entries = [];
  const unrecorded = readUnrecordedBlocks(ROOT);
  for (const filePath of CHAPTER_PATHS) {
    const raw = readBuffer(filePath);
    const chapter = JSON.parse(raw.toString("utf8").replace(/^\uFEFF/u, ""));
    chapterSources.push({ chapter_id: chapter.chapter_id, path: filePath, bytes: raw.length, sha256: sha256(raw) });
    for (const event of chapter.events ?? []) for (const block of event.text?.scene_blocks ?? []) {
      if (block.kind !== "dialogue" || isUnrecordedBlock(unrecorded, event.event_id, block)) continue;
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
  const byPointer = new Map(entries.map((entry) => [entry.pointer, entry]));
  const canary = [
    "CH01/EV_CH01_BRIEFING/EV_CH01_BRIEFING_lit_dialogue/L2",
    "CH03/EV_CH03_EXTRACTION/EV_CH03_EXTRACTION_han_yeji_testimony/L2",
    "CH05/EV_CH05_EXTRACTION/EV_CH05_EXTRACTION_oh_taesik_stay/L2",
  ].map((pointer) => {
    const entry = byPointer.get(pointer);
    if (!entry) throw new Error(`missing_canary_pointer:${pointer}`);
    return { pointer, speaker_id: entry.speaker_id, speaker_label: entry.speaker_label, transcript_sha256: entry.transcript_sha256, proposed: true, generation_status: "blocked" };
  });
  return {
    schema: "donggrol.part1.tts_dialogue_line_lock.v1",
    version: "v1",
    authority: "P1 CH01-CH05 dialogue scene-block line identity only; no audio generation or promotion authority",
    audio_generation_authorized: false,
    event_level_lock: { included: false, status: "separate", authority: "event-level aggregated TTS remains governed by its own lock" },
    reference_authority: (() => {
      const present = existsSync(resolve(ROOT, REFERENCE_PATH));
      return { path: REFERENCE_PATH, exists: present, sha256: present ? sha256(readBuffer(REFERENCE_PATH)) : null, status: present ? "present" : "missing", generation_status: "blocked" };
    })(),
    chapter_sources: chapterSources,
    chapter_source_projection_sha256: digest(chapterSources),
    line_count: entries.length,
    speaker_count: new Set(entries.map((entry) => entry.speaker_id)).size,
    tuple_projection_sha256: digest(entries),
    duplicate_pointer_count: entries.length - new Set(entries.map((entry) => entry.pointer)).size,
    canary,
    entries,
  };
}

function audit(report, expected) {
  const errors = [];
  const add = (condition, code) => { if (!condition) errors.push(code); };
  add(report.schema === expected.schema && report.version === expected.version, "schema_or_version_mismatch");
  add(report.audio_generation_authorized === false, "audio_generation_authority_must_be_false");
  add(report.event_level_lock?.included === false && report.event_level_lock?.status === "separate", "event_level_lock_not_separate");
  // 2026-09-06 (APR-DGB-QWEN-003): the reference may be present (restored for local canaries); the lock must report its
  // real presence/hash and runtime generation must stay blocked.
  const referencePresent = existsSync(resolve(ROOT, REFERENCE_PATH));
  add(report.reference_authority?.path === REFERENCE_PATH && report.reference_authority?.exists === referencePresent && report.reference_authority?.status === (referencePresent ? "present" : "missing") && report.reference_authority?.generation_status === "blocked", "reference_authority_status_drift");
  add(!referencePresent || report.reference_authority?.sha256 === sha256(readFileSync(resolve(ROOT, REFERENCE_PATH))), "reference_authority_hash_drift");
  add(Array.isArray(report.chapter_sources) && JSON.stringify(report.chapter_sources) === JSON.stringify(expected.chapter_sources), "chapter_source_mismatch");
  add(report.chapter_source_projection_sha256 === digest(report.chapter_sources ?? []), "chapter_source_projection_hash_mismatch");
  add(Array.isArray(report.entries), "entries_not_array");

  const entries = Array.isArray(report.entries) ? report.entries : [];
  for (const [index, entry] of entries.entries()) {
    add(entry.ordinal === index + 1, `ordinal_mismatch:${index + 1}`);
    for (const field of ["chapter_id", "event_id", "block_id", "pointer", "speaker_id", "speaker_label", "transcript", "transcript_sha256"]) {
      add(typeof entry[field] === "string" && entry[field].trim().length > 0, `blank_or_invalid:${index + 1}:${field}`);
    }
    add(Number.isInteger(entry.line_number) && entry.line_number >= 1, `invalid_line_number:${index + 1}`);
    add(entry.pointer === `${entry.chapter_id}/${entry.event_id}/${entry.block_id}/L${entry.line_number}`, `pointer_shape_mismatch:${index + 1}`);
    add(entry.transcript_sha256 === sha256(entry.transcript ?? ""), `transcript_hash_mismatch:${index + 1}`);
    add(Array.isArray(entry.conditions), `conditions_not_array:${index + 1}`);
    add(JSON.stringify(entry) === JSON.stringify(expected.entries[index]), `entry_exact_mismatch:${index + 1}`);
  }

  const duplicatePointerCount = entries.length - new Set(entries.map((entry) => entry.pointer)).size;
  add(duplicatePointerCount === 0 && report.duplicate_pointer_count === 0, "duplicate_pointer_detected");
  add(report.line_count === EXPECTED_LINE_COUNT && entries.length === EXPECTED_LINE_COUNT, "line_count_mismatch");
  add(report.speaker_count === EXPECTED_SPEAKER_COUNT && new Set(entries.map((entry) => entry.speaker_id)).size === EXPECTED_SPEAKER_COUNT, "speaker_count_mismatch");
  add(report.tuple_projection_sha256 === digest(entries), "tuple_projection_hash_mismatch");
  add(JSON.stringify(report.canary) === JSON.stringify(expected.canary), "canary_mismatch");
  add(JSON.stringify(report) === JSON.stringify(expected), "full_lock_mismatch");
  return errors;
}

function requireNegative(name, mutate, expectedCode) {
  const candidate = clone(lock);
  mutate(candidate);
  const errors = audit(candidate, expected);
  if (!errors.some((error) => error === expectedCode || error.startsWith(`${expectedCode}:`))) {
    throw new Error(`negative_self_test_failed:${name}:${JSON.stringify(errors)}`);
  }
  return { name, expected_code: expectedCode, passed: true };
}

const lock = readJson(LOCK_PATH);
const expected = expectedLock();
const errors = audit(lock, expected);
if (errors.length) {
  console.error(JSON.stringify({ ok: false, errors }, null, 2));
  process.exitCode = 1;
} else {
  const negativeSelfTests = [
    requireNegative("transcript_drift", (candidate) => { candidate.entries[0].transcript += " 변조"; }, "transcript_hash_mismatch"),
    requireNegative("duplicate_pointer", (candidate) => { candidate.entries[1].pointer = candidate.entries[0].pointer; }, "duplicate_pointer_detected"),
    requireNegative("generation_authority_true", (candidate) => { candidate.audio_generation_authorized = true; }, "audio_generation_authority_must_be_false"),
  ];
  console.log(JSON.stringify({
    ok: true,
    line_count: lock.line_count,
    speaker_count: lock.speaker_count,
    tuple_projection_sha256: lock.tuple_projection_sha256,
    duplicate_pointer_count: lock.duplicate_pointer_count,
    negative_self_tests: negativeSelfTests,
  }, null, 2));
}

