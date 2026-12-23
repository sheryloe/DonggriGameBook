import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");
const file = "scripts/generate-part2-4-audio-production-pack.mjs";

function replaceOnce(before, after) {
  const filePath = path.join(root, file);
  const source = fs.readFileSync(filePath, "utf8");
  const first = source.indexOf(before);
  const second = first < 0 ? -1 : source.indexOf(before, first + before.length);
  if (first < 0 || second >= 0) throw new Error(`${file}: patch marker mismatch first=${first} second=${second}`);
  const output = `${source.slice(0, first)}${after}${source.slice(first + before.length)}`;
  if (apply) fs.writeFileSync(filePath, output, "utf8");
  return { before: Buffer.byteLength(source), after: Buffer.byteLength(output) };
}

const results = [];
results.push(replaceOnce(
`const voicePath = path.join(runtimeRoot, "voice-profiles.json");
const sfxPath = path.join(opsRoot, "PART2_4_PROCEDURAL_SFX_CANDIDATES.json");`,
`const voicePath = path.join(runtimeRoot, "voice-profiles.json");
const stageVoicePath = path.join(runtimeRoot, "part2-stage-voice-cues.json");
const sfxPath = path.join(opsRoot, "PART2_4_PROCEDURAL_SFX_CANDIDATES.json");`));

results.push(replaceOnce(
`const voice = readJson(voicePath);
const proceduralSfx = readJson(sfxPath);`,
`const voice = readJson(voicePath);
const stageVoice = readJson(stageVoicePath);
const proceduralSfx = readJson(sfxPath);`));

results.push(replaceOnce(
`const counts = {
  bgm: bgm.length,`,
`const sceneVoice = stageVoice.cues
  .filter((cue) => cue.asset_source === "supplemental_scene_line")
  .map((cue) => {
    if (cue.part_id !== "P2" || !eventExists(cue.chapter_id, cue.event_id)) {
      throw new Error("Scene Voice authored event drift: " + cue.cue_id);
    }
    const technicalFile = inspectFile(cue.runtime_path);
    return {
      cue_id: cue.cue_id,
      anchor_id: cue.cue_id,
      asset_id: cue.cue_id,
      sequence: cue.sequence,
      part_id: cue.part_id,
      chapter_id: cue.chapter_id,
      beat: cue.beat,
      event_id: cue.event_id,
      source_block_id: cue.source_block_id,
      source_text_sha256: cue.source_text_sha256,
      speaker_id: cue.speaker_id,
      speaker_label: cue.speaker_label,
      source_kind: "supplemental_scene_line",
      asset_source: "supplemental_scene_line",
      ending_id: null,
      selection: { kind: "exact_event" },
      runtime_path: cue.runtime_path,
      loop: false,
      technical_file: technicalFile,
      generated: cue.generated === true
        && technicalFile.state === "present_unreviewed"
        && cue.technical_file?.sha256 === technicalFile.sha256,
      production_state: cue.production_state,
      human_listening_approved: cue.human_listening_approved === true,
      casting_approved: cue.casting_approved === true,
      release_approved: cue.release_approved === true
    };
  });

const counts = {
  bgm: bgm.length,`));

results.push(replaceOnce(
`  voice: runtimeVoice.length,
  by_part: {`,
`  voice: runtimeVoice.length,
  scene_voice: sceneVoice.length,
  by_part: {`));

results.push(replaceOnce(
`    voice: assertCounts(runtimeVoice, { P2: 12, P3: 11, P4: 17 }, "Voice")
  }`,
`    voice: assertCounts(runtimeVoice, { P2: 12, P3: 11, P4: 17 }, "Voice"),
    scene_voice: assertCounts(sceneVoice, { P2: 12, P3: 0, P4: 0 }, "Scene Voice")
  }`));

