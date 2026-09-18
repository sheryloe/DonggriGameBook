import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const apply = process.argv.includes("--apply");

function replaceOnce(relativePath, before, after) {
  const filePath = path.join(root, relativePath);
  const source = fs.readFileSync(filePath, "utf8");
  const first = source.indexOf(before);
  const second = first < 0 ? -1 : source.indexOf(before, first + before.length);
  if (first < 0 || second >= 0) throw new Error(`${relativePath}: marker mismatch first=${first} second=${second}`);
  const output = `${source.slice(0, first)}${after}${source.slice(first + before.length)}`;
  if (apply) fs.writeFileSync(filePath, output, "utf8");
  return relativePath;
}

const touched = [];
const patch = (file, before, after) => touched.push(replaceOnce(file, before, after));

const runtime = "scripts/audit-part2-4-audio-runtime.mjs";
patch(runtime,
`  "--self-test-ch10-route-bgm-collision",
  "--self-test-ch10-route-exact-binding-drop"`,
`  "--self-test-ch10-route-bgm-collision",
  "--self-test-ch10-route-exact-binding-drop",
  "--self-test-scene-voice-count-drift"`);
patch(runtime,
`if (mutation === "--self-test-count-drift") manifest.bgm.pop();`,
`if (mutation === "--self-test-count-drift") manifest.bgm.pop();
if (mutation === "--self-test-scene-voice-count-drift") manifest.scene_voice.pop();`);
patch(runtime,
`const channels = ["bgm", "sfx", "voice"];`,
`const channels = ["bgm", "sfx", "voice", "scene_voice"];`);
patch(runtime,
`  voice: { total: 40, parts: { P2: 12, P3: 11, P4: 17 } }
};`,
`  voice: { total: 40, parts: { P2: 12, P3: 11, P4: 17 } },
  scene_voice: { total: 12, parts: { P2: 12, P3: 0, P4: 0 } }
};`);
patch(runtime,
"const pathsMatch = allRows.every(({ channel, row }) => row.runtime_path.startsWith(`/generated/audio/${channel === \"voice\" ? \"tts\" : channel}/`));",
`const pathsMatch = allRows.every(({ channel, row }) => row.runtime_path.startsWith("/generated/audio/" + (channel.endsWith("voice") ? "tts" : channel) + "/"));`);
patch(runtime,
`  && (manifest.voice ?? []).every((row) => row.selection.kind === "registry_interaction"
    ? row.event_id === null
    : authoredEvent(row.chapter_id, row.event_id));`,
`  && (manifest.voice ?? []).every((row) => row.selection.kind === "registry_interaction"
    ? row.event_id === null
    : authoredEvent(row.chapter_id, row.event_id))
  && (manifest.scene_voice ?? []).every((row) => row.selection.kind === "exact_event" && authoredEvent(row.chapter_id, row.event_id));`);
patch(runtime,
`const selectionPass = ch20Exact.bgmBinding?.asset_id === "bgm_p4_result_order"`,
`const sceneVoiceSelections = (manifest.scene_voice ?? []).map((row) => ({
  cue_id: row.cue_id,
  selected: schemaAccepted
    ? resolveRuntimeAudioCues(manifest, row.part_id, row.chapter_id, row.event_id).voiceBinding?.anchor_id ?? null
    : null
}));
const selectionPass = ch20Exact.bgmBinding?.asset_id === "bgm_p4_result_order"`);
patch(runtime,
`  && registryNormal === null
  && registryExplicit?.anchor_id === registryRow?.anchor_id;`,
`  && registryNormal === null
  && registryExplicit?.anchor_id === registryRow?.anchor_id
  && sceneVoiceSelections.length === 12
  && sceneVoiceSelections.every((row) => row.selected === row.cue_id);`);
patch(runtime,
`  { id: "AUDIO-RUNTIME-001", pass: schemaAccepted && manifest.schema === "donggrol.runtime.part2_4_audio_manifest.v2", detail: schemaError ?? "v2 schema accepted" },
  { id: "AUDIO-RUNTIME-002", pass: countsMatch, detail: "independent counts BGM 24, SFX 18, voice 40; P2 23/P3 20/P4 39 rows" },`,
`  { id: "AUDIO-RUNTIME-001", pass: schemaAccepted && manifest.schema === "donggrol.runtime.part2_4_audio_manifest.v3", detail: schemaError ?? "v3 schema accepted with v1/v2 read compatibility" },
  { id: "AUDIO-RUNTIME-002", pass: countsMatch, detail: "independent counts BGM 24, SFX 18, Voice anchors 40, P2 supplemental scene Voice 12" },`);
