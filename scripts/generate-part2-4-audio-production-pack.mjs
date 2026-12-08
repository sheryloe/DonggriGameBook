import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const runtimeRoot = path.join(root, "public", "runtime-content");
const opsRoot = path.join(root, "docs", "ops");
const runtimeOnly = process.argv.includes("--runtime-only");
const contentPath = path.join(runtimeRoot, "game-content-pack.json");
const musicPath = path.join(runtimeRoot, "music-making.json");
const voicePath = path.join(runtimeRoot, "voice-profiles.json");
const stageVoicePath = path.join(runtimeRoot, "part2-stage-voice-cues.json");
const sfxPath = path.join(opsRoot, "PART2_4_PROCEDURAL_SFX_CANDIDATES.json");
const outputPath = path.join(runtimeRoot, "part2-4-audio-manifest.json");

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const descriptor = (filePath) => ({
  path: path.relative(root, filePath).replaceAll(path.sep, "/"),
  bytes: fs.statSync(filePath).size,
  sha256: sha256(fs.readFileSync(filePath))
});

const content = readJson(contentPath);
const music = readJson(musicPath);
const voice = readJson(voicePath);
const stageVoice = readJson(stageVoicePath);
const proceduralSfx = readJson(sfxPath);

const cueDesigns = [
  ["P2", "CH06", "checkpoint", "EV_CH06_ENTRY", "92-104 BPM, submerged industrial pulse, steel gate impacts, low diesel drone"],
  ["P2", "CH07", "red_corridor", "EV_CH07_ENTRY", "104-112 BPM, clipped pursuit rhythm, warning siren swells, no heroic lift"],
  ["P2", "CH08", "ledger_lock", "EV_CH08_ACTION_A", "76-86 BPM, ledger stamps, torn-paper rhythm, muted market machinery"],
  ["P2", "CH09", "smoke_hold", "EV_CH09_ENTRY", "78-88 BPM, choking filtered noise, warehouse resonance, restrained heartbeat"],
  ["P2", "CH10", "sunken_contract", "EV_CH10_PREP", "84-96 BPM, sinking hull groans, contract tension, unresolved departure"],
  ["P3", "CH11", "frozen_relay", "EV_CH11_ENTRY", "68-78 BPM, radio pulse, glass harmonics, frozen negative space"],
  ["P3", "CH12", "bias_evidence", "EV_CH12_ENTRY", "72-82 BPM, corrupted tape flutter, asymmetric sonar, uncertain testimony"],
  ["P3", "CH13", "white_archive", "EV_CH13_ENTRY", "60-72 BPM, cold piano clusters, data frost, almost no percussion"],
  ["P3", "CH14", "power_sacrifice", "EV_CH14_PREP", "76-86 BPM, failing transformer hum, medical alarm fragments, moral pressure"],
  ["P3", "CH15", "sealed_relay_climax", "EV_CH15_BOSS", "72-84 BPM, fractured radio carrier and accumulated sacrifice without victory cadence"],
  ["P4", "CH16", "fracture_harbor", "EV_CH16_ENTRY", "78-88 BPM, salt wind, chain percussion, distant hull stress"],
  ["P4", "CH17", "sluice_capacity", "EV_CH17_ROUTE", "112-128 BPM, sluice motors, capacity alarms, clipped roster ticks"],
  ["P4", "CH18", "public_hearing", "EV_CH18_HEARING", "68-82 BPM, microphone gate clicks, crowd breath, procedural pulse"],
  ["P4", "CH19", "outpost_draft", "EV_CH19_VERDICT_DRAFT", "80-90 BPM, ritual low drums, radio static, decision lock impact"],
  ["P4", "CH20", "gate_core", "EV_CH20_BOSS", "86-96 BPM, severe low pulse, core resonance, no victory melody"],
  ["P4", "CH20", "final_verdict", "EV_CH20_VERDICT", "58-70 BPM, near-silence, restrained motifs, unresolved human cost"],
  ["P4", "CH20", "route_order", "EV_CH20_ROUTE_ORDER", "74-82 BPM, clipped metronome, sealed gate servos, rigid low strings"],
  ["P4", "CH20", "result_order", "EV_CH20_RESULT_ORDER", "56-64 BPM, sparse ledger clicks and excluded names hanging after each pulse"],
  ["P4", "CH20", "route_witness", "EV_CH20_ROUTE_WITNESS", "68-76 BPM, radio carrier pulse, glass harmonics, broadcast aperture"],
  ["P4", "CH20", "result_witness", "EV_CH20_RESULT_WITNESS", "52-62 BPM, exposed tape hiss and thin bowed metal"],
  ["P4", "CH20", "route_solidarity", "EV_CH20_ROUTE_SOLIDARITY", "82-90 BPM, converging low drums, stressed cables, costly collective motion"],
  ["P4", "CH20", "result_solidarity", "EV_CH20_RESULT_SOLIDARITY", "60-70 BPM, cracked gate resonance, uneven communal pulse"],
  ["P2", "CH10", "broker_wake", "EV_CH10_RESULT_BROKER", "92-104 BPM, asymmetric propeller pulse, voiceless shortwave noise, chain friction, detuned diesel bass"],
  ["P2", "CH10", "witness_ferry", "EV_CH10_RESULT_WITNESS", "60-72 BPM, thin radio carrier, tape hiss, sparse bowed metal, distant buoy bell"]
].map(([partId, chapterId, slug, eventId, sound], sequence) => ({
  sequence: sequence + 1,
  part_id: partId,
  chapter_id: chapterId,
  slug,
  event_id: eventId,
  sound,
  bgm_asset_id: `bgm_${partId.toLowerCase()}_${slug}`,
  sfx_asset_id: `sfx_${partId.toLowerCase()}_${slug}_state`
}));

