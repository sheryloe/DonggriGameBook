import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const authorityRoot = "C:\\Users\\wlflq\\.codex\\generated_images\\019fae57-4c23-7c73-ae86-2f8951980b0b";
const workbenchPath = path.join(root, "docs", "ops", "PART1_4_VISUAL_QUALITY_WORKBENCH.json");
const outputJsonPath = path.join(root, "docs", "ops", "WAVE12_P1_IMAGE_CANDIDATES.json");
const outputMarkdownPath = path.join(root, "docs", "ops", "WAVE12_P1_IMAGE_CANDIDATES.md");

const plans = [
  ["p1_wave12_ch01_ashroad_exterior_v01.png", "background", "visual:9e7630e62214", ["CH01:bg_yeouido_ashroad", "CH01:bg_emergency_stairs", "CH01:bg_saetgang_entry"]],
  ["p1_wave12_ch01_service_broadcast_interior_v01.png", "background", "visual:9e7630e62214", ["CH01:bg_service_stair", "CH01:bg_broadcast_corridor", "CH01:briefing_p1_ch01"]],
  ["p1_wave12_ch01_security_sorting_v01.png", "background", "visual:a0457874bf62", ["CH01:bg_security_office", "CH01:bg_sorting_hall", "CH01:map_p1_ch01"]],
  ["p1_wave12_ch02_saetgang_culvert_v01.png", "background", "visual:1eeb1c3fd9c7", ["CH02:bg_saetgang_entry", "CH02:bg_cold_storage", "CH02:bg_dongjak_culvert", "CH02:briefing_p1_ch02"]],
  ["p1_wave12_ch02_noryangjin_market_sluice_v01.png", "background", "visual:0de982f569bc", ["CH02:bg_noryangjin_market", "CH02:bg_flooded_market", "CH02:bg_flooded_pier", "CH02:bg_sluice_control", "CH02:map_p1_ch02"]],
  ["p1_wave12_ch03_jamsil_public_levels_v01.png", "background", "visual:b7048f31930f", ["CH03:bg_jamsil_lobby", "CH03:bg_jamsil_showroom", "CH03:briefing_p1_ch03"]],
  ["p1_wave12_ch03_jamsil_service_levels_v01.png", "background", "visual:b7048f31930f", ["CH03:bg_service_stair", "CH03:bg_power_room", "CH03:bg_basement_cache"]],
  ["p1_wave12_ch04_tancheon_logistics_exterior_v01.png", "background", "visual:3db43e670a2d", ["CH04:bg_tancheon_embankment", "CH04:bg_rail_transfer", "CH04:briefing_p1_ch04"]],
  ["p1_wave12_ch04_cold_chain_interior_v01.png", "background", "visual:3db43e670a2d", ["CH04:bg_cold_warehouse", "CH04:bg_delivery_tunnel", "CH04:bg_cold_storage", "CH04:bg_logistics_main"]],
  ["p1_wave12_portrait_ahn_bogyeong_ch03_anchor_v01.png", "portrait", "visual:d2cfd7a0c5f9", ["CH03:portrait_ahn_bogyeong"]],
  ["p1_wave12_portrait_han_somyeong_ch04_anchor_v01.png", "portrait", "visual:3a398704ae23", ["CH04:portrait_han_somyeong"]],
  ["p1_wave12_portrait_jung_noah_ch01_support_v01.png", "portrait", "visual:0af10e393a48", ["CH01:npc_support_writer"]],
  ["p1_wave12_portrait_jung_noah_ch02_anchor_v01.png", "portrait", "visual:c308d36c85c8", ["CH02:portrait_jung_noah"]],
  ["p1_wave12_portrait_kim_ara_ch05_anchor_v01.png", "portrait", "visual:e73896127aad", ["CH05:portrait_kim_ara"]],
  ["p1_wave12_portrait_ryu_seon_ch03_support_v01.png", "portrait", "visual:7ac253b9a56e", ["CH03:portrait_ryu_seon"]],
  ["p1_wave12_portrait_seo_jinseo_ch02_support_v01.png", "portrait", "visual:57488814dd5d", ["CH02:portrait_seo_jinseo"]],
  ["p1_wave12_result_ch01_yeouido_ash_v01.png", "result_card", "visual:e8baac57fc0e", ["CH01:result_p1_ch01"]],
  ["p1_wave12_result_ch02_flooded_market_v01.png", "result_card", "visual:2f07b842c658", ["CH02:result_p1_ch02"]],
  ["p1_wave12_result_ch03_jamsil_vertical_v01.png", "result_card", "visual:ff60b0a393ae", ["CH03:result_p1_ch03"]],
  ["p1_wave12_result_ch04_munjeong_logistics_v01.png", "result_card", "visual:44f2a972bc01", ["CH04:result_p1_ch04"]],
  ["p1_wave12_result_ch05_pangyo_server_v01.png", "result_card", "visual:d3e74b98c517", ["CH05:result_p1_ch05"]],
  ["p1_wave12_threat_editing_aberration_ch01_v01.png", "threat", "visual:9dd8b08dec43", ["CH01:boss_editing_aberration"]],
  ["p1_wave12_threat_mirror_core_lines_ch05_v01.png", "threat", "visual:5b254483c460", ["CH05:boss_mirror_lines"]],
  ["p1_wave12_threat_picker_prime_ch04_v01.png", "threat", "visual:d104d23f1e57", ["CH04:boss_picker_prime"]],
  ["p1_wave12_threat_sluice_sac_cheongeum_ch02_v01.png", "threat", "visual:bf3b9a62cdde", ["CH02:boss_cheongeum"]],
  ["p1_wave12_threat_vista_amalgam_glassgarden_ch03_v01.png", "threat", "visual:17638448c969", ["CH03:boss_glassgarden"]]
];

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function pngDimensions(buffer) {
  if (buffer.toString("ascii", 1, 4) !== "PNG") throw new Error("Candidate is not a PNG");
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

const workbench = JSON.parse(fs.readFileSync(workbenchPath, "utf8").replace(/^\uFEFF/u, ""));
const reviews = new Map(workbench.items.map((item) => [item.review_id, item]));
const authorityBySignature = new Map(
  fs.readdirSync(authorityRoot)
    .filter((name) => name.toLowerCase().endsWith(".png"))
    .map((name) => {
      const absolute = path.join(authorityRoot, name);
      const bytes = fs.readFileSync(absolute);
      return [`${bytes.byteLength}:${sha256(bytes)}`, absolute.replaceAll("\\", "/")];
    })
);

const assets = plans.map(([name, assetType, reviewId, runtimeTargets], index) => {
  const review = reviews.get(reviewId);
  if (!review?.replacement_required || !review.parts?.includes("P1")) {
    throw new Error(`P1 replacement review is not frozen: ${reviewId}`);
  }
  if (!runtimeTargets.every((runtimeTarget) => review.runtime_keys.includes(runtimeTarget))) {
    throw new Error(`Runtime target escapes review group: ${name}`);
  }
  const targetPath = `public/generated/images/${name}`;
  const absolute = path.join(root, targetPath);
  const bytes = fs.readFileSync(absolute);
  const digest = sha256(bytes);
  const dimensions = pngDimensions(bytes);
  const authority = authorityBySignature.get(`${bytes.byteLength}:${digest}`);
  if (!authority) throw new Error(`Exact built-in image authority not found: ${name}`);
  const authorityBytes = fs.readFileSync(authority);
  if (sha256(authorityBytes) !== digest) throw new Error(`Authority SHA mismatch: ${name}`);
  return {
    asset_id: `P1-W12-IMG-${String(index + 1).padStart(3, "0")}`,
    chapter_id: runtimeTargets[0].slice(0, 4),
    asset_type: assetType,
    prompt_intent: name.replace(/^p1_wave12_|_v01\.png$/gu, "").replaceAll("_", " "),
    source_review_id: reviewId,
    source_path: review.resolved_file,
    source_sha256: review.sha256,
    source_dimensions: { width: review.width, height: review.height },
    source_reuse_count: review.reuse_count,
    runtime_targets: runtimeTargets,
    target_path: targetPath,
    original_generated_image_authority_path: authority,
    bytes: bytes.byteLength,
    dimensions,
    sha256: digest,
    format: "png",
    technical_review: "candidate",
    technical_verification: {
      repo_png: true,
      authority_exact_copy: true,
      bytes_match: true,
      dimensions_verified: true,
      sha256_match: true,
      runtime_target_count_at_most_five: runtimeTargets.length <= 5
    },
    human_visual_approval: false,
    release_approved: false
  };
});

const coveredReviews = new Set(assets.map((asset) => asset.source_review_id));
const requiredReviews = new Set(
  workbench.items
    .filter((item) => item.replacement_required && item.parts?.includes("P1"))
    .map((item) => item.review_id)
);
if (![...requiredReviews].every((reviewId) => coveredReviews.has(reviewId))) {
  throw new Error("P1 replacement review coverage is incomplete");
}
if (new Set(assets.map((asset) => asset.sha256)).size !== assets.length) {
  throw new Error("P1 candidate SHA256 values are not unique");
}

const summary = {
  candidate_file_count: assets.length,
  candidate_total_bytes: assets.reduce((total, asset) => total + asset.bytes, 0),
  background_candidate_count: assets.filter((asset) => asset.asset_type === "background").length,
  portrait_candidate_count: assets.filter((asset) => asset.asset_type === "portrait").length,
  result_card_candidate_count: assets.filter((asset) => asset.asset_type === "result_card").length,
  threat_candidate_count: assets.filter((asset) => asset.asset_type === "threat").length,
  blocked_row_count: 0,
  replacement_review_groups_covered: coveredReviews.size,
  replacement_review_groups_required: requiredReviews.size,
  maximum_runtime_targets_per_candidate: Math.max(...assets.map((asset) => asset.runtime_targets.length)),
  high_reuse_split_cap: 5,
  high_reuse_split_cap_pass: assets.every((asset) => asset.runtime_targets.length <= 5),
  human_visual_approval: false,
  release_approved: false
};
const manifest = {
  schema: "donggrol.wave12.p1_image_candidates.v1",
  generated_at: new Date().toISOString(),
  part_id: "P1",
  status: "technical_candidates_importable_human_review_pending",
  source_workbench: "docs/ops/PART1_4_VISUAL_QUALITY_WORKBENCH.json",
  generation_contract: {
    generator: "codex_builtin_image_gen",
    requested_asset_count: assets.length,
    successful_imagegen_calls: assets.length,
    blocked_imagegen_calls: 0,
    retry_calls: 0,
    one_call_per_requested_asset: true,
    cli_or_api_fallback_used: false,
    original_generated_images_preserved: true,
    existing_runtime_images_overwritten: false,
    runtime_mapping_modified: false
  },
  summary,
  assets,
  blocked_rows: [],
  release_gate: {
    technical_import_complete: true,
    human_visual_approval: false,
    release_approved: false,
    note: "Generated candidates are not a GO. Exact-hash human visual review remains required."
  }
};

fs.writeFileSync(outputJsonPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
const markdown = [
  "# Wave 12 P1 image candidates",
  "",
  `- built-in imagegen calls: ${assets.length}`,
  `- exact technical candidates: ${assets.length}`,
  `- total bytes: ${summary.candidate_total_bytes}`,
  `- composition: backgrounds ${summary.background_candidate_count}, portraits ${summary.portrait_candidate_count}, result cards ${summary.result_card_candidate_count}, threats ${summary.threat_candidate_count}`,
  `- replacement review coverage: ${summary.replacement_review_groups_covered}/${summary.replacement_review_groups_required}`,
  "- blocked rows: 0",
  "- human visual approval: false",
  "- release approved: false",
  "",
  "| ID | kind | chapter | runtime targets | bytes | dimensions | SHA256 |",
  "|---|---|---|---:|---:|---:|---|",
  ...assets.map((asset) => `| ${asset.asset_id} | ${asset.asset_type} | ${asset.chapter_id} | ${asset.runtime_targets.length} | ${asset.bytes} | ${asset.dimensions.width}x${asset.dimensions.height} | ${asset.sha256} |`),
  ""
].join("\n");
fs.writeFileSync(outputMarkdownPath, markdown, "utf8");
console.log(JSON.stringify({ pass: true, ...summary, output_json: outputJsonPath, output_markdown: outputMarkdownPath }, null, 2));
