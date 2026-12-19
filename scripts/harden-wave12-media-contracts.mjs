import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");
const selfTestPreserveGeneratedBgm = process.argv.includes("--self-test-preserve-generated-bgm");
const selfTestRejectGeneratedBgmDrift = process.argv.includes("--self-test-reject-generated-bgm-drift");
const paths = {
  voice: path.join(root, "public", "runtime-content", "voice-profiles.json"),
  kit: path.join(root, "docs", "ops", "PART2_4_GEMINI_BGM_BATCH_KIT.json"),
  music: path.join(root, "public", "runtime-content", "music-making.json"),
  workspace: path.join(root, "Music Making", "manifest.json"),
  prompts: path.join(root, "Music Making", "PROMPTS.md")
};

const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, "utf8"));
const sha256 = (value) => crypto.createHash("sha256").update(value, "utf8").digest("hex");
const changes = [];

function replaceIfChanged(target, key, value, label) {
  if (JSON.stringify(target[key]) === JSON.stringify(value)) return;
  target[key] = value;
  changes.push(label);
}

const bgmIdentityFields = [
  "sequence",
  "asset_id",
  "part_id",
  "chapter_id",
  "event_id",
  "exact_filename",
  "runtime_path",
  "prompt_sha256"
];

function preserveBgmProductionState(baseCue, existingCue) {
  if (!existingCue) return baseCue;
  const identityMatches = bgmIdentityFields.every((field) => existingCue[field] === baseCue[field]);
  if (!identityMatches) {
    if (existingCue.production_state !== "missing") {
      throw new Error(`Refusing to discard generated BGM after identity drift: ${baseCue.asset_id}`);
    }
    return baseCue;
  }
  if (existingCue.production_state === "missing") {
    if (existingCue.sha256 !== null
      || existingCue.human_listening_approved !== false
      || existingCue.casting_approved === true
      || existingCue.release_approved === true) {
      throw new Error(`Invalid missing BGM state: ${baseCue.asset_id}`);
    }
    return baseCue;
  }
  if (existingCue.production_state !== "generated_unreviewed"
    || !Number.isSafeInteger(existingCue.bytes)
    || existingCue.bytes <= 0
    || !/^[a-f0-9]{64}$/u.test(String(existingCue.sha256 ?? ""))
    || existingCue.human_listening_approved !== false
    || existingCue.casting_approved !== false
    || existingCue.release_approved !== false) {
    throw new Error(`Invalid generated BGM state: ${baseCue.asset_id}`);
  }
  return {
    ...baseCue,
    production_state: existingCue.production_state,
    sha256: existingCue.sha256,
    human_listening_approved: false,
    bytes: existingCue.bytes,
    casting_approved: false,
    release_approved: false
  };
}

if (selfTestPreserveGeneratedBgm || selfTestRejectGeneratedBgmDrift) {
  const baseCue = {
    sequence: 1,
    asset_id: "bgm_fixture",
    part_id: "P2",
    chapter_id: "CH06",
    event_id: "EV_CH06_ENTRY",
    exact_filename: "bgm_fixture.mp3",
    runtime_path: "/generated/audio/bgm/P2/CH06/bgm_fixture.mp3",
    prompt_sha256: "1".repeat(64),
    production_state: "missing",
    sha256: null,
    human_listening_approved: false
  };
  const generatedCue = {
    ...baseCue,
    production_state: "generated_unreviewed",
    bytes: 456789,
    sha256: "2".repeat(64),
    human_listening_approved: false,
    casting_approved: false,
    release_approved: false
  };
  if (selfTestRejectGeneratedBgmDrift) generatedCue.sha256 = "invalid";
  let rejected = false;
  try {
    const preserved = preserveBgmProductionState(baseCue, generatedCue);
    if (preserved.production_state !== "generated_unreviewed"
      || preserved.bytes !== 456789
      || preserved.sha256 !== "2".repeat(64)
      || preserved.human_listening_approved !== false
      || preserved.casting_approved !== false
      || preserved.release_approved !== false) {
      throw new Error("generated BGM preservation mismatch");
    }
  } catch {
    rejected = true;
  }
  if (selfTestPreserveGeneratedBgm && rejected) process.exit(1);
  if (selfTestRejectGeneratedBgmDrift && !rejected) process.exit(1);
  console.log(selfTestPreserveGeneratedBgm
    ? "[wave12-media-hardener] positive generated BGM preservation passed"
    : "[wave12-media-hardener] negative generated BGM drift detected");
  process.exit(0);
}