patch(runtime,
`  { id: "AUDIO-RUNTIME-005", pass: selectionPass, detail: "BGM exact>fallback including distinct CH10 official/broker/witness assets; ending state>exact>registry; registry never auto-plays" },`,
`  { id: "AUDIO-RUNTIME-005", pass: selectionPass, detail: "BGM exact>fallback; Voice ending state > supplemental scene > exact anchor > registry; 12 scene cues resolve uniquely" },`);
patch(runtime,
`  required_files: { bgm: 24, sfx: 18, voice: 40 },`,
`  required_files: { bgm: 24, sfx: 18, voice: 40, scene_voice: 12 },`);
patch(runtime,
`  schema: "donggrol.part2_4.audio_runtime_audit.v2",`,
`  schema: "donggrol.part2_4.audio_runtime_audit.v3",`);
patch(runtime,
`  "# P2-P4 Audio Runtime Audit v2",`,
`  "# P2-P4 Audio Runtime Audit v3",`);

const pack = "scripts/audit-part2-4-audio-production-pack.mjs";
patch(pack,
`  voice: { P2: 12, P3: 11, P4: 17 }
};`,
`  voice: { P2: 12, P3: 11, P4: 17 },
  scene_voice: { P2: 12, P3: 0, P4: 0 }
};`);
patch(pack,
`  voice: pack.tts_lines ?? []
};`,
`  voice: pack.tts_lines ?? [],
  scene_voice: pack.scene_voice_lines ?? []
};`);
patch(pack,
`  && channels.voice.every((item) => item.casting_approved === false)`,
`  && [...channels.voice, ...channels.scene_voice].every((item) => item.casting_approved === false)`);
patch(pack,
`const uniqueAssets = new Set([...channels.bgm, ...channels.sfx, ...channels.voice].map((item) => item.asset_id)).size === 82;`,
`const uniqueAssets = new Set(Object.values(channels).flat().map((item) => item.asset_id)).size === 94;`);
patch(pack,
`  { id: "AUD-001", pass: countPass, detail: "independent counts BGM 24 (7/5/12), SFX 18 (4/4/10), Voice 40 (12/11/17)" },`,
`  { id: "AUD-001", pass: countPass, detail: "independent counts BGM 24, SFX 18, Voice anchors 40, P2 supplemental scene Voice 12" },`);
patch(pack,
`  { id: "AUD-005", pass: uniqueAssets, detail: "all 82 audio rows have unique asset IDs" },`,
`  { id: "AUD-005", pass: uniqueAssets, detail: "all 94 runtime audio rows have unique asset IDs" },`);
patch(pack,
`  schema: "donggrol.part2_4.audio_production_pack_audit.v2",`,
`  schema: "donggrol.part2_4.audio_production_pack_audit.v3",`);

const chapter = "scripts/audit-part2-chapter-three-stage.mjs";
patch(chapter,
`const AUDIO_MANIFEST = path.join(ROOT, "public", "runtime-content", "part2-4-audio-manifest.json");`,
`const AUDIO_MANIFEST = path.join(ROOT, "public", "runtime-content", "part2-4-audio-manifest.json");
const STAGE_VOICE = path.join(ROOT, "public", "runtime-content", "part2-stage-voice-cues.json");`);
patch(chapter,
`    audioManifest: readJson(AUDIO_MANIFEST),
    mediaPack: readJson(MEDIA_PACK),`,
`    audioManifest: readJson(AUDIO_MANIFEST),
    stageVoice: readJson(STAGE_VOICE),
    mediaPack: readJson(MEDIA_PACK),`);
patch(chapter,
`  const p2Voice = (inputs.audioManifest.voice ?? []).filter((item) => item.part_id === "P2");
  const p2BgmChapters = new Set(p2Bgm.map((item) => item.chapter_id));`,
`  const p2Voice = (inputs.audioManifest.voice ?? []).filter((item) => item.part_id === "P2");
  const p2SceneVoice = (inputs.audioManifest.scene_voice ?? []).filter((item) => item.part_id === "P2");
  const p2BgmChapters = new Set(p2Bgm.map((item) => item.chapter_id));`);
