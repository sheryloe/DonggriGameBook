import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const write = !process.argv.includes("--no-write");
const voicePath = path.join(root, "public", "runtime-content", "voice-profiles.json");
const stagePath = path.join(root, "public", "runtime-content", "part2-stage-voice-cues.json");
const canaryAuthorityPath = "F:\\DonggriPlatform_Asset\\codex\\logs\\DonggrolGameBook\\20260729-wave12-closeout\\P4_SIX_LINE_CANARY_V1.json";
const acceptanceRoot = path.join(root, "docs", "ops", "attempts", "p4-voicebox-six-line-listening");
const outputPath = path.join(root, "docs", "ops", "APR028_VOICEBOX_PRODUCTION_PLAN.json");
const castingPath = path.join(root, "public", "runtime-content", "voicebox-casting-candidates.json");
const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");

const presetByNpc = Object.freeze({
  npc_yoon_haein: "Sohee",
  npc_jung_noah: "Vivian",
  npc_seo_jinseo: "Serena",
  npc_ahn_bogyeong: "Ono_Anna",
  npc_ryu_seon: "Aiden",
  npc_han_somyeong: "Eric",
  npc_kim_ara: "Vivian",
  npc_oh_taesik: "Uncle_Fu",
  npc_han_yeji: "Ono_Anna",
  npc_baek_dohyeong: "Ryan",
  npc_do_jaeyoon: "Dylan",
  npc_yoo_minha: "Sohee",
  npc_sim_gyuseok: "Ryan",
  npc_jang_taehun: "Eric",
  npc_bae_suhyeon: "Serena",
  npc_lee_soran: "Vivian",
  npc_nam_jaewook: "Uncle_Fu",
  npc_park_isaac: "Aiden",
  npc_nam_suryeon: "Sohee",
  npc_oh_gyeongtae: "Dylan",
  npc_shin_dogyeom: "Uncle_Fu",
  npc_mo_eunjae: "Serena",
  npc_moon_rahee: "Sohee",
  npc_cha_munsik: "Uncle_Fu"
});
const allowedPresets = ["Vivian", "Serena", "Uncle_Fu", "Dylan", "Eric", "Ryan", "Aiden", "Ono_Anna", "Sohee"];

function newestAcceptance() {
  if (!fs.existsSync(acceptanceRoot)) return null;
  const candidates = [];
  for (const name of fs.readdirSync(acceptanceRoot)) {
    const filePath = path.join(acceptanceRoot, name, "acceptance-audit.json");
    if (!fs.existsSync(filePath)) continue;
    const audit = readJson(filePath);
    candidates.push({ filePath, audit });
  }
  candidates.sort((a, b) => String(b.audit.imported_at).localeCompare(String(a.audit.imported_at)));
  return candidates[0] ?? null;
}

const voice = readJson(voicePath);
const stage = readJson(stagePath);
const authority = readJson(canaryAuthorityPath);
const acceptance = newestAcceptance();
const acceptancePass = acceptance?.audit?.state === "accepted_next_batch_allowed"
  && acceptance.audit.human_listening_approved === true
  && acceptance.audit.casting_approved === true
  && acceptance.audit.next_batch_allowed === true;

const presetCounts = Object.fromEntries(allowedPresets.map((preset) => [preset, 0]));
const castingRows = voice.profiles.map((profile) => {
  const preset = presetByNpc[profile.npc_id];
  if (!preset || !allowedPresets.includes(preset)) throw new Error(`missing preset candidate ${profile.npc_id}`);
  presetCounts[preset] += 1;
  return {
    profile_id: profile.profile_id,
    npc_id: profile.npc_id,
    display_name_ko: profile.display_name_ko,
    preset_voice_id: preset,
    voice_design_ko: profile.voice_design_ko,
    native_korean_preset: preset === "Sohee",
    language_fit_risk: preset === "Sohee" ? "low_candidate_only" : "requires_full_korean_listening",
    preset_reuse_count: 0,
    human_casting_approved: false,
    release_approved: false
  };
});
for (const row of castingRows) row.preset_reuse_count = presetCounts[row.preset_voice_id];

const castingByNpc = new Map(castingRows.map((row) => [row.npc_id, row]));
const canaryCompatibility = authority.generated.map((row) => ({
  anchor_id: row.anchor_id,
  npc_id: row.speaker_id,
  authority_preset: row.preset_voice_id,
  candidate_preset: castingByNpc.get(row.speaker_id)?.preset_voice_id ?? null,
  matches: castingByNpc.get(row.speaker_id)?.preset_voice_id === row.preset_voice_id
}));
if (!canaryCompatibility.every((row) => row.matches)) throw new Error("casting candidates drift from the six generated canary rows");

