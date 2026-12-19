import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const authorityIndex = process.argv.indexOf("--authority-path");
const authorityPath = authorityIndex >= 0 ? path.resolve(process.argv[authorityIndex + 1] ?? "") : null;
if (!authorityPath) throw new Error("--authority-path is required");

const authorityRoot = path.resolve("C:\\Users\\wlflq\\.codex\\generated_images");
const authorityRelative = path.relative(authorityRoot, authorityPath);
if (authorityRelative === "" || authorityRelative === ".." || authorityRelative.startsWith(`..${path.sep}`) || path.isAbsolute(authorityRelative)) {
  throw new Error(`Built-in image authority is outside the approved root: ${authorityPath}`);
}
if (!fs.existsSync(authorityPath) || !fs.statSync(authorityPath).isFile()) throw new Error(`Image authority missing: ${authorityPath}`);

const bytes = fs.readFileSync(authorityPath);
const pngSignature = bytes.length >= 24 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
if (!pngSignature) throw new Error("Generated authority is not a PNG");
const width = bytes.readUInt32BE(16);
const height = bytes.readUInt32BE(20);
if (width < 1200 || height < 1200 || Math.abs(width / height - 1) > 0.1) {
  throw new Error(`CH07 threat candidate must be square and at least 1200px: ${width}x${height}`);
}
const hash = crypto.createHash("sha256").update(bytes).digest("hex");
const targetRelative = "public/generated/images/p2_wave12_ch07_red_tracker_threat_v02.png";
const targetPath = path.join(root, ...targetRelative.split("/"));
if (fs.existsSync(targetPath)) throw new Error(`Versioned target already exists: ${targetPath}`);

const manifestPath = path.join(root, "docs", "ops", "WAVE12_P2_IMAGE_CANDIDATES.json");
const markdownPath = path.join(root, "docs", "ops", "WAVE12_P2_IMAGE_CANDIDATES.md");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const blocked = (manifest.blocked_rows ?? []).find((row) => row.asset_id === "P2-W12-IMG-019");
if (!blocked || blocked.retry_performed !== false || blocked.fallback_used !== false) {
  throw new Error("Frozen P2-W12-IMG-019 blocked attempt is missing or already retried");
}
if ((manifest.assets ?? []).some((row) => row.asset_id === blocked.asset_id)) throw new Error("P2-W12-IMG-019 already exists in candidates");

const candidate = {
  asset_id: blocked.asset_id,
  chapter_id: blocked.chapter_id,
  asset_type: blocked.asset_type,
  prompt_intent: "nonviolent mechanical tracking beacon in an alarm-lit emergency tunnel",
  source_review_id: blocked.source_review_id,
  source_path: blocked.source_path,
  source_sha256: blocked.source_sha256,
  source_dimensions: blocked.source_dimensions,
  source_reuse_count: blocked.source_reuse_count,
  runtime_targets: blocked.runtime_targets,
  target_path: targetRelative,
  original_generated_image_authority_path: authorityPath.replaceAll(path.sep, "/"),
  bytes: bytes.byteLength,
  dimensions: { width, height },
  sha256: hash,
  format: "png",
  technical_review: "candidate",
  technical_verification: {
    png_signature: true,
    authority_sha_match: true,
    square_minimum_1200: true,
    runtime_target_count: blocked.runtime_targets.length,
    runtime_target_cap_pass: blocked.runtime_targets.length <= 5,
    safety_reframe: "nonviolent_nonhumanoid_mechanical_surveillance"
  },
  human_visual_approval: false,
  release_approved: false
};

const next = {
  ...manifest,
  generated_at: new Date().toISOString(),
  status: "technical_candidates_complete_human_review_pending",
  generation_contract: {
    ...manifest.generation_contract,
    successful_imagegen_calls: 19,
    blocked_imagegen_calls: 0,
    retry_calls: 1,
    one_call_per_requested_asset: false,
    one_call_per_versioned_asset: true,
    cli_or_api_fallback_used: false,
    existing_runtime_images_overwritten: false
  },
  summary: {
    ...manifest.summary,
    candidate_file_count: 19,
    candidate_total_bytes: Number(manifest.summary?.candidate_total_bytes ?? 0) + bytes.byteLength,
    threat_candidate_count: Number(manifest.summary?.threat_candidate_count ?? 0) + 1,
    blocked_row_count: 0,
    human_visual_approval: false,
    release_approved: false
  },
  assets: [...(manifest.assets ?? []), candidate].sort((left, right) => left.asset_id.localeCompare(right.asset_id)),
  blocked_rows: [],
  superseded_blocked_attempts: [{
    ...blocked,
    retry_performed: true,
    retry_target_path: targetRelative,
    retry_authority_path: authorityPath.replaceAll(path.sep, "/"),
    retry_sha256: hash,
    retry_result: "technical_candidate_created_human_review_pending",
    fallback_used: false
  }],
  release_gate: {
    ...manifest.release_gate,
    blocked_rows_must_be_resolved: true,
    human_visual_approval: false,
    release_approved: false
  }
};

fs.mkdirSync(path.dirname(targetPath), { recursive: true });
fs.copyFileSync(authorityPath, targetPath, fs.constants.COPYFILE_EXCL);
const copied = fs.readFileSync(targetPath);
if (copied.byteLength !== bytes.byteLength || crypto.createHash("sha256").update(copied).digest("hex") !== hash) {
  throw new Error("Versioned image copy verification failed");
}
fs.writeFileSync(manifestPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
fs.appendFileSync(markdownPath, `${[
  "",
  "## P2-W12-IMG-019 v02 resolution",
  "",
  `- target: \`${targetRelative}\``,
  `- built-in authority: \`${authorityPath.replaceAll(path.sep, "/")}\``,
  `- dimensions: ${width}x${height}`,
  `- bytes: ${bytes.byteLength}`,
  `- SHA256: \`${hash}\``,
  "- safety reframe: nonviolent, non-humanoid mechanical surveillance beacon",
  "- technical candidate: true",
  "- human visual approval: false",
  "- release approval: false",
  ""
].join("\n")}\n`, "utf8");

console.log(JSON.stringify({
  schema: "donggrol.wave12.p2_ch07_image_v02_import.v1",
  pass: true,
  target: targetRelative,
  authority: authorityPath,
  bytes: bytes.byteLength,
  width,
  height,
  sha256: hash,
  human_visual_approval: false,
  release_approved: false
}, null, 2));
