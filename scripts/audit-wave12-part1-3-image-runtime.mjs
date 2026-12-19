import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const partArgument = process.argv.indexOf("--part");
const partId = partArgument >= 0 ? process.argv[partArgument + 1]?.toUpperCase() : null;
const expectedCounts = { P1: 26, P2: 19, P3: 19 };
const expectedRetries = { P1: 0, P2: 1, P3: 0 };
const expectedReviewCounts = { P1: 23, P2: 14, P3: 14 };
if (!expectedCounts[partId]) {
  console.error("Usage: node scripts/audit-wave12-part1-3-image-runtime.mjs --part P1|P2|P3 [--self-test-*]");
  process.exit(2);
}

const prefix = partId.toLowerCase();
function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function normalizeManifest(manifest) {
  const rawCandidates = Array.isArray(manifest.candidates)
    ? manifest.candidates
    : Array.isArray(manifest.assets)
      ? manifest.assets
      : [];
  const manifestCandidates = rawCandidates.map((candidate) => ({
    candidate_id: candidate.candidate_id ?? candidate.asset_id,
    kind: candidate.kind ?? candidate.asset_type,
    review_id: candidate.review_id ?? candidate.source_review_id,
    runtime_target: candidate.runtime_target ?? candidate.target_path,
    proposed_runtime_keys: candidate.proposed_runtime_keys ?? candidate.runtime_targets,
    original_generated_image_authority_path: candidate.original_generated_image_authority_path,
    sha256: candidate.sha256,
    bytes: candidate.bytes,
    human_visual_approval: candidate.human_visual_approval,
    release_approved: candidate.release_approved,
    width: candidate.width ?? candidate.dimensions?.width,
    height: candidate.height ?? candidate.dimensions?.height
  }));
  const blocked = manifest.blocked_rows ?? [];
  const superseded = manifest.superseded_blocked_attempts ?? [];
  return {
    manifestCandidates,
    blocked,
    superseded,
    requested: manifest.generation_contract?.requested_asset_count
      ?? manifest.requested_asset_count
      ?? manifestCandidates.length + blocked.length,
    successful: manifest.generation_contract?.successful_imagegen_calls ?? manifestCandidates.length,
    blockedCount: manifest.generation_contract?.blocked_imagegen_calls ?? blocked.length,
    retries: manifest.generation_contract?.retry_calls ?? 0,
    fallbackUsed: manifest.generation_contract?.cli_or_api_fallback_used ?? false,
    oneCallPerRequestedAsset: manifest.calls_per_asset === 1
      || manifest.generation_contract?.one_call_per_requested_asset === true,
    oneCallPerVersionedAsset: manifest.calls_per_asset === 1
      || manifest.generation_contract?.one_call_per_requested_asset === true
      || manifest.generation_contract?.one_call_per_versioned_asset === true,
    humanVisualApproval: manifest.approval_state?.human_visual_approval
      ?? manifest.summary?.human_visual_approval,
    releaseApproved: manifest.approval_state?.release_approved
      ?? manifest.summary?.release_approved
  };
}

const manifest = readJson(
  path.join(root, "docs", "ops", `WAVE12_${partId}_IMAGE_CANDIDATES.json`),
);
const normalized = normalizeManifest(manifest);
const media = readJson(path.join(root, "public", "runtime-content", "media-pack.json"));
const overrides = readJson(
  path.join(root, "packages", "app-runtime", "src", "assets", "runtimeArtOverrides.json"),
);
const workbench = readJson(
  path.join(root, "docs", "ops", "PART1_4_VISUAL_QUALITY_WORKBENCH.json"),
);
const candidates = structuredClone(
  (media.assets ?? []).filter((asset) => String(asset.logical_id).startsWith(`${prefix}.wave12.`))
);
const selfTest = process.argv.find((argument) => argument.startsWith("--self-test-")) ?? null;
if (selfTest === "--self-test-false-human") candidates[0].human_visual_approval = true;
else if (selfTest === "--self-test-hash-drift") candidates[1].sha256 = "0".repeat(64);
else if (selfTest === "--self-test-unbound") candidates[2].runtime_override_bound = false;
else if (selfTest === "--self-test-duplicate-target") candidates[1].runtime_targets = [...candidates[0].runtime_targets];
else if (selfTest === "--self-test-retry-lineage") {
  if (partId !== "P2" || normalized.superseded.length !== 1) throw new Error("Retry lineage self-test is P2-only");
  normalized.superseded[0].retry_sha256 = "0".repeat(64);
}
else if (selfTest === "--self-test-version-drift") candidates[0].logical_id = candidates[0].logical_id.replace(/v\d{2}$/u, "v99");
else if (selfTest === "--self-test-manifest-media-mismatch") candidates[0].source_review_id = "visual:mutated";
else if (selfTest) {
  console.error(`Unknown self-test: ${selfTest}`);
  process.exit(2);
}

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