const anchorItems = voice.anchors.map((row) => ({
  item_type: "anchor",
  item_id: row.anchor_id,
  part_id: row.part_id,
  chapter_id: row.chapter_id,
  event_id: row.event_id,
  speaker_id: row.speaker_id,
  text: row.text,
  runtime_path: row.runtime_path,
  preset_voice_id: castingByNpc.get(row.speaker_id)?.preset_voice_id,
  generated: row.generated === true,
  human_listening_approved: row.human_listening_approved === true,
  casting_approved: row.casting_approved === true,
  release_approved: row.release_approved === true
}));
const sceneItems = stage.cues.filter((row) => row.asset_source === "supplemental_scene_line").map((row) => ({
  item_type: "supplemental_scene_voice",
  item_id: row.cue_id,
  part_id: row.part_id,
  chapter_id: row.chapter_id,
  event_id: row.event_id,
  speaker_id: row.speaker_id,
  text: row.text,
  runtime_path: row.runtime_path,
  preset_voice_id: castingByNpc.get(row.speaker_id)?.preset_voice_id,
  generated: row.generated === true,
  human_listening_approved: row.human_listening_approved === true,
  casting_approved: row.casting_approved === true,
  release_approved: row.release_approved === true
}));
const deliverables = [...anchorItems, ...sceneItems];
if (deliverables.length !== 66 || anchorItems.length !== 54 || sceneItems.length !== 12) throw new Error("66-WAV deliverable count drift");

const batches = [
  {
    batch_id: "B0_P4_CANARY_ACCEPTANCE",
    order: 0,
    mode: "existing_six_acceptance_only",
    item_ids: authority.generated.map((row) => row.anchor_id),
    generation_requested: false,
    gate_open: acceptancePass
  },
  {
    batch_id: "B1_P4_REMAINING_11",
    order: 1,
    mode: "versioned_non_overwrite_generation",
    item_ids: anchorItems.filter((row) => row.part_id === "P4" && !authority.generated.some((canary) => canary.anchor_id === row.item_id)).map((row) => row.item_id),
    generation_requested: false,
    gate_open: acceptancePass
  },
  {
    batch_id: "B2_P3_11",
    order: 2,
    mode: "versioned_non_overwrite_generation",
    item_ids: anchorItems.filter((row) => row.part_id === "P3").map((row) => row.item_id),
    generation_requested: false,
    gate_open: false
  },
  {
    batch_id: "B3_P2_24",
    order: 3,
    mode: "versioned_non_overwrite_generation",
    item_ids: deliverables.filter((row) => row.part_id === "P2").map((row) => row.item_id),
    generation_requested: false,
    gate_open: false
  },
  {
    batch_id: "B4_P1_14",
    order: 4,
    mode: "versioned_non_overwrite_generation",
    item_ids: anchorItems.filter((row) => row.part_id === "P1").map((row) => row.item_id),
    generation_requested: false,
    gate_open: false
  }
];
const expectedBatchCounts = [6, 11, 11, 24, 14];
if (!batches.every((batch, index) => batch.item_ids.length === expectedBatchCounts[index])) throw new Error("Voicebox batch count drift");

const casting = {
  schema: "donggrol.voicebox.casting_candidates.v1",
  generated_at: new Date().toISOString(),
  model_id: voice.tool_contract.model_id,
  model_revision: voice.tool_contract.model_revision,
  preset_count: allowedPresets.length,
  profile_count: castingRows.length,
  preset_counts: presetCounts,
  all_human_casting_approved: false,
  release_go_allowed: false,
  canary_compatibility: canaryCompatibility,
  rows: castingRows
};
const plan = {
  schema: "donggrol.apr028.voicebox_production_plan.v1",
  generated_at: new Date().toISOString(),
  state: acceptancePass ? "p4_next_batch_gate_open_not_started" : "failed_closed_real_p4_acceptance_required",
  model: {
    id: voice.tool_contract.model_id,
    revision: voice.tool_contract.model_revision,
    dtype: "float32",
    device: "cuda",
    fp16_allowed_on_gtx_1660_ti: false,
    cpu_or_1_7b_fallback_allowed: false
  },
  current_technical_files: deliverables.filter((row) => row.generated).length,
  counts: { total_wav_deliverables: 66, casting_anchors: 54, supplemental_scene_voice: 12, generated: deliverables.filter((row) => row.generated).length, remaining: deliverables.filter((row) => !row.generated).length },
  p4_acceptance: acceptance ? {
    path: path.relative(root, acceptance.filePath).replaceAll(path.sep, "/"),
    sha256: sha256(fs.readFileSync(acceptance.filePath)),
    state: acceptance.audit.state,
    next_batch_allowed: acceptancePass
  } : null,
  batches,
  deliverables,
  protected_state: { batch_started: false, human_listening_approved: false, release_go_allowed: false }
};

if (write) {
  fs.writeFileSync(castingPath, `${JSON.stringify(casting, null, 2)}\n`, "utf8");
  fs.writeFileSync(outputPath, `${JSON.stringify(plan, null, 2)}\n`, "utf8");
  fs.writeFileSync(outputPath.replace(/\.json$/u, ".md"), [
    "# APR-028 Voicebox Production Plan",
    "",
    `- state: ${plan.state}`,
    `- deliverables: ${plan.counts.total_wav_deliverables} (54 anchors + 12 P2 supplemental scene cues)`,
    `- generated: ${plan.counts.generated}/66`,
    `- remaining: ${plan.counts.remaining}/66`,
    `- candidate casting: ${casting.profile_count} roles / ${casting.preset_count} presets; human approval false`,
    "- batch order: P4 remaining 11 -> P3 11 -> P2 24 -> P1 14",
    "- release GO: false",
    "",
    ...batches.map((batch) => `- ${batch.batch_id}: ${batch.item_ids.length} items, gate_open=${batch.gate_open}, started=false`),
    ""
  ].join("\n"), "utf8");
}

console.log(`[voicebox-production-plan] state=${plan.state} generated=${plan.counts.generated}/66 remaining=${plan.counts.remaining} casting=24/9 write=${write}`);
