import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "..");
const canaryAnchorIds = new Set([
  "tts_w11_021_shin_dogyeom_entry",
  "tts_w11_022_mo_eunjae_registry",
  "tts_w11_023_moon_rahee_registry",
  "tts_w11_024_cha_munsik_entry",
  "tts_w11_037_shin_dogyeom_route",
  "tts_w11_038_yoon_haein_ch19_route"
]);
const canaryProfileIds = new Set([
  "npc_yoon_haein",
  "npc_shin_dogyeom",
  "npc_mo_eunjae",
  "npc_moon_rahee",
  "npc_cha_munsik"
]);

const paths = {
  npcRegistry: path.join(repoRoot, "private", "content", "data", "npc.registry.json"),
  contentPack: path.join(repoRoot, "public", "runtime-content", "game-content-pack.json"),
  voiceManifest: path.join(repoRoot, "public", "runtime-content", "voice-profiles.json"),
  bgmKit: path.join(repoRoot, "docs", "ops", "PART2_4_GEMINI_BGM_BATCH_KIT.json"),
  musicManifest: path.join(repoRoot, "public", "runtime-content", "music-making.json"),
  workspaceManifest: path.join(repoRoot, "Music Making", "manifest.json"),
  promptDocument: path.join(repoRoot, "Music Making", "PROMPTS.md"),
  dropDirectory: path.join(repoRoot, "Music Making", "drop")
};

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function sha256(value) {
  return crypto.createHash("sha256").update(value, "utf8").digest("hex");
}

function unique(values) {
  return new Set(values).size === values.length;
}

function partForChapter(chapterId) {
  const number = Number(chapterId.slice(2));
  if (number <= 5) return "P1";
  if (number <= 10) return "P2";
  if (number <= 15) return "P3";
  return "P4";
}

function runtimeDialogueText(contentPack, canonicalChapters, anchor) {
  const chapter = canonicalChapters[anchor.chapter_id]
    ?? contentPack.chapters?.[anchor.chapter_id];
  const event = chapter?.events_by_id?.[anchor.event_id]
    ?? chapter?.events?.find((candidate) => candidate.event_id === anchor.event_id);
  const blocks = event?.text?.scene_blocks ?? [];
  return blocks
    .filter((block) => block.kind === "dialogue" && block.speaker_label === anchor.speaker_label)
    .map((block) => (block.lines ?? []).join(" "));
}

function readCanonicalChapters() {
  const chapters = {};
  for (let number = 1; number <= 20; number += 1) {
    const chapterId = `CH${String(number).padStart(2, "0")}`;
    const filePath = path.join(
      repoRoot,
      "private",
      "content",
      "data",
      "chapters",
      `${chapterId.toLowerCase()}.json`
    );
    if (fs.existsSync(filePath)) {
      chapters[chapterId] = readJson(filePath);
    }
  }
  return chapters;
}