const retryLineageValid = normalized.superseded.every((row) => {
  const candidate = normalized.manifestCandidates.find((entry) => entry.candidate_id === (row.asset_id ?? row.candidate_id));
  return candidate
    && row.retry_performed === true
    && row.fallback_used === false
    && row.retry_target_path === candidate.runtime_target
    && row.retry_authority_path === candidate.original_generated_image_authority_path
    && row.retry_sha256 === candidate.sha256
    && row.retry_result === "technical_candidate_created_human_review_pending";
});
const generationCallContract = normalized.retries === 0
  ? normalized.oneCallPerRequestedAsset === true
  : normalized.oneCallPerRequestedAsset === false && normalized.oneCallPerVersionedAsset === true;
const manifestMediaParity = normalized.manifestCandidates.every((candidate) => {
  const versionMatch = /_v(\d{2})\.png$/u.exec(candidate.runtime_target ?? "");
  if (!versionMatch || !Array.isArray(candidate.proposed_runtime_keys)) return false;
  const parsedTargets = candidate.proposed_runtime_keys.map((entry) => /^(CH\d{2}):(.+)$/u.exec(entry));
  if (parsedTargets.some((entry) => !entry)) return false;
  const chapterIds = [...new Set(parsedTargets.map((entry) => entry[1]))];
  if (chapterIds.length !== 1) return false;
  const runtimeTargets = parsedTargets.map((entry) => entry[2]);
  const asset = candidates.find((row) => row.logical_id === `${prefix}.wave12.${candidate.candidate_id}.v${versionMatch[1]}`);
  const normalizedKind = ["result", "result_card"].includes(candidate.kind) ? "ending" : candidate.kind;
  return asset
    && asset.kind === normalizedKind
    && asset.chapter_id === chapterIds[0]
    && JSON.stringify(asset.runtime_targets) === JSON.stringify(runtimeTargets)
    && asset.source_path === candidate.runtime_target
    && asset.sha256 === candidate.sha256
    && asset.bytes === candidate.bytes
    && asset.width === candidate.width
    && asset.height === candidate.height
    && asset.generation_authority_path === candidate.original_generated_image_authority_path
    && asset.source_review_id === candidate.review_id
    && asset.human_visual_approval === false
    && candidate.human_visual_approval === false
    && asset.release_approved !== true
    && candidate.release_approved === false;
});