const ch20EndingBgmDesigns = Object.freeze([
  { ending_sequence: 1, ending_id: "P4_END_ORDERED_SELECTION", state_value: "p4_end_ordered_selection", asset_id: "bgm_p4_result_order" },
  { ending_sequence: 2, ending_id: "P4_END_GATE_BROKEN", state_value: "p4_end_gate_broken", asset_id: "bgm_p4_result_solidarity" },
  { ending_sequence: 3, ending_id: "P4_END_WITNESSED_REDESIGN", state_value: "p4_end_witnessed_redesign", asset_id: "bgm_p4_result_witness" },
  { ending_sequence: 4, ending_id: "P4_END_ARCHIVE_OF_ABSENCE", state_value: "p4_end_archive_of_absence", asset_id: "bgm_p4_final_verdict" },
  { ending_sequence: 5, ending_id: "P4_END_LAST_RECEIVER", state_value: "p4_end_last_receiver", asset_id: "bgm_p4_route_witness" }
]);
const authoredCh20EndingIds = content.chapters?.CH20?.ending_matrix?.map((ending) => ending.ending_id) ?? [];
if (JSON.stringify(authoredCh20EndingIds) !== JSON.stringify(ch20EndingBgmDesigns.map((ending) => ending.ending_id))) {
  throw new Error("CH20 ending BGM order drift");
}
const ch20EndingBgmByAsset = new Map(ch20EndingBgmDesigns.map((ending) => [ending.asset_id, ending]));

const designByBgm = new Map(cueDesigns.map((cue) => [cue.bgm_asset_id, cue]));
const designBySfx = new Map(cueDesigns.map((cue) => [cue.sfx_asset_id, cue]));
const chapterFirstBgm = new Set();

function runtimeFile(runtimePath) {
  return path.join(root, "public", runtimePath.replace(/^\/+/, ""));
}

function inspectFile(runtimePath) {
  const absolute = runtimeFile(runtimePath);
  if (!fs.existsSync(absolute)) return { state: "missing", bytes: 0, sha256: null };
  const bytes = fs.readFileSync(absolute);
  return { state: "present_unreviewed", bytes: bytes.length, sha256: sha256(bytes) };
}

function eventExists(chapterId, eventId) {
  return Boolean(content.chapters?.[chapterId]?.events?.some((event) => event.event_id === eventId));
}

function assertCounts(rows, expected, label) {
  const counts = Object.fromEntries(["P2", "P3", "P4"].map((partId) => [partId, rows.filter((row) => row.part_id === partId).length]));
  if (rows.length !== Object.values(expected).reduce((sum, count) => sum + count, 0)
    || Object.entries(expected).some(([partId, count]) => counts[partId] !== count)) {
    throw new Error(`${label} count drift: ${JSON.stringify(counts)}`);
  }
  return counts;
}