function validate(state) {
  const errors = [];
  const {
    npcRegistry,
    contentPack,
    canonicalChapters,
    voiceManifest,
    bgmKit,
    musicManifest,
    workspaceManifest,
    promptDocument,
    dropEntries
  } = state;

  const registryRows = npcRegistry.npcs ?? [];
  const registryById = new Map(registryRows.map((row) => [row.npc_id, row]));

  if (voiceManifest.schema !== "donggrol.voice_profile_manifest.v1") {
    errors.push("voice schema mismatch");
  }
  if (voiceManifest.tool_contract?.model_id !== "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice"
    || voiceManifest.tool_contract?.model_revision !== "8f9ebcf8826db6eeb9cdd4caa09d575a7f9ce4bd"
    || voiceManifest.tool_contract?.model_weight_sha256 !== "bc3c7e785eb961179c25450d1acff03f839e0002f2f3a5aeb67b5735c0fa2adb") {
    errors.push("pinned Qwen model contract drift");
  }
  const canaryEvidencePath = voiceManifest.generation_evidence;
  const canaryEvidence = canaryEvidencePath && fs.existsSync(canaryEvidencePath)
    ? readJson(canaryEvidencePath)
    : null;
  if (voiceManifest.generation_status !== "p4_six_line_canary_technical_pass_human_review_pending"
    || !canaryEvidencePath?.endsWith("/P4_SIX_LINE_CANARY_V1.json")
    || canaryEvidence?.schema !== "donggrol.wave12.p4_six_line_voicebox_canary.v1"
    || canaryEvidence?.pass !== true
    || canaryEvidence?.state !== "technical_pass_human_review_pending"
    || canaryEvidence?.generated_count !== 6
    || canaryEvidence?.dtype !== "float32"
    || canaryEvidence?.model_id !== voiceManifest.tool_contract?.model_id
    || canaryEvidence?.model_revision !== voiceManifest.tool_contract?.model_revision
    || canaryEvidence?.repo_import_performed !== true
    || canaryEvidence?.human_listening_approved !== false
    || canaryEvidence?.casting_approved !== false
    || canaryEvidence?.release_ready !== false
    || canaryEvidence?.next_batch_allowed !== false
    || voiceManifest.smoke_v3?.schema !== "donggrol.wave12.qwen_cuda_fp32_smoke.v3"
    || voiceManifest.smoke_v3?.passed !== true
    || voiceManifest.smoke_v3?.human_listening_approved !== false
    || voiceManifest.smoke_v3?.casting_approved !== false
    || voiceManifest.smoke_v3?.release_approved !== false
    || voiceManifest.cuda_policy?.gpu_family !== "Turing"
    || voiceManifest.cuda_policy?.compute_capability !== "7.5"
    || voiceManifest.cuda_policy?.dtype !== "float32"
    || voiceManifest.cuda_policy?.fp16_disabled !== true
    || voiceManifest.cuda_policy?.bf16_disabled !== true
    || voiceManifest.cuda_policy?.cpu_fallback_allowed !== false
    || voiceManifest.cuda_policy?.model_1_7b_fallback_allowed !== false) {
    errors.push("Voicebox FP32 v3 smoke or six-line canary evidence contract drift");
  }
  if (voiceManifest.profile_count !== 24 || voiceManifest.profiles?.length !== 24) {
    errors.push("voice profile count must be exactly 24");
  }
  if (registryRows.length !== 24) {
    errors.push("NPC registry count must remain exactly 24");
  }
  if (!unique(voiceManifest.profiles.map((row) => row.profile_id))) {
    errors.push("duplicate voice profile_id");
  }
  if (!unique(voiceManifest.profiles.map((row) => row.npc_id))) {
    errors.push("duplicate voice profile npc_id");
  }
  if (!unique(voiceManifest.profiles.map((row) => row.voicebox_profile_slug))) {
    errors.push("duplicate Voicebox profile slug");
  }

  const profileNpcIds = new Set(voiceManifest.profiles.map((row) => row.npc_id));
  for (const registryRow of registryRows) {
    if (!profileNpcIds.has(registryRow.npc_id)) {
      errors.push(`missing voice profile for ${registryRow.npc_id}`);
    }
  }

  for (const profile of voiceManifest.profiles ?? []) {
    const registryRow = registryById.get(profile.npc_id);
    if (!registryRow) {
      errors.push(`unknown voice profile speaker ${profile.npc_id}`);
      continue;
    }
    if (profile.display_name_ko !== registryRow.name_ko) {
      errors.push(`voice label drift for ${profile.npc_id}`);
    }
    if (profile.first_chapter !== registryRow.first_chapter) {
      errors.push(`voice first_chapter drift for ${profile.npc_id}`);
    }
    if (profile.primary_engine !== "qwen3_custom_voice") {
      errors.push(`unexpected primary engine for ${profile.npc_id}`);
    }
    const reference = profile.reference_conditioned_option;
    if (reference?.engine !== "chatterbox_multilingual") {
      errors.push(`missing Chatterbox option for ${profile.npc_id}`);
    }
    if (reference?.reference_status === "missing_licensed_reference"
      && (reference.reference_path !== null || reference.license_evidence !== null)) {
      errors.push(`unlicensed reference fields must remain null for ${profile.npc_id}`);
    }
    const expectedProfileState = canaryProfileIds.has(profile.npc_id)
      ? "canary_generated_unreviewed"
      : "queued";
    if (profile.generation_state !== expectedProfileState
      || profile.human_listening_approved !== false
      || profile.casting_approved !== false) {
      errors.push(`voice profile generation/review state drift for ${profile.npc_id}`);
    }
  }

  if (voiceManifest.anchor_count !== 54 || voiceManifest.anchors?.length !== 54) {
    errors.push("voice anchor count must be exactly 54");
  }
  if (!unique(voiceManifest.anchors.map((row) => row.anchor_id))) {
    errors.push("duplicate voice anchor_id");
  }
  if (!unique(voiceManifest.anchors.map((row) => row.runtime_path))) {
    errors.push("duplicate voice runtime_path");
  }
  const anchorPartCounts = Object.fromEntries(
    ["P1", "P2", "P3", "P4"].map((partId) => [
      partId,
      voiceManifest.anchors.filter((row) => row.part_id === partId).length
    ])
  );
  if (JSON.stringify(anchorPartCounts) !== JSON.stringify({ P1: 14, P2: 12, P3: 11, P4: 17 })) {
    errors.push("voice Part counts must be P1=14, P2=12, P3=11, P4=17");
  }
  const anchorSpeakerIds = new Set(voiceManifest.anchors.map((row) => row.speaker_id));
  for (const registryRow of registryRows) {
    if (!anchorSpeakerIds.has(registryRow.npc_id)) {
      errors.push(`priority queue omits speaker ${registryRow.npc_id}`);
    }
  }

  for (const [index, anchor] of (voiceManifest.anchors ?? []).entries()) {
    const registryRow = registryById.get(anchor.speaker_id);
    if (anchor.sequence !== index + 1) {
      errors.push(`voice sequence drift at index ${index}`);
    }
    if (!anchor.speaker_id || !registryRow) {
      errors.push(`empty or unknown anchor speaker at sequence ${anchor.sequence}`);
      continue;
    }
    if (anchor.speaker_label !== registryRow.name_ko) {
      errors.push(`anchor speaker label drift at ${anchor.anchor_id}`);
    }
    if (!anchor.text?.trim()) {
      errors.push(`empty anchor text at ${anchor.anchor_id}`);
    }
    if (partForChapter(anchor.chapter_id) !== anchor.part_id) {
      errors.push(`anchor Part/chapter mismatch at ${anchor.anchor_id}`);
    }
    const isCanary = canaryAnchorIds.has(anchor.anchor_id);
    const expectedWave = anchor.sequence <= 38 ? "wave11" : "wave12";
    const runtimePathValid = isCanary
      ? anchor.runtime_path?.startsWith("/generated/audio/tts/wave12/p4-canary/v01/") && anchor.runtime_path.endsWith(".v01.wav")
      : anchor.runtime_path?.startsWith(`/generated/audio/tts/${expectedWave}/`) && anchor.runtime_path.endsWith(".wav");
    if (!runtimePathValid) errors.push(`invalid anchor runtime path at ${anchor.anchor_id}`);
    if (isCanary) {
      const absoluteAudioPath = path.join(repoRoot, "public", ...anchor.runtime_path.split("/").filter(Boolean));
      const audioBytes = fs.existsSync(absoluteAudioPath) ? fs.readFileSync(absoluteAudioPath) : null;
      const technical = anchor.technical_file;
      if (anchor.production_state !== "generated_unreviewed"
        || anchor.generated !== true
        || technical?.state !== "present_unreviewed"
        || !audioBytes
        || technical.bytes !== audioBytes.byteLength
        || technical.sha256 !== crypto.createHash("sha256").update(audioBytes).digest("hex")
        || anchor.human_listening_approved !== false
        || anchor.casting_approved !== false
        || anchor.release_approved !== false) {
        errors.push(`canary technical or review state drift at ${anchor.anchor_id}`);
      }
    } else if (anchor.production_state !== "queued"
      || anchor.generated !== false
      || anchor.human_listening_approved !== false
      || anchor.casting_approved !== false
      || anchor.release_approved !== false) {
      errors.push(`queued anchor approval state drift at ${anchor.anchor_id}`);
    }

    if (anchor.source_kind === "npc_registry_sample") {
      if (anchor.event_id !== null || !(registryRow.sample_lines ?? []).includes(anchor.text)) {
        errors.push(`registry sample drift at ${anchor.anchor_id}`);
      }
    } else if (anchor.source_kind === "runtime_scene_block") {
      if (!anchor.event_id
        || !runtimeDialogueText(contentPack, canonicalChapters, anchor).includes(anchor.text)) {
        errors.push(`runtime dialogue drift at ${anchor.anchor_id}`);
      }
    } else if (anchor.source_kind === "ending_voice_contract") {
      const chapter = canonicalChapters[anchor.chapter_id];
      const endingIndex = (chapter?.ending_matrix ?? []).findIndex((ending) => ending.ending_id === anchor.ending_id);
      const verdict = (chapter?.events ?? []).find((event) => event.event_id === anchor.event_id);
      const verdictChoice = verdict?.choices?.[endingIndex];
      const boundVoice = verdictChoice?.effects?.find(
        (effect) => effect.op === "set_value" && effect.target === "p4.ending_voice_anchor"
      )?.value;
      if (anchor.part_id !== "P4"
        || anchor.chapter_id !== "CH20"
        || endingIndex < 0
        || boundVoice !== anchor.anchor_id
        || !anchor.text.trim()) {
        errors.push(`ending voice contract drift at ${anchor.anchor_id}`);
      }
    } else {
      errors.push(`unknown anchor source kind at ${anchor.anchor_id}`);
    }
  }

  const protectedFalse = [
    voiceManifest.generated,
    voiceManifest.human_listening_approved,
    voiceManifest.casting_approved,
    voiceManifest.release_approved
  ];
  if (protectedFalse.some((value) => value !== false)) {
    errors.push("voice root approval flags must remain false");
  }

  const sourceTracks = bgmKit.tracks ?? [];
  const musicCues = musicManifest.cues ?? [];
  if (sourceTracks.length !== 24
    || bgmKit.track_count !== 24
    || musicManifest.cue_count !== 24
    || musicCues.length !== 24
    || workspaceManifest.cue_count !== 24
    || workspaceManifest.exact_filenames?.length !== 24) {
    errors.push("music cue count must be exactly 24 in every contract");
  }
  if (JSON.stringify(bgmKit.part_counts) !== JSON.stringify({ P2: 7, P3: 5, P4: 12 })
    || JSON.stringify(musicManifest.part_counts) !== JSON.stringify({ P2: 7, P3: 5, P4: 12 })) {
    errors.push("music Part counts must be P2=7, P3=5, P4=12");
  }
  if (!unique(musicCues.map((row) => row.asset_id))
    || !unique(musicCues.map((row) => row.exact_filename))
    || !unique(musicCues.map((row) => row.runtime_path))) {
    errors.push("music manifest has duplicate IDs, filenames, or runtime paths");
  }

  let generatedMusicCueCount = 0;
  for (const [index, source] of sourceTracks.entries()) {
    const cue = musicCues[index];
    if (!cue) continue;
    for (const field of [
      "sequence",
      "asset_id",
      "part_id",
      "chapter_id",
      "event_id",
      "exact_filename",
      "runtime_path"
    ]) {
      if (cue[field] !== source[field]) {
        errors.push(`music parity drift for ${source.asset_id}.${field}`);
      }
    }
    if (cue.prompt_sha256 !== sha256(source.gemini_prompt)) {
      errors.push(`music prompt hash drift for ${source.asset_id}`);
    }
    if (!promptDocument.includes(source.gemini_prompt)) {
      errors.push(`operator prompt document omits exact prompt for ${source.asset_id}`);
    }
    if (workspaceManifest.exact_filenames[index] !== source.exact_filename) {
      errors.push(`workspace filename drift at sequence ${source.sequence}`);
    }
    const absoluteAudioPath = path.join(repoRoot, "public", ...cue.runtime_path.split("/").filter(Boolean));
    const audioBytes = fs.existsSync(absoluteAudioPath) ? fs.readFileSync(absoluteAudioPath) : null;
    if (cue.production_state === "missing") {
      if (cue.sha256 !== null
        || audioBytes
        || cue.human_listening_approved !== false
        || cue.casting_approved === true
        || cue.release_approved === true) {
        errors.push(`missing music cue has file/hash/approval drift for ${source.asset_id}`);
      }
    } else if (cue.production_state === "generated_unreviewed") {
      generatedMusicCueCount += 1;
      if (!audioBytes
        || !Number.isSafeInteger(cue.bytes)
        || cue.bytes !== audioBytes?.byteLength
        || !/^[a-f0-9]{64}$/u.test(String(cue.sha256 ?? ""))
        || cue.sha256 !== crypto.createHash("sha256").update(audioBytes ?? Buffer.alloc(0)).digest("hex")
        || cue.human_listening_approved !== false
        || cue.casting_approved !== false
        || cue.release_approved !== false) {
        errors.push(`generated music cue technical/review state drift for ${source.asset_id}`);
      }
    } else {
      errors.push(`unknown music production state for ${source.asset_id}: ${cue.production_state}`);
    }
  }

  if (![0, 24].includes(generatedMusicCueCount)) {
    errors.push(`music generation must remain all-or-nothing: ${generatedMusicCueCount}/24`);
  }
  const musicGenerationComplete = generatedMusicCueCount === 24;
  if (musicManifest.generated !== musicGenerationComplete
    || musicManifest.human_listening_approved !== false
    || (musicGenerationComplete
      ? musicManifest.casting_approved !== false
      : musicManifest.casting_approved === true)
    || musicManifest.release_approved !== false
    || workspaceManifest.generated !== false
    || workspaceManifest.human_listening_approved !== false
    || workspaceManifest.release_approved !== false) {
    errors.push("music root approval flags must remain false");
  }

  const exactFilenameSet = new Set(sourceTracks.map((row) => row.exact_filename));
  const droppedAudio = dropEntries.filter((entry) => entry.toLowerCase().endsWith(".mp3"));
  const unexpectedDropEntries = dropEntries.filter(
    (entry) => entry !== "README.md" && !exactFilenameSet.has(entry)
  );
  if (unexpectedDropEntries.length > 0) {
    errors.push(`unexpected Music Making/drop entries: ${unexpectedDropEntries.join(", ")}`);
  }

  return {
    ok: errors.length === 0,
    errors,
    summary: {
      profiles: voiceManifest.profiles?.length ?? 0,
      anchors: voiceManifest.anchors?.length ?? 0,
      registered_anchor_speakers: anchorSpeakerIds.size,
      music_cues: musicCues.length,
      dropped_music_files: droppedAudio.length,
      generated_anchor_count: voiceManifest.anchors?.filter((row) => row.generated === true).length ?? 0,
      generated_music_cue_count: generatedMusicCueCount,
      generation_complete: musicGenerationComplete,
      human_listening_approved: false,
      casting_approved: false,
      release_approved: false
    }
  };
}