const checks = [];
const add = (id, pass, detail) => checks.push({ id, pass, detail });
add("IMG-001", manifest.part_id === partId
  && generationCallContract
  && normalized.requested === expectedCounts[partId]
  && normalized.successful === normalized.manifestCandidates.length
  && normalized.blockedCount === normalized.blocked.length
  && normalized.successful + normalized.blockedCount === expectedCounts[partId]
  && normalized.successful + normalized.blockedCount + normalized.superseded.length === normalized.requested + normalized.retries
  && normalized.retries === expectedRetries[partId]
  && normalized.fallbackUsed === false
  && normalized.blocked.every((row) => row.retry_performed === false && row.fallback_used === false)
  && normalized.superseded.length === expectedRetries[partId]
  && retryLineageValid
  && candidates.length === normalized.successful,
`requested/successful/blocked/runtime/retries=${normalized.requested}/${normalized.successful}/${normalized.blockedCount}/${candidates.length}/${normalized.retries}`);
add("IMG-002", candidates.every((asset) => {
  const absolute = path.join(root, asset.source_path);
  const authority = asset.generation_authority_path;
  if (!fs.existsSync(absolute) || !authority || !fs.existsSync(authority)) return false;
  const bytes = fs.readFileSync(absolute);
  const authorityBytes = fs.readFileSync(authority);
  const landscapePass = asset.width >= 1600 && asset.height >= 900;
  const squarePass = asset.width >= 1200 && asset.height >= 1200;
  const portraitPass = Math.min(asset.width, asset.height) >= 900
    && Math.max(asset.width, asset.height) >= 1400;
  const dimensionsPass = asset.kind === "background"
    ? landscapePass
    : asset.kind === "ending"
      ? landscapePass || squarePass
      : squarePass || portraitPass;
  return bytes.byteLength === asset.bytes
    && authorityBytes.byteLength === asset.bytes
    && sha256(bytes) === asset.sha256
    && sha256(authorityBytes) === asset.sha256
    && dimensionsPass
    && asset.format === "png";
}), "repo and built-in authority bytes, dimensions, format, and SHA256 match");
add("IMG-003", candidates.every((asset) =>
  asset.technical_review === "passed"
  && asset.human_visual_approval === false
  && asset.review_state === "candidate_unreviewed"
  && asset.release_approved !== true),
"technical import remains separate from human and release approval");
add("IMG-004", candidates.every((asset) => {
  const mapping = (overrides.mappings ?? []).find((row) => row.src === `/${asset.source_path.replace(/^public\//u, "")}`);
  return asset.runtime_override_bound === true
    && mapping?.chapter_id === asset.chapter_id
    && JSON.stringify(mapping.runtime_art_keys) === JSON.stringify(asset.runtime_targets)
    && (asset.kind !== "background" || asset.runtime_targets.length <= 5);
}), "runtime mappings are exact and every background serves at most five keys");
const targetKeys = candidates.flatMap((asset) =>
  asset.runtime_targets.map((runtimeKey) => `${asset.chapter_id}:${runtimeKey}`)
);
add("IMG-005", new Set(targetKeys).size === targetKeys.length,
  `runtime targets unique=${new Set(targetKeys).size}/${targetKeys.length}`);
const requiredReviews = new Set(
  (workbench.items ?? [])
    .filter((item) => item.replacement_required === true && item.parts?.includes(partId))
    .map((item) => item.review_id)
);
const coveredReviews = new Set([
  ...candidates.map((asset) => asset.source_review_id),
  ...normalized.blocked.map((row) => row.source_review_id ?? row.review_id)
]);
add("IMG-006", coveredReviews.size === expectedReviewCounts[partId]
  && [...requiredReviews].every((reviewId) => coveredReviews.has(reviewId)),
  `frozen/current replacement review groups=${coveredReviews.size}/${expectedReviewCounts[partId]} and ${[...requiredReviews].filter((id) => coveredReviews.has(id)).length}/${requiredReviews.size}`);
add("IMG-007", media.release_ready === false
  && normalized.humanVisualApproval === false
  && normalized.releaseApproved === false,
"root and manifest release state remain false");
add("IMG-008", manifestMediaParity,
  "candidate manifest and runtime media rows match IDs, versions, files, hashes, dimensions, provenance, and targets");

const report = {
  schema: "donggrol.wave12.part_image_runtime_audit.v1",
  part_id: partId,
  pass: checks.every((check) => check.pass),
  checks,
  requested_asset_count: normalized.requested,
  candidate_count: candidates.length,
  blocked_count: normalized.blockedCount,
  human_visual_approval: false,
  release_ready: false
};
console.log(JSON.stringify(report, null, 2));
process.exit(selfTest ? (report.pass ? 1 : 0) : (report.pass ? 0 : 1));