const bgm = music.cues
  .filter((cue) => ["P2", "P3", "P4"].includes(cue.part_id))
  .map((cue) => {
    const design = designByBgm.get(cue.asset_id);
    if (!design || design.chapter_id !== cue.chapter_id || design.event_id !== cue.event_id || !eventExists(cue.chapter_id, cue.event_id)) {
      throw new Error(`BGM authored binding drift: ${cue.asset_id}`);
    }
    const technicalFile = inspectFile(cue.runtime_path);
    const fallbackKey = `${cue.part_id}:${cue.chapter_id}`;
    const isChapterFallback = !chapterFirstBgm.has(fallbackKey);
    chapterFirstBgm.add(fallbackKey);
    const generated = technicalFile.state === "present_unreviewed"
      && /^[a-f0-9]{64}$/u.test(String(cue.sha256 ?? ""))
      && cue.sha256 === technicalFile.sha256;
    const endingSelection = ch20EndingBgmByAsset.get(cue.asset_id);
    return {
      sequence: cue.sequence,
      cue_id: `cue_${cue.part_id.toLowerCase()}_${design.slug}`,
      asset_id: cue.asset_id,
      part_id: cue.part_id,
      chapter_id: cue.chapter_id,
      event_id: cue.event_id,
      chapter_fallback_ids: isChapterFallback ? [cue.chapter_id] : [],
      ...(endingSelection ? {
        ending_selection: {
          kind: "state",
          state_key: "p4.ending_audio_key",
          state_value: endingSelection.state_value,
          ending_id: endingSelection.ending_id,
          ending_sequence: endingSelection.ending_sequence
        }
      } : {}),
      runtime_path: cue.runtime_path,
      loop: true,
      technical_file: technicalFile,
      generated,
      production_state: cue.production_state,
      human_listening_approved: cue.human_listening_approved === true,
      release_approved: cue.release_approved === true,
      prompt_sha256: cue.prompt_sha256,
      prompt: `Instrumental Korean apocalypse narrative-game cue. ${design.sound}. Sparse under dialogue, seamless loop, no vocals, no choir, no triumphant resolution.`
    };
  });

const endingBgmRows = bgm
  .filter((row) => row.ending_selection)
  .sort((left, right) => left.ending_selection.ending_sequence - right.ending_selection.ending_sequence);
if (endingBgmRows.length !== 5
  || new Set(endingBgmRows.map((row) => row.asset_id)).size !== 5
  || endingBgmRows.some((row, index) => row.ending_selection.ending_id !== authoredCh20EndingIds[index])) {
  throw new Error("CH20 ending BGM binding drift");
}

const sfx = proceduralSfx.candidates.map((candidate) => {
  const design = designBySfx.get(candidate.asset_id);
  if (!design || !eventExists(design.chapter_id, design.event_id)) throw new Error(`SFX binding drift: ${candidate.asset_id}`);
  const technicalFile = inspectFile(candidate.runtime_path);
  if (technicalFile.state !== "present_unreviewed"
    || technicalFile.bytes !== candidate.bytes
    || technicalFile.sha256 !== candidate.sha256) {
    throw new Error(`SFX file fact drift: ${candidate.asset_id}`);
  }
  return {
    cue_id: `cue_${design.part_id.toLowerCase()}_${design.slug}`,
    asset_id: candidate.asset_id,
    part_id: candidate.part_id,
    chapter_id: candidate.chapter_id,
    event_id: design.event_id,
    runtime_path: candidate.runtime_path,
    loop: false,
    technical_file: technicalFile,
    generated: true,
    production_state: candidate.status,
    human_listening_approved: false,
    casting_approved: false,
    release_approved: false
  };
});

const voiceAnchors = voice.anchors.filter((anchor) => ["P2", "P3", "P4"].includes(anchor.part_id));
const runtimeVoice = voiceAnchors.map((anchor) => {
  if (anchor.event_id && !eventExists(anchor.chapter_id, anchor.event_id)) {
    throw new Error(`Voice authored event drift: ${anchor.anchor_id}`);
  }
  const technicalFile = inspectFile(anchor.runtime_path);
  const selection = anchor.source_kind === "ending_voice_contract"
    ? { kind: "state", state_key: "p4.ending_voice_anchor", state_value: anchor.anchor_id }
    : anchor.event_id === null
      ? { kind: "registry_interaction" }
      : { kind: "exact_event" };
  return {
    anchor_id: anchor.anchor_id,
    asset_id: anchor.anchor_id,
    sequence: anchor.sequence,
    part_id: anchor.part_id,
    chapter_id: anchor.chapter_id,
    event_id: anchor.event_id,
    speaker_id: anchor.speaker_id,
    speaker_label: anchor.speaker_label,
    source_kind: anchor.source_kind,
    ending_id: anchor.ending_id ?? null,
    selection,
    runtime_path: anchor.runtime_path,
    loop: false,
    technical_file: technicalFile,
    generated: anchor.generated === true
      && technicalFile.state === "present_unreviewed"
      && anchor.technical_file?.sha256 === technicalFile.sha256,
    production_state: anchor.production_state,
    human_listening_approved: anchor.human_listening_approved === true,
    casting_approved: anchor.casting_approved === true,
    release_approved: anchor.release_approved === true
  };
});