const voiceAnchors = [
  [39, "tts_w12_039_ahn_bogyeong_ch14_boss", "P3", "CH14", "EV_CH14_BOSS", "npc_ahn_bogyeong", "안보경", "켜진 방 숫자만 세지 마. 꺼진 쪽에 남는 이름까지 읽고 스위치를 내려.", "runtime_scene_block"],
  [40, "tts_w12_040_ahn_bogyeong_ch14_result", "P3", "CH14", "EV_CH14_RESULT", "npc_ahn_bogyeong", "안보경", "결과는 전력량으로만 남지 않아 어느 구역이 살아남았는지보다 누가 그 시간을 만들고 사라졌는지가 더 오래 붙어.", "runtime_scene_block"],
  [41, "tts_w12_041_nam_suryeon_ch15_entry", "P3", "CH15", "EV_CH15_ENTRY", "npc_nam_suryeon", "남수련", "이번 표는 여기서 만든 게 아니야. 우리가 앞의 네 장에서 누구를 세우고 누구를 늦췄는지가 전부 이 순번이 됐어.", "runtime_scene_block"],
  [42, "tts_w12_042_nam_suryeon_ch15_boss", "P3", "CH15", "EV_CH15_BOSS", "npc_nam_suryeon", "남수련", "여기서 이기더라도 대가는 사라지지 않아. 끝내 넘기지 못한 대가를 인계서에 적을지는 네가 정한다.", "runtime_scene_block"],
  [43, "tts_w12_043_nam_suryeon_ch15_result", "P3", "CH15", "EV_CH15_RESULT", "npc_nam_suryeon", "남수련", "결과는 숫자로만 남지 않아. 누가 남겨졌고 무엇이 지워졌는지까지 같이 따라온다.", "runtime_scene_block"],
  [44, "tts_w12_044_seo_jinseo_ch16_entry", "P4", "CH16", "EV_CH16_ENTRY", "npc_seo_jinseo", "서진서", "중계소에서 가져온 걸 지금 보여 줘. 공개 증거는 부표가 되고, 의료 예비는 사다리를 버티며, 희생 부하는 질서표의 빚으로 남아.", "runtime_scene_block"],
  [45, "tts_w12_045_shin_dogyeom_ch16_succession", "P4", "CH16", "EV_CH16_ROUTE", "npc_shin_dogyeom", "신도겸", "서진서가 완장을 내려놓았어. 지금부터 어느 문장을 고르든 그 권한과 다른 두 줄의 비용을 내가 함께 인계받는다.", "runtime_scene_block"],
  [46, "tts_w12_046_yoon_haein_ch18_order", "P4", "CH18", "EV_CH18_ROUTE_ORDER", "npc_yoon_haein", "윤해인", "줄을 지키면 청문은 굴러가. 대신 불리지 못한 사진 한 장이 이후 모든 판결문 뒤에 남아 버려.", "runtime_scene_block"],
  [47, "tts_w12_047_yoon_haein_ch18_witness", "P4", "CH18", "EV_CH18_ROUTE_WITNESS", "npc_yoon_haein", "윤해인", "화면은 사람을 살리지 못해도 지우진 못하게 해. 오늘 떨린 번호표가 내일 판결문 초안의 첫 줄이 될 거야.", "runtime_scene_block"],
  [48, "tts_w12_048_yoon_haein_ch18_solidarity", "P4", "CH18", "EV_CH18_ROUTE_SOLIDARITY", "npc_yoon_haein", "윤해인", "더 많이 끌어올리면 누군가는 실제로 살아. 하지만 찢긴 밴드 묶음이 이후 판결문에 남길 상처도 같이 커져.", "runtime_scene_block"],
  [49, "tts_w12_049_cha_munsik_gate_warden_scene", "P4", "CH20", "EV_CH20_BOSS", "npc_cha_munsik", "차문식", "이제 되돌릴 수는 없어. 남는 건 누가 문턱 안에 서고 누가 기록으로만 남는지 끝까지 보겠다는 각오뿐이야.", "runtime_scene_block"],
  [50, "voice_p4_end_ordered_selection", "P4", "CH20", "EV_CH20_VERDICT", "npc_cha_munsik", "차문식", "게이트는 버텼다. 하지만 마지막 번호 뒤에 남겨진 가족들의 이름도 이 질서의 최종 기록으로 함께 남긴다.", "ending_voice_contract", "P4_END_ORDERED_SELECTION"],
  [51, "voice_p4_end_gate_broken", "P4", "CH20", "EV_CH20_VERDICT", "npc_cha_munsik", "차문식", "문은 부서졌고 더 많은 사람이 건넜다. 균열 난 구조와 마지막 발판을 넘지 못한 뒷줄의 이름도 우리가 함께 책임진다.", "ending_voice_contract", "P4_END_GATE_BROKEN"],
  [52, "voice_p4_end_witnessed_redesign", "P4", "CH20", "EV_CH20_VERDICT", "npc_cha_munsik", "차문식", "방송은 끝까지 살아남았다. 새 기준뿐 아니라 화면 밖으로 밀려난 보호자와 아이들의 얼굴도 다음 설계의 첫 장에 남긴다.", "ending_voice_contract", "P4_END_WITNESSED_REDESIGN"],
  [53, "voice_p4_end_archive_of_absence", "P4", "CH20", "EV_CH20_VERDICT", "npc_cha_munsik", "차문식", "부재자 보관실의 첫 서랍을 연다. 통과하지 못한 사람의 이름을 결손이 아니라 공동체가 갚아야 할 빚으로 보존한다.", "ending_voice_contract", "P4_END_ARCHIVE_OF_ABSENCE"],
  [54, "voice_p4_end_last_receiver", "P4", "CH20", "EV_CH20_VERDICT", "npc_cha_munsik", "차문식", "마지막 수신자에게 이 판결문과 누락 명단을 함께 보낸다. 다음 공동체는 우리가 지운 이름까지 읽는 데서 시작해야 한다.", "ending_voice_contract", "P4_END_LAST_RECEIVER"]
].map(([sequence, anchor_id, part_id, chapter_id, event_id, speaker_id, speaker_label, text, source_kind, ending_id = null]) => ({
  sequence,
  anchor_id,
  part_id,
  chapter_id,
  event_id,
  ...(ending_id ? { ending_id } : {}),
  speaker_id,
  speaker_label,
  text,
  source_kind,
  runtime_path: `/generated/audio/tts/wave12/${part_id}/${chapter_id}/${anchor_id}.wav`,
  production_state: "queued",
  generated: false,
  human_listening_approved: false,
  casting_approved: false,
  release_approved: false
}));