results.push(replaceOnce(
"if (new Set([...bgm, ...sfx, ...runtimeVoice].map((row) => `${row.asset_id}:${row.runtime_path}`)).size !== 82) {\n  throw new Error(\"Audio asset/path uniqueness drift\");\n}",
`if (new Set([...bgm, ...sfx, ...runtimeVoice, ...sceneVoice].map((row) => row.asset_id + ":" + row.runtime_path)).size !== 94) {
  throw new Error("Audio asset/path uniqueness drift");
}`));

results.push(replaceOnce(
`  schema: "donggrol.runtime.part2_4_audio_manifest.v2",`,
`  schema: "donggrol.runtime.part2_4_audio_manifest.v3",`));

results.push(replaceOnce(
`    voice_profiles: descriptor(voicePath),
    procedural_sfx: descriptor(sfxPath),`,
`    voice_profiles: descriptor(voicePath),
    part2_stage_voice_cues: descriptor(stageVoicePath),
    procedural_sfx: descriptor(sfxPath),`));

results.push(replaceOnce(
`    v1_read_compatible: true,
    v1_write_allowed: false,
    final_part_seal_requires_v2: true`,
`    v1_read_compatible: true,
    v2_read_compatible: true,
    v1_write_allowed: false,
    v2_write_allowed: false,
    final_part_seal_requires_v3: true`));

results.push(replaceOnce(
`  generation_complete: [...bgm, ...sfx, ...runtimeVoice].every((row) => row.generated === true),
  human_listening_approved: [...bgm, ...sfx, ...runtimeVoice].every((row) => row.human_listening_approved === true),
  voice_casting_approved: runtimeVoice.every((row) => row.casting_approved === true),`,
`  generation_complete: [...bgm, ...sfx, ...runtimeVoice, ...sceneVoice].every((row) => row.generated === true),
  human_listening_approved: [...bgm, ...sfx, ...runtimeVoice, ...sceneVoice].every((row) => row.human_listening_approved === true),
  voice_casting_approved: [...runtimeVoice, ...sceneVoice].every((row) => row.casting_approved === true),`));

results.push(replaceOnce(
`  sfx,
  voice: runtimeVoice
};`,
`  sfx,
  voice: runtimeVoice,
  scene_voice: sceneVoice
};`));

results.push(replaceOnce(
`    schema: "donggrol.part2_4.audio_production_pack.v3",
    generated_at: generatedAt,
    status: "runtime_v2_bound_human_audio_review_pending",`,
`    schema: "donggrol.part2_4.audio_production_pack.v4",
    generated_at: generatedAt,
    status: "runtime_v3_bound_human_audio_review_pending",`));

results.push(replaceOnce(
`    sfx_cues: sfx,
    tts_lines: runtimeVoice`,
`    sfx_cues: sfx,
    tts_lines: runtimeVoice,
    scene_voice_lines: sceneVoice`));

results.push(replaceOnce(
`    "# P2-P4 Audio Production Pack v3",`,
`    "# P2-P4 Audio Production Pack v4",`));

results.push(replaceOnce(
"    `- Voicebox anchors: ${counts.voice}`,\n    `- generated complete: ${runtimeManifest.generation_complete}` ,".replace("}` ,", "}`,"),
"    `- Voicebox anchors: ${counts.voice}`,\n    `- P2 supplemental scene Voice: ${counts.scene_voice}`,\n    `- generated complete: ${runtimeManifest.generation_complete}` ,".replace("}` ,", "},")));

results.push(replaceOnce(
`    "- runtime schema: ` + "`" + `donggrol.runtime.part2_4_audio_manifest.v2` + "`" + `",`,
`    "- runtime schema: ` + "`" + `donggrol.runtime.part2_4_audio_manifest.v3` + "`" + `",`));

results.push(replaceOnce(
`    voice: runtimeVoice.filter((row) => row.generated).length
  },`,
`    voice: runtimeVoice.filter((row) => row.generated).length,
    scene_voice: sceneVoice.filter((row) => row.generated).length
  },`));

console.log(JSON.stringify({
  schema: "donggrol.apr028.audio_generator_v3_patch.v1",
  apply,
  patch_count: results.length,
  before_bytes: results[0].before,
  after_bytes: results.at(-1).after
}, null, 2));