const sceneVoice = stageVoice.cues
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
  bgm: bgm.length,
  sfx: sfx.length,
  voice: runtimeVoice.length,
  scene_voice: sceneVoice.length,
  by_part: {
    bgm: assertCounts(bgm, { P2: 7, P3: 5, P4: 12 }, "BGM"),
    sfx: assertCounts(sfx, { P2: 4, P3: 4, P4: 10 }, "SFX"),
    voice: assertCounts(runtimeVoice, { P2: 12, P3: 11, P4: 17 }, "Voice"),
    scene_voice: assertCounts(sceneVoice, { P2: 12, P3: 0, P4: 0 }, "Scene Voice")
  }
};

if (new Set([...bgm, ...sfx, ...runtimeVoice, ...sceneVoice].map((row) => row.asset_id + ":" + row.runtime_path)).size !== 94) {
  throw new Error("Audio asset/path uniqueness drift");
}
if (runtimeVoice.filter((row) => row.selection.kind === "state").length !== 5
  || runtimeVoice.filter((row) => row.selection.kind === "registry_interaction").length !== 8) {
  throw new Error("Voice selection contract drift");
}

const generatedAt = new Date().toISOString();
const runtimeManifest = {
  schema: "donggrol.runtime.part2_4_audio_manifest.v3",
  generated_at: generatedAt,
  source_contracts: {
    music_making: descriptor(musicPath),
    voice_profiles: descriptor(voicePath),
    part2_stage_voice_cues: descriptor(stageVoicePath),
    procedural_sfx: descriptor(sfxPath),
    game_content_pack: descriptor(contentPath)
  },
  migration: {
    v1_read_compatible: true,
    v2_read_compatible: true,
    v1_write_allowed: false,
    v2_write_allowed: false,
    final_part_seal_requires_v3: true
  },
  counts,
  generation_complete: [...bgm, ...sfx, ...runtimeVoice, ...sceneVoice].every((row) => row.generated === true),
  human_listening_approved: [...bgm, ...sfx, ...runtimeVoice, ...sceneVoice].every((row) => row.human_listening_approved === true),
  voice_casting_approved: [...runtimeVoice, ...sceneVoice].every((row) => row.casting_approved === true),
  release_go_allowed: false,
  bgm,
  sfx,
  voice: runtimeVoice,
  scene_voice: sceneVoice
};

fs.writeFileSync(outputPath, `${JSON.stringify(runtimeManifest, null, 2)}\n`, "utf8");

if (!runtimeOnly) {
  const productionPack = {
    schema: "donggrol.part2_4.audio_production_pack.v4",
    generated_at: generatedAt,
    status: "runtime_v3_bound_human_audio_review_pending",
    release_go_allowed: false,
    human_listening_required: true,
    counts,
    bgm_tracks: bgm,
    sfx_cues: sfx,
    tts_lines: runtimeVoice,
    scene_voice_lines: sceneVoice
  };
  fs.writeFileSync(path.join(opsRoot, "PART2_4_AUDIO_PRODUCTION_PACK.json"), `${JSON.stringify(productionPack, null, 2)}\n`, "utf8");
  fs.writeFileSync(path.join(opsRoot, "PART2_4_AUDIO_PRODUCTION_PACK.md"), `${[
    "# P2-P4 Audio Production Pack v4",
    "",
    `- BGM: ${counts.bgm}`,
    `- SFX: ${counts.sfx}`,
    `- Voicebox anchors: ${counts.voice}`,
    `- P2 supplemental scene Voice: ${counts.scene_voice}`,
    `- generated complete: ${runtimeManifest.generation_complete}`,
    "- human listening/casting/release: false/false/false",
    "- runtime schema: `donggrol.runtime.part2_4_audio_manifest.v3`",
    "",
    ...bgm.flatMap((track) => [
      `## ${track.asset_id}`,
      "",
      `- binding: \`${track.chapter_id}/${track.event_id}\``,
      `- runtime: \`${track.runtime_path}\``,
      `- production: \`${track.production_state}\``,
      "",
      "```text",
      track.prompt,
      "```",
      ""
    ])
  ].join("\n")}\n`, "utf8");
}

console.log(JSON.stringify({
  schema: runtimeManifest.schema,
  output: path.relative(root, outputPath).replaceAll(path.sep, "/"),
  runtime_only: runtimeOnly,
  counts,
  generated: {
    bgm: bgm.filter((row) => row.generated).length,
    sfx: sfx.filter((row) => row.generated).length,
    voice: runtimeVoice.filter((row) => row.generated).length,
    scene_voice: sceneVoice.filter((row) => row.generated).length
  },
  human_listening_approved: false,
  voice_casting_approved: false,
  release_go_allowed: false
}, null, 2));
