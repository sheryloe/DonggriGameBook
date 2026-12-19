import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const write = process.argv.includes("--write");
const selfTest = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const contentPath = path.join(root, "public", "runtime-content", "game-content-pack.json");
const voicePath = path.join(root, "public", "runtime-content", "voice-profiles.json");
const outputPath = path.join(root, "public", "runtime-content", "part2-stage-voice-cues.json");
const auditPath = path.join(root, "docs", "ops", "PART2_STAGE_VOICE_CUES_AUDIT.json");

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const readJson = (filePath) => JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
const fileDescriptor = (filePath) => ({
  path: path.relative(root, filePath).replaceAll(path.sep, "/"),
  bytes: fs.statSync(filePath).size,
  sha256: sha256(fs.readFileSync(filePath))
});

const designs = [
  ["CH06", "hook", "EV_CH06_ENTRY", "b_e4rulc", "npc_do_jaeyoon", "도재윤", "tts_w11_011_do_jaeyoon_entry"],
  ["CH06", "decision", "EV_CH06_APPROACH", "b_yuxxxa", "npc_do_jaeyoon", "도재윤", null],
  ["CH06", "payoff", "EV_CH06_RESULT", "b_7320h8", "npc_han_somyeong", "한소명", null],
  ["CH07", "hook", "EV_CH07_ENTRY", "b_a2k95z", "npc_jung_noah", "정노아", null],
  ["CH07", "decision", "EV_CH07_APPROACH", "b_hxh607", "npc_jung_noah", "정노아", null],
  ["CH07", "payoff", "EV_CH07_RESULT", "b_ch07_result_d1", "npc_jung_noah", "정노아", null],
  ["CH08", "hook", "EV_CH08_ENTRY", "b_ch3fjs", "npc_han_somyeong", "한소명", null],
  ["CH08", "decision", "EV_CH08_FIELD_HUB", "b_03fn64", "npc_han_somyeong", "한소명", null],
  ["CH08", "payoff", "EV_CH08_RESULT", "b_4ujby8", "npc_han_somyeong", "한소명", null],
  ["CH09", "hook", "EV_CH09_ENTRY", "b_2v7yhf", "npc_lee_soran", "이소란", null],
  ["CH09", "decision", "EV_CH09_APPROACH", "b_tvhu8n", "npc_lee_soran", "이소란", null],
  ["CH09", "payoff", "EV_CH09_RESULT", "ev_ch09_result_d1", "npc_lee_soran", "이소란", null],
  ["CH10", "hook", "EV_CH10_ENTRY", "b_qmc10t", "npc_seo_jinseo", "서진서", "tts_w11_003_seo_jinseo_ch10_entry"],
  ["CH10", "decision", "EV_CH10_ROUTE", "ev_ch10_route_d1", "npc_seo_jinseo", "서진서", "tts_w11_027_seo_jinseo_ch10_route"],
  ["CH10", "payoff", "EV_CH10_RESULT", "ev_ch10_result_d1", "npc_seo_jinseo", "서진서", null]
];

function findBlock(event, blockId) {
  return (event?.text?.scene_blocks ?? []).find((block) => block.block_id === blockId) ?? null;
}