function clone(value) {
  return structuredClone(value);
}

const baseState = {
  npcRegistry: readJson(paths.npcRegistry),
  contentPack: readJson(paths.contentPack),
  canonicalChapters: readCanonicalChapters(),
  voiceManifest: readJson(paths.voiceManifest),
  bgmKit: readJson(paths.bgmKit),
  musicManifest: readJson(paths.musicManifest),
  workspaceManifest: readJson(paths.workspaceManifest),
  promptDocument: fs.readFileSync(paths.promptDocument, "utf8"),
  dropEntries: fs.readdirSync(paths.dropDirectory)
};

const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-"));
if (selfTest) {
  const mutated = clone(baseState);
  if (selfTest === "--self-test-empty-speaker") {
    mutated.voiceManifest.anchors[0].speaker_id = "";
  } else if (selfTest === "--self-test-count-drift") {
    mutated.voiceManifest.anchors.pop();
  } else if (selfTest === "--self-test-false-human-approval") {
    mutated.musicManifest.human_listening_approved = true;
  } else if (selfTest === "--self-test-music-drift") {
    mutated.musicManifest.cues[0].exact_filename = "wrong.mp3";
  } else if (selfTest === "--self-test-partial-generated-bgm") {
    mutated.musicManifest.cues[0] = {
      ...mutated.musicManifest.cues[0],
      production_state: "generated_unreviewed",
      bytes: 250000,
      sha256: "0".repeat(64),
      human_listening_approved: false,
      casting_approved: false,
      release_approved: false
    };
  } else if (selfTest === "--self-test-unlicensed-reference") {
    mutated.voiceManifest.profiles[0].reference_conditioned_option.reference_path = "private/reference.wav";
  } else if (selfTest === "--self-test-ending-voice-binding") {
    mutated.voiceManifest.anchors[49].anchor_id = "voice_p4_end_fabricated";
  } else if (selfTest === "--self-test-canary-file-drift") {
    mutated.voiceManifest.anchors.find((row) => row.anchor_id === "tts_w11_021_shin_dogyeom_entry").technical_file.sha256 = "0".repeat(64);
  } else {
    console.error(`Unknown self-test: ${selfTest}`);
    process.exit(2);
  }
  const result = validate(mutated);
  if (result.ok) {
    console.error(`FAIL: mutation was not detected: ${selfTest}`);
    process.exit(1);
  }
  console.log(`PASS ${selfTest}: ${result.errors[0]}`);
  process.exit(0);
}

const result = validate(baseState);
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);