const commonPrompt = "Dark grounded mobile narrative game mix, sparse enough for TTS and SFX, seamless loop, no vocals, no choir, no EDM drop, no triumphant resolution. Create exactly one 120-180-second track. The first and last bars must form a clean musical loop without a fade-out or hard impact at the seam. Reserve the center and upper-mid speech range for Korean TTS; keep transient SFX readable on mobile speakers. Deliver stereo MP3 at 44.1 kHz or 48 kHz. Do not add spoken words, vocal textures, lyrics, title callouts, or silence longer than two seconds.";
const bgmSpecs = [
  {
    sequence: 19,
    asset_id: "bgm_p2_ledger_lock",
    part_id: "P2",
    chapter_id: "CH08",
    event_id: "EV_CH08_ACTION_A",
    exact_filename: "bgm_p2_ledger_lock.mp3",
    scene: "Scene: an irreversible betrayal-ledger decision inside a dead administrative office, balancing sealed evidence against deleted names. 76-86 BPM, dry stamp clicks, torn-paper scrapes, detuned office intercom, submerged diesel pulse, and a tense unresolved motif with no heroic lift.",
    continuity_note: "Retain P2's submerged diesel and checkpoint metal palette while making the ledger decision identifiable through stamp and torn-paper rhythm."
  },
  {
    sequence: 20,
    asset_id: "bgm_p3_sealed_relay_climax",
    part_id: "P3",
    chapter_id: "CH15",
    event_id: "EV_CH15_BOSS",
    exact_filename: "bgm_p3_sealed_relay_climax.mp3",
    scene: "Scene: the sealed relay finale where investigation evidence, thawed records, power sacrifice, evacuation order, and human cost converge. 64-74 BPM, frozen radio carrier, failing transformer hum, glass harmonics, distant stretcher-wheel rhythm, and a motif that fractures instead of resolving.",
    continuity_note: "Resolve the P3 radio, frost, and transformer palette into a fractured five-chapter reckoning without a victory cadence."
  },
  {
    sequence: 21,
    asset_id: "bgm_p4_sluice_capacity",
    part_id: "P4",
    chapter_id: "CH17",
    event_id: "EV_CH17_ROUTE",
    exact_filename: "bgm_p4_sluice_capacity.mp3",
    scene: "Scene: a salt-corroded sluice rated for 120 people while 152 wait at the gate and 32 names are missing from the manifest. 82-92 BPM, hydraulic gate groans, chain percussion, salt wind, uneven pressure pulses, and the weight of an irreversible closure decision.",
    continuity_note: "Keep P4 salt wind and gate-core resonance, with an uneven 120/152 pressure pulse that never sounds heroic."
  },
  {
    sequence: 22,
    asset_id: "bgm_p4_public_hearing",
    part_id: "P4",
    chapter_id: "CH18",
    event_id: "EV_CH18_HEARING",
    exact_filename: "bgm_p4_public_hearing.mp3",
    scene: "Scene: a live public hearing where confession, microphone cutoff, missing names, and crowd intervention collide before the final verdict draft. 68-80 BPM, open-microphone hiss, restrained desk strikes, salt-station resonance, three competing notes, and tense public silence without voices.",
    continuity_note: "Keep the P4 salt-station resonance while separating procedure, witness, and crowd pressure as three restrained motifs."
  },
  {
    sequence: 23,
    asset_id: "bgm_p2_broker_wake",
    part_id: "P2",
    chapter_id: "CH10",
    event_id: "EV_CH10_RESULT_BROKER",
    exact_filename: "bgm_p2_broker_wake_v01.mp3",
    scene: "Scene: a negotiated civilian escape boat threads a flooded container channel after the harbor contract is compromised. 92-104 BPM, asymmetric propeller pulse, voiceless shortwave noise, chain and pallet friction, detuned diesel bass, urgent motion without victory or relief.",
    continuity_note: "Keep P2's submerged diesel and corroded metal palette, but identify the broker route within five seconds through asymmetric propeller rhythm and unstable amber motion."
  },
  {
    sequence: 24,
    asset_id: "bgm_p2_witness_ferry",
    part_id: "P2",
    chapter_id: "CH10",
    event_id: "EV_CH10_RESULT_WITNESS",
    exact_filename: "bgm_p2_witness_ferry_v01.mp3",
    scene: "Scene: a small witness ferry leaves a flooded harbor carrying a protected ledger and recorded testimony while the pier remains exposed. 60-72 BPM, thin radio carrier, tape hiss, sparse bowed metal, distant buoy bell, long tense spaces without complete silence or sentimental resolution.",
    continuity_note: "Keep P2's drowned industrial room tone, but identify the witness route through exposed radio carrier and fragile evidence motifs rather than propulsion."
  }
];