patch(chapter,
"    p2Bgm.length === 7 && p2Voice.length === 12 && CHAPTER_IDS.every((chapterId) => p2BgmChapters.has(chapterId)),\n    `bgm=${p2Bgm.length}/7, voice=${p2Voice.length}/12, bgm_chapters=${[...p2BgmChapters].sort().join(\",\")}`",
`    p2Bgm.length === 7 && p2Voice.length === 12 && p2SceneVoice.length === 12 && CHAPTER_IDS.every((chapterId) => p2BgmChapters.has(chapterId)),
    "bgm=" + p2Bgm.length + "/7, anchors=" + p2Voice.length + "/12, scene_voice=" + p2SceneVoice.length + "/12, bgm_chapters=" + [...p2BgmChapters].sort().join(",")`);patch(chapter,
`  const coveredVoiceStagePairs = eventBoundVoiceStagePairs.filter(({ chapterId, stage }) =>
    p2Voice.some((anchor) => anchor.chapter_id === chapterId && anchor.event_id === stage.scene_id)
  );`,
`  const coveredVoiceStagePairs = eventBoundVoiceStagePairs.filter(({ chapterId, stage }) =>
    (inputs.stageVoice.cues ?? []).some((cue) => cue.chapter_id === chapterId && cue.event_id === stage.scene_id)
  );`);
patch(chapter,
`  const p2Generated = p2Bgm.every((item) => item.generated === true && item.technical_file?.state === "ready") &&
    p2Voice.every((item) => item.generated === true && item.technical_file?.state === "ready");`,
`  const p2Generated = [...p2Bgm, ...p2Voice, ...p2SceneVoice].every((item) =>
    item.generated === true && item.technical_file?.state === "present_unreviewed");`);
patch(chapter,
`  const p2Voice = (inputs.audioManifest.voice ?? []).filter((item) => item.part_id === "P2");
  const voiceStagePairs = CHAPTER_IDS.flatMap((chapterId) =>`,
`  const p2Voice = (inputs.audioManifest.voice ?? []).filter((item) => item.part_id === "P2");
  const p2SceneVoice = (inputs.audioManifest.scene_voice ?? []).filter((item) => item.part_id === "P2");
  const voiceStagePairs = CHAPTER_IDS.flatMap((chapterId) =>`);
patch(chapter,
`  const coveredVoicePairs = voiceStagePairs.filter(({ chapterId, stage }) =>
    p2Voice.some((anchor) => anchor.chapter_id === chapterId && anchor.event_id === stage.scene_id)
  );`,
`  const coveredVoicePairs = voiceStagePairs.filter(({ chapterId, stage }) =>
    (inputs.stageVoice.cues ?? []).some((cue) => cue.chapter_id === chapterId && cue.event_id === stage.scene_id)
  );`);
patch(chapter,
`      p2_voice_count: p2Voice.length,
      event_bound_voice_stage_coverage: coveredVoicePairs.length,`,
`      p2_voice_anchor_count: p2Voice.length,
      p2_scene_voice_count: p2SceneVoice.length,
      event_bound_voice_stage_coverage: coveredVoicePairs.length,`);
patch(chapter,
`    operational_phase: "committed-precleanup",`,
`    operational_phase: "applying-apr028-media-and-evidence-contract-repair",`);

const campaign = "scripts/audit-part1-4-full-campaign-regression.mjs";
patch(campaign,
`const audioFileCounts = Object.fromEntries(["bgm", "sfx", "voice"].map((channel) => [channel, audioManifest[channel].filter((binding) => {`,
`const audioFileCounts = Object.fromEntries(["bgm", "sfx", "voice", "scene_voice"].map((channel) => [channel, audioManifest[channel].filter((binding) => {`);
patch(campaign,
`  && audioManifest.schema === "donggrol.runtime.part2_4_audio_manifest.v2"
  && audioManifest.bgm.length === 24
  && audioManifest.sfx.length === 18
  && audioManifest.voice.length === 40`,
`  && audioManifest.schema === "donggrol.runtime.part2_4_audio_manifest.v3"
  && audioManifest.bgm.length === 24
  && audioManifest.sfx.length === 18
  && audioManifest.voice.length === 40
  && audioManifest.scene_voice.length === 12`);

console.log(JSON.stringify({
  schema: "donggrol.apr028.audio_audits_v3_patch.v1",
  apply,
  patch_count: touched.length,
  files: [...new Set(touched)]
}, null, 2));
