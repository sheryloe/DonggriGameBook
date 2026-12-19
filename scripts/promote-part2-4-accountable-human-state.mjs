import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { currentAcceptedEvidenceAudit } from "./part2-4-accountable-evidence-v2.mjs";

const root = process.cwd();
const paths = {
  audio: path.join(root, "public", "runtime-content", "part2-4-audio-manifest.json"),
  voice: path.join(root, "public", "runtime-content", "voice-profiles.json"),
  music: path.join(root, "public", "runtime-content", "music-making.json"),
  visual: path.join(root, "docs", "ops", "PART1_4_VISUAL_QUALITY_WORKBENCH.json"),
  media: path.join(root, "public", "runtime-content", "media-pack.json")
};

function parseArgs(argv) {
  const args = { attempt: null, confirm: false, apply: false, selfTest: false };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (token === "--attempt") args.attempt = path.resolve(root, argv[++index] ?? "");
    else if (token === "--confirm-human-state") args.confirm = true;
    else if (token === "--apply") args.apply = true;
    else if (token === "--self-test") args.selfTest = true;
    else throw new Error(`Unknown argument: ${token}`);
  }
  return args;
}

function sha256(bytes) {
  return crypto.createHash("sha256").update(bytes).digest("hex");
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function applyState(data, manifests) {
  const audioRows = data.lanes.audio_listening.rows;
  const audioById = new Map(audioRows.map((row) => [row.asset_id, row]));
  let audioUpdated = 0;
  for (const channel of ["bgm", "sfx", "voice", "scene_voice"]) {
    for (const row of manifests.audio[channel] ?? []) {
      const evidence = audioById.get(row.asset_id);
      if (!evidence) continue;
      row.human_listening_approved = evidence.decision === "accept" && evidence.critical_defect === false;
      if (["voice", "scene_voice"].includes(channel)) row.casting_approved = evidence.casting_decision === "accept";
      row.release_approved = false;
      audioUpdated += 1;
    }
  }
  manifests.audio.human_listening_approved = false;
  manifests.audio.voice_casting_approved = false;
  manifests.audio.release_go_allowed = false;

  let voiceUpdated = 0;
  for (const anchor of manifests.voice.anchors ?? []) {
    const evidence = audioById.get(anchor.asset_id ?? anchor.anchor_id);
    if (!evidence || evidence.channel !== "voice") continue;
    anchor.human_listening_approved = evidence.decision === "accept" && evidence.critical_defect === false;
    anchor.casting_approved = evidence.casting_decision === "accept";
    anchor.release_approved = false;
    voiceUpdated += 1;
  }
  manifests.voice.human_listening_approved = manifests.voice.anchors.every((row) => row.human_listening_approved === true);
  manifests.voice.casting_approved = manifests.voice.anchors.every((row) => row.casting_approved === true);
  manifests.voice.release_approved = false;

  const musicRows = manifests.music.cues ?? manifests.music.tracks ?? [];
  let musicUpdated = 0;
  for (const cue of musicRows) {
    const evidence = audioById.get(cue.asset_id ?? cue.cue_id);
    if (!evidence || evidence.channel !== "bgm") continue;
    cue.human_listening_approved = evidence.decision === "accept" && evidence.critical_defect === false;
    cue.release_approved = false;
    musicUpdated += 1;
  }
  manifests.music.human_listening_approved = musicRows.every((row) => row.human_listening_approved === true);
  manifests.music.release_approved = false;
  manifests.music.release_go_allowed = false;

  const visualById = new Map(data.lanes.visual_review.rows.map((row) => [row.review_id, row]));
  const approvedFiles = new Map();
  let visualUpdated = 0;
  for (const row of manifests.visual.items ?? []) {
    const evidence = visualById.get(row.review_id);
    if (!evidence) continue;
    const approved = ["approve", "inherited_approve"].includes(evidence.decision)
      && evidence.expected_sha256 === row.sha256;
    row.human_visual_quality_proven = approved;
    row.review_state = approved ? "human_accepted" : "human_rejected";
    row.release_go_allowed = false;
    approvedFiles.set(`${row.resolved_file}|${row.sha256}`, approved);
    visualUpdated += 1;
  }
  let mediaUpdated = 0;
  for (const asset of manifests.media.assets ?? []) {
    const key = `${asset.source_path}|${asset.sha256}`;
    if (!approvedFiles.has(key)) continue;
    asset.human_visual_approval = approvedFiles.get(key) === true;
    asset.review_state = asset.human_visual_approval ? "human_accepted" : "human_rejected";
    mediaUpdated += 1;
  }
  manifests.media.release_go_allowed = false;
  return { audio: audioUpdated, voice: voiceUpdated, music: musicUpdated, visual: visualUpdated, media: mediaUpdated };
}

function selfTest() {
  const data = {
    lanes: {
      audio_listening: { rows: [
        { asset_id: "v", channel: "voice", decision: "accept", critical_defect: false, casting_decision: "accept" },
        { asset_id: "b", channel: "bgm", decision: "accept", critical_defect: false, casting_decision: "not_applicable" }
      ] },
      visual_review: { rows: [{ review_id: "r", expected_sha256: "a".repeat(64), decision: "approve" }] }
    }
  };
  const manifests = {
    audio: { bgm: [{ asset_id: "b", release_approved: true }], sfx: [], voice: [{ asset_id: "v", release_approved: true }], scene_voice: [], release_go_allowed: true },
    voice: { anchors: [{ anchor_id: "v", release_approved: true }], release_approved: true },
    music: { cues: [{ asset_id: "b", release_approved: true }], release_approved: true, release_go_allowed: true },
    visual: { items: [{ review_id: "r", resolved_file: "public/x.png", sha256: "a".repeat(64), release_go_allowed: true }] },
    media: { assets: [{ source_path: "public/x.png", sha256: "a".repeat(64), human_visual_approval: false }], release_go_allowed: true }
  };
  const counts = applyState(data, manifests);
  const pass = counts.audio === 2 && counts.voice === 1 && counts.music === 1 && counts.visual === 1 && counts.media === 1
    && manifests.audio.voice[0].human_listening_approved === true
    && manifests.audio.voice[0].casting_approved === true
    && manifests.voice.anchors[0].human_listening_approved === true
    && manifests.media.assets[0].human_visual_approval === true
    && manifests.audio.release_go_allowed === false
    && manifests.voice.release_approved === false
    && manifests.music.release_go_allowed === false
    && manifests.visual.items[0].release_go_allowed === false
    && manifests.media.release_go_allowed === false;
  console.log(`[accountable-human-state] self-test pass=${pass} listening=true release=false`);
  if (!pass) process.exit(1);
}

const args = parseArgs(process.argv.slice(2));
if (args.selfTest) {
  selfTest();
  process.exit(0);
}
if (!args.attempt || !args.confirm || !args.apply) throw new Error("--attempt, --confirm-human-state, and --apply are required");
const auditPath = fs.statSync(args.attempt).isDirectory() ? path.join(args.attempt, "audit.json") : args.attempt;
const audit = readJson(auditPath);
if (audit.record_valid !== true || audit.quality_pass !== true || audit.accepted_for_downstream_review !== true || audit.release_go_allowed !== false) {
  throw new Error("Only an accepted accountable evidence v2 audit can promote human state");
}
const current = currentAcceptedEvidenceAudit(root, audit.part_id);
if (!current || path.resolve(current.auditPath) !== path.resolve(auditPath)) throw new Error("Attempt is not the current source-bound accepted authority");
const exportPath = path.join(path.dirname(auditPath), "operator-export.json");
const exportBytes = fs.readFileSync(exportPath);
if (sha256(exportBytes) !== audit.input_sha256) throw new Error("Operator export hash mismatch");
const data = JSON.parse(exportBytes.toString("utf8").replace(/^\uFEFF/u, ""));
const manifests = Object.fromEntries(Object.entries(paths).map(([key, filePath]) => [key, readJson(filePath)]));
const before = Object.fromEntries(Object.entries(paths).map(([key, filePath]) => [key, sha256(fs.readFileSync(filePath))]));
const counts = applyState(data, manifests);
for (const [key, filePath] of Object.entries(paths)) fs.writeFileSync(filePath, `${JSON.stringify(manifests[key], null, 2)}\n`, "utf8");
const after = Object.fromEntries(Object.entries(paths).map(([key, filePath]) => [key, sha256(fs.readFileSync(filePath))]));
const promotion = {
  schema: "donggrol.part_human_state_promotion.v1",
  generated_at: new Date().toISOString(),
  part_id: audit.part_id,
  source_attempt: path.relative(root, auditPath).replaceAll(path.sep, "/"),
  counts,
  before_sha256: before,
  after_sha256: after,
  human_listening_and_visual_state_applied: true,
  release_approval_applied: false,
  score_recomputed: false,
  bundle_allowed: false,
  release_go_allowed: false
};
const promotionPath = path.join(path.dirname(auditPath), "promotion-audit.json");
fs.writeFileSync(promotionPath, `${JSON.stringify(promotion, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
console.log(`[accountable-human-state] part=${audit.part_id} audio=${counts.audio} visual=${counts.visual} releaseGo=false`);