const technicalAcceptance = {
  container: "MP3",
  channels: "stereo",
  sample_rate_hz: [44100, 48000],
  duration_seconds: { min: 110, max: 210 },
  no_clipping_review_required: true,
  loop_seam_human_review_required: true
};

const bgmTracks = bgmSpecs.map((spec) => {
  const gemini_prompt = `Create instrumental Korean apocalypse game music for Gemini Lyria 3. ${spec.scene} ${commonPrompt} Use this exact output filename: ${spec.exact_filename}`;
  return {
    sequence: spec.sequence,
    asset_id: spec.asset_id,
    part_id: spec.part_id,
    chapter_id: spec.chapter_id,
    event_id: spec.event_id,
    exact_filename: spec.exact_filename,
    runtime_path: `/generated/audio/bgm/${spec.part_id}/${spec.chapter_id}/${spec.exact_filename}`,
    target_seconds: "120-180",
    seamless_loop_required: true,
    continuity_note: spec.continuity_note,
    gemini_prompt,
    technical_acceptance: technicalAcceptance,
    production_state: "missing",
    sha256: null,
    human_listening_proven: false
  };
});

const voice = readJson(paths.voice);
const baseAnchors = (voice.anchors ?? []).filter((anchor) => Number(anchor.sequence) <= 38);
const refreshedWave11Text = new Map([
  [3, "적색 회랑의 추적표, 봉쇄선의 장부와 패스, 저장고의 배송표를 한 장씩 올려. 없는 기록은 빈칸으로 남겨. 항만은 그 빈칸까지 판결할 거야."],
  [20, "온도는 기다려 주지 않아. 두 번 움직이면 봉인선이 녹아. 원본을 살리면 환자가 늦고, 환자를 꺼내면 누가 순서를 바꿨는지 영영 못 밝혀."],
  [21, "정격에서 닫으면 32명이 밖에 남아. 명단을 고치느라 버티면 수문이 먼저 찢어지고, 모두 들이면 초과 하중을 우리가 책임져야 해."]
]);
for (const anchor of baseAnchors) {
  if (refreshedWave11Text.has(anchor.sequence)) {
    anchor.text = refreshedWave11Text.get(anchor.sequence);
  }
}
replaceIfChanged(voice, "version", 2, "voice version");
replaceIfChanged(voice.tool_contract, "model_id", "Qwen/Qwen3-TTS-12Hz-0.6B-CustomVoice", "voice model id");
replaceIfChanged(voice.tool_contract, "model_revision", "8f9ebcf8826db6eeb9cdd4caa09d575a7f9ce4bd", "voice model revision");
replaceIfChanged(voice.tool_contract, "model_weight_sha256", "bc3c7e785eb961179c25450d1acff03f839e0002f2f3a5aeb67b5735c0fa2adb", "voice model weight");
replaceIfChanged(voice.tool_contract, "speech_tokenizer_sha256", "836b7b357f5ea43e889936a3709af68dfe3751881acefe4ecf0dbd30ba571258", "voice tokenizer weight");
replaceIfChanged(voice, "generation_status", "p4_six_line_canary_technical_pass_human_review_pending", "voice generation status");
replaceIfChanged(voice, "generation_evidence", "F:/DonggriPlatform_Asset/codex/logs/DonggrolGameBook/20260729-wave12-closeout/P4_SIX_LINE_CANARY_V1.json", "voice generation evidence");
replaceIfChanged(voice, "generation_remediation_status", "apr_024_cuda_fp32_smoke_passed_and_p4_six_line_canary_generated", "voice remediation status");
replaceIfChanged(voice, "next_smoke_contract", null, "voice next smoke contract");
replaceIfChanged(voice, "smoke_v2_retry_authorized", false, "voice retry authorization");
replaceIfChanged(voice, "anchor_count", 54, "voice anchor count");
replaceIfChanged(voice, "anchors", [...baseAnchors, ...voiceAnchors], "voice anchors");

