import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");
const mediaPath = path.join(root, "public", "runtime-content", "media-pack.json");
const overridePath = path.join(root, "packages", "app-runtime", "src", "assets", "runtimeArtOverrides.json");

const assets = [
  ["p4.wave12.ch17.sluice.background.v01", "background", "CH17",
    ["ch17_entry", "ch17_approach", "ch17_anchor", "ch17_field", "briefing_p4_ch17"],
    "p4_wave12_ch17_sluice_corridor_bg_v01.png"],
  ["p4.wave12.ch17.sluice_service.background.v01", "background", "CH17",
    ["ch17_queue", "ch17_broadcast", "ch17_scavenge", "ch17_prep"],
    "p4_wave12_ch17_sluice_service_bg_v01.png"],
  ["p4.wave12.ch17.sluice.result.v01", "ending", "CH17",
    ["ch17_result", "result_p4_ch17"],
    "p4_wave12_ch17_sluice_result_card_v01.png"],
  ["p4.wave12.ch17.sluice_breaker.threat.v01", "threat", "CH17",
    ["ch17_boss", "boss_sluice_breaker"],
    "p4_wave12_ch17_sluice_breaker_threat_v01.png"],
  ["p4.wave12.ch18.salt_station.background.v01", "background", "CH18",
    ["ch18_entry", "ch18_approach", "ch18_anchor", "ch18_field", "briefing_p4_ch18"],
    "p4_wave12_ch18_salt_station_bg_v01.png"],
  ["p4.wave12.ch18.hearing_mezzanine.background.v01", "background", "CH18",
    ["ch18_queue", "ch18_broadcast", "ch18_scavenge", "ch18_prep", "ch18_vote"],
    "p4_wave12_ch18_hearing_mezzanine_bg_v01.png"],
  ["p4.wave12.ch18.nam_suryeon.portrait.v01", "portrait", "CH18",
    ["portrait_nam_suryeon"],
    "p4_wave12_nam_suryeon_ch18_portrait_v01.png"],
  ["p4.wave12.ch18.hearing.result.v01", "ending", "CH18",
    ["ch18_result", "result_p4_ch18"],
    "p4_wave12_ch18_hearing_result_card_v01.png"],
  ["p4.wave12.ch19.outpost.background.v01", "background", "CH19",
    ["ch19_entry", "ch19_approach", "ch19_anchor", "ch19_field", "briefing_p4_ch19"],
    "p4_wave12_ch19_east_sea_outpost_bg_v01.png"],
  ["p4.wave12.ch19.verdict_archive.background.v01", "background", "CH19",
    ["ch19_queue", "ch19_broadcast", "ch19_scavenge", "ch19_prep", "ch19_verdict_draft"],
    "p4_wave12_ch19_verdict_archive_bg_v01.png"],
  ["p4.wave12.ch19.kim_ara.portrait.v01", "portrait", "CH19",
    ["portrait_kim_ara"],
    "p4_wave12_kim_ara_ch19_portrait_v01.png"],
  ["p4.wave12.ch19.verdict_lock.result.v01", "ending", "CH19",
    ["ch19_result", "result_p4_ch19"],
    "p4_wave12_ch19_verdict_lock_result_card_v01.png"],
  ["p4.wave12.ch20.gate_core.background.v01", "background", "CH20",
    ["ch20_entry", "ch20_approach", "ch20_anchor", "ch20_field", "briefing_p4_ch20"],
    "p4_wave12_ch20_dokdo_gate_core_bg_v01.png"],
  ["p4.wave12.ch20.verdict_chamber.background.v01", "background", "CH20",
    ["ch20_queue", "ch20_broadcast", "ch20_scavenge", "ch20_prep", "ch20_verdict"],
    "p4_wave12_ch20_verdict_chamber_bg_v01.png"],
  ["p4.wave12.ch20.yoon_haein.portrait.v01", "portrait", "CH20",
    ["portrait_yoon_haein"],
    "p4_wave12_yoon_haein_ch20_portrait_v01.png"],
  ["p4.wave12.ch20.five_verdict.result.v01", "ending", "CH20",
    ["ch20_result", "result_p4_ch20"],
    "p4_wave12_ch20_five_verdict_result_card_v01.png"]
];

function pngSize(buffer) {
  if (buffer.length < 24 || buffer.toString("ascii", 1, 4) !== "PNG") {
    throw new Error("Expected PNG image");
  }
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

function descriptor(filename) {
  const absolute = path.join(root, "public", "generated", "images", filename);
  if (!fs.existsSync(absolute)) throw new Error(`Missing generated image: ${absolute}`);
  const data = fs.readFileSync(absolute);
  const { width, height } = pngSize(data);
  return {
    source_path: `public/generated/images/${filename}`,
    runtime_src: `/generated/images/${filename}`,
    sha256: crypto.createHash("sha256").update(data).digest("hex"),
    bytes: data.byteLength,
    width,
    height,
    format: "png"
  };
}

const media = JSON.parse(fs.readFileSync(mediaPath, "utf8"));
const overrides = JSON.parse(fs.readFileSync(overridePath, "utf8"));
const candidateAssets = assets.map(([logical_id, kind, chapter_id, runtime_targets, filename]) => {
  const file = descriptor(filename);
  return {
    logical_id,
    kind,
    part_id: "P4",
    chapter_id,
    runtime_targets,
    source_path: file.source_path,
    sha256: file.sha256,
    bytes: file.bytes,
    width: file.width,
    height: file.height,
    format: file.format,
    technical_review: "passed",
    human_visual_approval: false,
    runtime_override_bound: true,
    review_state: "candidate_unreviewed",
    fallback_policy: "runtime-fallback",
    fallback_until: "human-accepted"
  };
});
const candidateMappings = assets.map(([, , chapter_id, runtime_art_keys, filename]) => ({
  chapter_id,
  runtime_art_keys,
  src: `/generated/images/${filename}`
}));

const nextMedia = {
  ...media,
  pack_id: "wave12-core-media",
  version: 2,
  generated_at: "2026-07-29T00:00:00.000Z",
  release_ready: false,
  assets: [
    ...(media.assets ?? []).filter((asset) => !String(asset.logical_id).startsWith("p4.wave12.")),
    ...candidateAssets
  ]
};
const nextOverrides = {
  ...overrides,
  mappings: [
    ...(overrides.mappings ?? []).filter((mapping) => !String(mapping.src).startsWith("/generated/images/p4_wave12_")),
    ...candidateMappings
  ]
};

const writes = [
  [mediaPath, nextMedia],
  [overridePath, nextOverrides]
];
const changed = [];
for (const [filePath, value] of writes) {
  const next = `${JSON.stringify(value, null, 2)}\n`;
  if (fs.readFileSync(filePath, "utf8") !== next) {
    changed.push(path.relative(root, filePath).replaceAll(path.sep, "/"));
    if (!checkOnly) fs.writeFileSync(filePath, next, "utf8");
  }
}

console.log(JSON.stringify({
  schema: "donggrol.wave12.p4_image_runtime_hardener.v1",
  pass: checkOnly ? changed.length === 0 : true,
  check_only: checkOnly,
  changed,
  candidate_count: candidateAssets.length,
  candidate_bytes: candidateAssets.reduce((sum, asset) => sum + asset.bytes, 0),
  human_visual_approval: false,
  release_ready: false
}, null, 2));
process.exit(checkOnly && changed.length > 0 ? 1 : 0);
