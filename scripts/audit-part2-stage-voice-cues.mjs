import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import {
  assertRuntimeAudioManifest,
  resolveRuntimeAudioCues
} from "../packages/app-runtime/src/audio/runtimeAudioManifest.ts";

const root = process.cwd();
const write = !process.argv.includes("--no-write");
const mutation = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const contractPath = path.join(root, "public", "runtime-content", "part2-stage-voice-cues.json");
const audioPath = path.join(root, "public", "runtime-content", "part2-4-audio-manifest.json");
const voicePath = path.join(root, "public", "runtime-content", "voice-profiles.json");
const contentPath = path.join(root, "public", "runtime-content", "game-content-pack.json");
const reportPath = path.join(root, "docs", "ops", "PART2_STAGE_VOICE_CUES_AUDIT.json");

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
const clone = (value) => structuredClone(value);
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

function fileFact(runtimePath) {
  const absolute = path.join(root, "public", runtimePath.replace(/^\//u, "").replaceAll("/", path.sep));
  if (!fs.existsSync(absolute)) return { state: "missing", bytes: 0, sha256: null };
  const bytes = fs.readFileSync(absolute);
  return { state: "present_unreviewed", bytes: bytes.length, sha256: sha256(bytes) };
}

function sourceBlock(content, row) {
  const event = content.chapters?.[row.chapter_id]?.events_by_id?.[row.event_id];
  return (event?.text?.scene_blocks ?? []).find((block) => block.block_id === row.source_block_id) ?? null;
}

function validate(contract, audio, voice, content) {
  const anchors = new Map(voice.anchors.map((row) => [row.anchor_id, row]));
  const p2Anchors = voice.anchors.filter((row) => row.part_id === "P2");
  const sceneRows = audio.scene_voice ?? [];
  const checks = [];
  const add = (id, pass, detail) => checks.push({ id, pass: Boolean(pass), detail });

  let schemaPass = true;
  let schemaError = null;
  try {
    assertRuntimeAudioManifest(audio);
  } catch (error) {
    schemaPass = false;
    schemaError = String(error?.message ?? error);
  }
  add("P2VOICE-001", contract.schema === "donggrol.part2.stage_voice_cues.v1"
    && audio.schema === "donggrol.runtime.part2_4_audio_manifest.v3"
    && schemaPass, schemaError ?? "stage v1 and runtime audio v3 accepted");
  add("P2VOICE-002", voice.anchor_count === 54 && voice.anchors.length === 54 && p2Anchors.length === 12,
    `anchors=${voice.anchors.length}/54 p2=${p2Anchors.length}/12`);
  add("P2VOICE-003", contract.cues.length === 15
    && contract.cues.filter((row) => row.asset_source === "anchor_reuse").length === 3
    && contract.cues.filter((row) => row.asset_source === "supplemental_scene_line").length === 12,
  `stage=${contract.cues.length}/15 reuse=${contract.cues.filter((row) => row.asset_source === "anchor_reuse").length}/3 supplemental=${contract.cues.filter((row) => row.asset_source === "supplemental_scene_line").length}/12`);
  add("P2VOICE-004", new Set(contract.cues.map((row) => `${row.chapter_id}:${row.event_id}`)).size === 15
    && new Set(contract.cues.map((row) => row.cue_id)).size === 15, "15 unique chapter/event and cue IDs");

  const sourcePass = contract.cues.every((row) => {
    const block = sourceBlock(content, row);
    const text = block?.lines?.join(" ");
    return block?.kind === "dialogue"
      && block.speaker_id === row.speaker_id
      && block.speaker_label === row.speaker_label
      && text === row.text
      && sha256(text) === row.source_text_sha256;
  });
  add("P2VOICE-005", sourcePass, "source block, canonical speaker, text, and SHA256 match");

  const anchorReusePass = contract.cues.filter((row) => row.asset_source === "anchor_reuse").every((row) => {
    const anchor = anchors.get(row.anchor_id);
    return anchor
      && anchor.part_id === "P2"
      && anchor.chapter_id === row.chapter_id
      && anchor.event_id === row.event_id
      && anchor.speaker_id === row.speaker_id
      && anchor.text === row.text
      && anchor.runtime_path === row.runtime_path;
  });
  add("P2VOICE-006", anchorReusePass, "three reused anchors preserve authored event/speaker/text/path identity");

  const supplemental = contract.cues.filter((row) => row.asset_source === "supplemental_scene_line");
  const runtimeScenePass = sceneRows.length === 12 && supplemental.every((row) => {
    const runtime = sceneRows.find((candidate) => candidate.cue_id === row.cue_id);
    return runtime
      && runtime.anchor_id === row.cue_id
      && runtime.asset_id === row.cue_id
      && runtime.chapter_id === row.chapter_id
      && runtime.event_id === row.event_id
      && runtime.source_block_id === row.source_block_id
      && runtime.source_text_sha256 === row.source_text_sha256
      && runtime.speaker_id === row.speaker_id
      && runtime.selection?.kind === "exact_event";
  });
  add("P2VOICE-007", runtimeScenePass, `runtime scene rows=${sceneRows.length}/12`);

  const resolverPass = schemaPass && contract.cues.every((row) => {
    const resolved = resolveRuntimeAudioCues(audio, "P2", row.chapter_id, row.event_id).voiceBinding;
    const expectedId = row.asset_source === "anchor_reuse" ? row.anchor_id : row.cue_id;
    return resolved?.anchor_id === expectedId && resolved?.speaker_id === row.speaker_id;
  });
  add("P2VOICE-008", resolverPass, "resolver covers 15/15 with state > scene > exact anchor > registry priority");

  const filePass = [...audio.voice, ...sceneRows].every((row) => JSON.stringify(row.technical_file) === JSON.stringify(fileFact(row.runtime_path))
    && (!row.generated || row.technical_file.state === "present_unreviewed"));
  add("P2VOICE-009", filePass, "generated flags require exact present file facts");
  add("P2VOICE-010", audio.release_go_allowed === false
    && contract.release_go_allowed === false
    && !contract.cues.some((row) => row.release_approved && (!row.human_listening_approved || !row.casting_approved)),
  "technical production cannot fabricate listening, casting, release, or GO");

  return { checks, pass: checks.every((check) => check.pass) };
}

const contract = readJson(contractPath);
const audio = readJson(audioPath);
const voice = readJson(voicePath);
const content = readJson(contentPath);

if (mutation === "--self-test-duplicate-event") contract.cues[1].event_id = contract.cues[0].event_id;
if (mutation === "--self-test-source-hash") contract.cues[1].source_text_sha256 = "f".repeat(64);
if (mutation === "--self-test-wrong-speaker") contract.cues[1].speaker_id = "npc_unknown";
if (mutation === "--self-test-missing-scene-runtime") audio.scene_voice.pop();
if (mutation === "--self-test-false-generated") {
  contract.cues[1].generated = true;
  audio.scene_voice[0].generated = true;
}
if (mutation === "--self-test-false-human") {
  contract.cues[1].release_approved = true;
  contract.cues[1].human_listening_approved = false;
}
if (mutation === "--self-test-resolver-collision") {
  const duplicate = clone(audio.scene_voice[0]);
  duplicate.cue_id = `${duplicate.cue_id}_duplicate`;
  duplicate.anchor_id = duplicate.cue_id;
  duplicate.asset_id = duplicate.cue_id;
  audio.scene_voice.push(duplicate);
}

const result = validate(contract, audio, voice, content);
if (mutation) {
  if (result.pass) throw new Error(`${mutation} escaped validation`);
  console.log(`[part2-stage-voice-audit] negative detected ${mutation.slice(12)}`);
  process.exit(0);
}

const report = {
  schema: "donggrol.part2.stage_voice_cues_audit.v2",
  generated_at: new Date().toISOString(),
  pass: result.pass,
  counts: { anchors: 54, p2_anchors: 12, stage_bindings: 15, anchor_reuse: 3, supplemental_scene_voice: 12 },
  generated: {
    anchors: voice.anchors.filter((row) => row.generated).length,
    p2_stage_bindings: contract.cues.filter((row) => row.generated).length,
    supplemental_scene_voice: (audio.scene_voice ?? []).filter((row) => row.generated).length
  },
  human_listening_approved: contract.human_listening_approved === true,
  casting_approved: contract.casting_approved === true,
  release_go_allowed: false,
  checks: result.checks
};

if (write) fs.writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
console.log(`[part2-stage-voice-audit] pass=${report.pass} checks=${report.checks.filter((row) => row.pass).length}/${report.checks.length} coverage=15/15 supplemental=12 human=${report.human_listening_approved}`);
if (!report.pass) process.exit(1);