const kit = readJson(paths.kit);
const baseTracks = (kit.tracks ?? []).filter((track) => Number(track.sequence) <= 18);
replaceIfChanged(kit, "track_count", 24, "kit track count");
replaceIfChanged(kit, "part_counts", { P2: 7, P3: 5, P4: 12 }, "kit part counts");
replaceIfChanged(kit, "expected_source_directory_layout", "Place all 24 exact filenames in one source directory before running the import doctor.", "kit source layout");
replaceIfChanged(kit, "wave12_extension_source", "APR-022 / 20260714-donggrolgamebook-part1-4-950-quality-spine-v1", "kit extension source");
replaceIfChanged(kit, "apr027_extension_source", "APR-027 / CH10 official-broker-witness route media", "kit APR-027 source");
replaceIfChanged(kit, "tracks", [...baseTracks, ...bgmTracks], "kit tracks");

const music = readJson(paths.music);
const existingCueByAssetId = new Map((music.cues ?? []).map((cue) => [cue.asset_id, cue]));
const cues = [...baseTracks, ...bgmTracks].map((track) => preserveBgmProductionState({
  sequence: track.sequence,
  asset_id: track.asset_id,
  part_id: track.part_id,
  chapter_id: track.chapter_id,
  event_id: track.event_id,
  exact_filename: track.exact_filename,
  runtime_path: track.runtime_path,
  prompt_sha256: sha256(track.gemini_prompt),
  production_state: "missing",
  sha256: null,
  human_listening_approved: false
}, existingCueByAssetId.get(track.asset_id)));
replaceIfChanged(music, "version", 2, "music version");
replaceIfChanged(music, "cue_count", 24, "music cue count");
replaceIfChanged(music, "part_counts", { P2: 7, P3: 5, P4: 12 }, "music part counts");
replaceIfChanged(music, "cues", cues, "music cues");