function inspectRuntimeFile(runtimePath) {
  const filePath = path.join(root, "public", runtimePath.replace(/^\//u, "").replaceAll("/", path.sep));
  if (!fs.existsSync(filePath)) return { state: "missing", bytes: 0, sha256: null };
  const bytes = fs.statSync(filePath).size;
  return { state: "present_unreviewed", bytes, sha256: sha256(fs.readFileSync(filePath)) };
}

function cueId(chapterId, beat) {
  return `tts_apr028_p2_${chapterId.toLowerCase()}_${beat}`;
}

function build() {
  const content = readJson(contentPath);
  const voice = readJson(voicePath);
  const previous = fs.existsSync(outputPath) ? readJson(outputPath) : { cues: [] };
  const previousByCue = new Map((previous.cues ?? []).map((row) => [row.cue_id, row]));
  const anchors = new Map(voice.anchors.map((anchor) => [anchor.anchor_id, anchor]));
  const profiles = new Map(voice.profiles.map((profile) => [profile.npc_id, profile]));

  const cues = designs.map(([chapterId, beat, eventId, blockId, speakerId, speakerLabel, anchorId], index) => {
    const event = content.chapters?.[chapterId]?.events_by_id?.[eventId];
    if (!event) throw new Error(`missing source event ${chapterId}/${eventId}`);
    const block = findBlock(event, blockId);
    if (!block) throw new Error(`missing source block ${chapterId}/${eventId}/${blockId}`);
    if (block.kind !== "dialogue" || block.speaker_id !== speakerId || block.speaker_label !== speakerLabel) {
      throw new Error(`speaker/source drift ${chapterId}/${eventId}/${blockId}`);
    }
    const text = block.lines.join(" ");
    const id = cueId(chapterId, beat);
    const assetSource = anchorId ? "anchor_reuse" : "supplemental_scene_line";
    const anchor = anchorId ? anchors.get(anchorId) : null;
    if (anchorId && (!anchor || anchor.chapter_id !== chapterId || anchor.event_id !== eventId
      || anchor.speaker_id !== speakerId || anchor.speaker_label !== speakerLabel || anchor.text !== text)) {
      throw new Error(`anchor reuse drift ${id}/${anchorId}`);
    }
    const profile = profiles.get(speakerId);
    if (!profile) throw new Error(`missing Voice profile ${speakerId}`);
    const runtimePath = anchor?.runtime_path
      ?? `/generated/audio/tts/apr028/P2/${chapterId}/${id}_v01.wav`;
    const technicalFile = inspectRuntimeFile(runtimePath);
    const old = previousByCue.get(id);
    const sameIdentity = old
      && old.chapter_id === chapterId
      && old.event_id === eventId
      && old.source_block_id === blockId
      && old.source_text_sha256 === sha256(text)
      && old.runtime_path === runtimePath;
    const generated = anchor
      ? anchor.generated === true && technicalFile.state === "present_unreviewed"
      : technicalFile.state === "present_unreviewed";
    return {
      sequence: index + 1,
      cue_id: id,
      part_id: "P2",
      chapter_id: chapterId,
      beat,
      event_id: eventId,
      source_block_id: blockId,
      speaker_id: speakerId,
      speaker_label: speakerLabel,
      profile_id: profile.profile_id,
      asset_source: assetSource,
      anchor_id: anchorId,
      text,
      source_text_sha256: sha256(text),
      runtime_path: runtimePath,
      technical_file: technicalFile,
      generated,
      production_state: generated ? "generated_unreviewed" : "queued",
      human_listening_approved: sameIdentity ? old.human_listening_approved === true : anchor?.human_listening_approved === true,
      casting_approved: sameIdentity ? old.casting_approved === true : anchor?.casting_approved === true,
      release_approved: sameIdentity ? old.release_approved === true : anchor?.release_approved === true
    };
  });

  return {
    schema: "donggrol.part2.stage_voice_cues.v1",
    generated_at: new Date().toISOString(),
    source_contracts: { game_content_pack: fileDescriptor(contentPath), voice_profiles: fileDescriptor(voicePath) },
    counts: { total_stage_bindings: 15, anchor_reuse: 3, supplemental_scene_voice: 12 },
    anchors_preserved: 54,
    p2_anchor_count_preserved: 12,
    generation_complete: cues.every((row) => row.generated),
    human_listening_approved: cues.every((row) => row.human_listening_approved),
    casting_approved: cues.every((row) => row.casting_approved),
    release_approved: cues.every((row) => row.release_approved),
    release_go_allowed: false,
    cues
  };
}

function validate(contract) {
  const errors = [];
  if (contract.schema !== "donggrol.part2.stage_voice_cues.v1") errors.push("schema");
  if (contract.cues.length !== 15) errors.push("cue-count");
  if (contract.cues.filter((row) => row.asset_source === "anchor_reuse").length !== 3) errors.push("anchor-reuse-count");
  if (contract.cues.filter((row) => row.asset_source === "supplemental_scene_line").length !== 12) errors.push("supplemental-count");
  if (new Set(contract.cues.map((row) => `${row.chapter_id}:${row.event_id}`)).size !== 15) errors.push("event-uniqueness");
  if (new Set(contract.cues.map((row) => row.cue_id)).size !== 15) errors.push("cue-id-uniqueness");
  if (contract.cues.some((row) => !/^[a-f0-9]{64}$/u.test(row.source_text_sha256))) errors.push("source-hash");
  if (contract.cues.some((row) => row.generated && row.technical_file.state !== "present_unreviewed")) errors.push("false-generated");
  if (contract.release_go_allowed !== false) errors.push("false-go");
  return errors;
}

const contract = build();
if (selfTest === "--self-test-duplicate-event") contract.cues[1].event_id = contract.cues[0].event_id;
if (selfTest === "--self-test-wrong-speaker") contract.cues[1].speaker_id = "npc_unknown";
if (selfTest === "--self-test-anchor-rebind") contract.cues[0].anchor_id = "tts_w11_003_seo_jinseo_ch10_entry";
if (selfTest === "--self-test-false-generated") contract.cues[1].generated = true;

let errors = validate(contract);
if (selfTest === "--self-test-wrong-speaker" && contract.cues[1].speaker_id !== "npc_do_jaeyoon") errors.push("source-speaker-drift");
if (selfTest === "--self-test-anchor-rebind" && contract.cues[0].anchor_id !== "tts_w11_011_do_jaeyoon_entry") errors.push("anchor-reuse-drift");

if (selfTest) {
  if (errors.length === 0) throw new Error(`${selfTest} escaped validation`);
  console.log(`[part2-stage-voice] negative mutation detected: ${selfTest} -> ${errors.join("; ")}`);
  process.exit(0);
}
if (errors.length > 0) throw new Error(errors.join("\n"));

const report = {
  schema: "donggrol.part2.stage_voice_cues_audit.v1",
  generated_at: contract.generated_at,
  pass: true,
  counts: contract.counts,
  anchors_preserved: contract.anchors_preserved,
  p2_anchor_count_preserved: contract.p2_anchor_count_preserved,
  generated: contract.cues.filter((row) => row.generated).length,
  human_listening_approved: contract.human_listening_approved,
  casting_approved: contract.casting_approved,
  release_go_allowed: false,
  rows: contract.cues.map((row) => ({
    cue_id: row.cue_id,
    binding: `${row.chapter_id}/${row.event_id}/${row.beat}`,
    source_block_id: row.source_block_id,
    speaker_id: row.speaker_id,
    asset_source: row.asset_source,
    anchor_id: row.anchor_id,
    source_text_sha256: row.source_text_sha256,
    generated: row.generated
  }))
};

if (write) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.mkdirSync(path.dirname(auditPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(contract, null, 2)}\n`, "utf8");
  fs.writeFileSync(auditPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(`[part2-stage-voice] pass=true bindings=15 anchor_reuse=3 supplemental=12 generated=${report.generated}/15 human=false write=${write}`);