const workspace = readJson(paths.workspace);
replaceIfChanged(workspace, "version", 2, "workspace version");
replaceIfChanged(workspace, "cue_count", 24, "workspace cue count");
replaceIfChanged(workspace, "exact_filenames", [...baseTracks, ...bgmTracks].map((track) => track.exact_filename), "workspace filenames");

const promptDocument = [
  "# DonggrolGameBook Music Making prompts",
  "",
  "각 블록을 Google Music Making/Lyria에 한 번씩 입력한다. 생성은 사람 청취·캐스팅·출시 승인을 의미하지 않는다.",
  "",
  ...[...baseTracks, ...bgmTracks].flatMap((track) => [
    `## ${String(track.sequence).padStart(2, "0")} \`${track.exact_filename}\``,
    "",
    "```text",
    track.gemini_prompt,
    "```",
    ""
  ])
].join("\n");

const outputs = [
  [paths.voice, voice],
  [paths.kit, kit],
  [paths.music, music],
  [paths.workspace, workspace]
];
for (const [filePath, value] of outputs) {
  const next = `${JSON.stringify(value, null, 2)}\n`;
  if (fs.readFileSync(filePath, "utf8") !== next) {
    if (!changes.includes(path.relative(root, filePath))) changes.push(path.relative(root, filePath));
    if (!checkOnly) fs.writeFileSync(filePath, next, "utf8");
  }
}
if (fs.readFileSync(paths.prompts, "utf8") !== promptDocument) {
  changes.push(path.relative(root, paths.prompts));
  if (!checkOnly) fs.writeFileSync(paths.prompts, promptDocument, "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.wave12.media_contract_hardener.v1",
  check_only: checkOnly,
  pass: checkOnly ? changes.length === 0 : true,
  changed_fields: changes.length,
  changes,
  voice_anchors: 54,
  music_cues: 24,
  generated: music.generated === true,
  generated_music_cues: cues.filter((cue) => cue.production_state === "generated_unreviewed").length,
  human_listening_approved: music.human_listening_approved === true,
  release_go_allowed: false
}, null, 2));
process.exit(checkOnly && changes.length > 0 ? 1 : 0);
