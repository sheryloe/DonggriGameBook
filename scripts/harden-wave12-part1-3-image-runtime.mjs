import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const partArgument = process.argv.indexOf("--part");
const partId = partArgument >= 0 ? process.argv[partArgument + 1]?.toUpperCase() : null;
const checkOnly = process.argv.includes("--check");
const expectedCounts = { P1: 26, P2: 19, P3: 19 };
const expectedRetries = { P1: 0, P2: 1, P3: 0 };
if (!expectedCounts[partId]) {
  console.error("Usage: node scripts/harden-wave12-part1-3-image-runtime.mjs --part P1|P2|P3 [--check]");
  process.exit(2);
}

const prefix = partId.toLowerCase();
const manifestPath = path.join(root, "docs", "ops", `WAVE12_${partId}_IMAGE_CANDIDATES.json`);
const mediaPath = path.join(root, "public", "runtime-content", "media-pack.json");
const overridePath = path.join(root, "packages", "app-runtime", "src", "assets", "runtimeArtOverrides.json");
const authorityRoot = path.resolve("C:\\Users\\wlflq\\.codex\\generated_images");
for (const required of [manifestPath, mediaPath, overridePath]) {
  if (!fs.existsSync(required)) throw new Error(`Missing image runtime input: ${required}`);
}

function sha256(buffer) {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function normalizeManifest(manifest) {
  const rawCandidates = Array.isArray(manifest.candidates)
    ? manifest.candidates
    : Array.isArray(manifest.assets)
      ? manifest.assets
      : [];
  const candidates = rawCandidates.map((candidate) => ({
    candidate_id: candidate.candidate_id ?? candidate.asset_id,
    kind: candidate.kind ?? candidate.asset_type,
    review_id: candidate.review_id ?? candidate.source_review_id,
    original_generated_image_authority_path: candidate.original_generated_image_authority_path,
    runtime_target: candidate.runtime_target ?? candidate.target_path,
    proposed_runtime_keys: candidate.proposed_runtime_keys ?? candidate.runtime_targets,
    bytes: candidate.bytes,
    width: candidate.width ?? candidate.dimensions?.width,
    height: candidate.height ?? candidate.dimensions?.height,
    sha256: candidate.sha256,
    human_visual_approval: candidate.human_visual_approval,
    release_approved: candidate.release_approved
  }));
  const blocked = manifest.blocked_rows ?? [];
  const superseded = manifest.superseded_blocked_attempts ?? [];
  return {
    candidates,
    blocked,
    superseded,
    requested: manifest.generation_contract?.requested_asset_count
      ?? manifest.requested_asset_count
      ?? candidates.length + blocked.length,
    successful: manifest.generation_contract?.successful_imagegen_calls ?? candidates.length,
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

function targetContract(candidate) {
  const parsed = candidate.proposed_runtime_keys.map((entry) => {
    const match = /^(CH\d{2}):(.+)$/u.exec(entry);
    if (!match) throw new Error(`Invalid proposed runtime key: ${entry}`);
    return { chapter_id: match[1], runtime_art_key: match[2] };
  });
  const chapters = [...new Set(parsed.map((entry) => entry.chapter_id))];
  if (chapters.length !== 1) throw new Error(`Candidate spans chapters: ${candidate.candidate_id}`);
  return {
    chapter_id: chapters[0],
    runtime_targets: parsed.map((entry) => entry.runtime_art_key)
  };
}

const manifest = readJson(manifestPath);
const normalized = normalizeManifest(manifest);
const generationCallContract = normalized.retries === 0
  ? normalized.oneCallPerRequestedAsset === true
  : normalized.oneCallPerRequestedAsset === false && normalized.oneCallPerVersionedAsset === true;
const retryLineageValid = normalized.superseded.every((row) => {
  const candidate = normalized.candidates.find((entry) => entry.candidate_id === (row.asset_id ?? row.candidate_id));
  return candidate
    && row.retry_performed === true
    && row.fallback_used === false
    && row.retry_target_path === candidate.runtime_target
    && row.retry_authority_path === candidate.original_generated_image_authority_path
    && row.retry_sha256 === candidate.sha256
    && row.retry_result === "technical_candidate_created_human_review_pending";
});
if (manifest.part_id !== partId
  || !generationCallContract
  || normalized.requested !== expectedCounts[partId]
  || normalized.successful !== normalized.candidates.length
  || normalized.blockedCount !== normalized.blocked.length
  || normalized.successful + normalized.blockedCount !== expectedCounts[partId]
  || normalized.successful + normalized.blockedCount + normalized.superseded.length !== normalized.requested + normalized.retries
  || normalized.retries !== expectedRetries[partId]
  || normalized.fallbackUsed !== false
  || normalized.blocked.some((row) => row.retry_performed !== false || row.fallback_used !== false)
  || normalized.superseded.length !== expectedRetries[partId]
  || !retryLineageValid
  || normalized.humanVisualApproval !== false
  || normalized.releaseApproved !== false) {
  throw new Error(`Candidate manifest contract drift for ${partId}`);
}

const mediaAssets = normalized.candidates.map((candidate) => {
  const absolute = path.join(root, candidate.runtime_target);
  if (!fs.existsSync(absolute)) throw new Error(`Candidate file missing: ${absolute}`);
  const bytes = fs.readFileSync(absolute);
  if (bytes.byteLength !== candidate.bytes || sha256(bytes) !== candidate.sha256) {
    throw new Error(`Candidate bytes or SHA256 drift: ${candidate.candidate_id}`);
  }
  const authority = path.resolve(candidate.original_generated_image_authority_path ?? "");
  const authorityRelative = path.relative(authorityRoot, authority);
  if (!candidate.original_generated_image_authority_path
    || authorityRelative === ""
    || authorityRelative === ".."
    || authorityRelative.startsWith(`..${path.sep}`)
    || path.isAbsolute(authorityRelative)
    || !fs.existsSync(authority)
    || !fs.statSync(authority).isFile()) {
    throw new Error(`Built-in image authority invalid: ${candidate.candidate_id}`);
  }
  const authorityBytes = fs.readFileSync(authority);
  if (authorityBytes.byteLength !== bytes.byteLength || sha256(authorityBytes) !== candidate.sha256) {
    throw new Error(`Built-in authority bytes or SHA256 drift: ${candidate.candidate_id}`);
  }
  const { chapter_id, runtime_targets } = targetContract(candidate);
  const versionMatch = /_v(\d{2})\.png$/u.exec(candidate.runtime_target);
  if (!versionMatch) throw new Error(`Versioned PNG suffix missing: ${candidate.candidate_id}`);
  const version = versionMatch[1];
  return {
    logical_id: `${prefix}.wave12.${candidate.candidate_id}.v${version}`,
    kind: ["result", "result_card"].includes(candidate.kind) ? "ending" : candidate.kind,
    part_id: partId,
    chapter_id,
    runtime_targets,
    source_path: candidate.runtime_target,
    sha256: candidate.sha256,
    bytes: candidate.bytes,
    width: candidate.width,
    height: candidate.height,
    format: "png",
    technical_review: "passed",
    human_visual_approval: false,
    runtime_override_bound: true,
    review_state: "candidate_unreviewed",
    fallback_policy: "runtime-fallback",
    fallback_until: "human-accepted",
    generation_authority_path: candidate.original_generated_image_authority_path,
    source_review_id: candidate.review_id
  };
});

const mappings = mediaAssets.map((asset) => ({
  chapter_id: asset.chapter_id,
  runtime_art_keys: asset.runtime_targets,
  src: `/${asset.source_path.replace(/^public\//u, "")}`
}));
const media = readJson(mediaPath);
const overrides = readJson(overridePath);
function replaceRows(rows, matchesPart, replacement) {
  const firstIndex = rows.findIndex(matchesPart);
  const retained = rows.filter((row) => !matchesPart(row));
  const insertionIndex = firstIndex < 0 ? retained.length : Math.min(firstIndex, retained.length);
  return [
    ...retained.slice(0, insertionIndex),
    ...replacement,
    ...retained.slice(insertionIndex)
  ];
}
const nextMedia = {
  ...media,
  release_ready: false,
  assets: replaceRows(
    media.assets ?? [],
    (asset) => String(asset.logical_id).startsWith(`${prefix}.wave12.`),
    mediaAssets
  )
};
const nextOverrides = {
  ...overrides,
  mappings: replaceRows(
    overrides.mappings ?? [],
    (mapping) => String(mapping.src).startsWith(`/generated/images/${prefix}_wave12_`),
    mappings
  )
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
  schema: "donggrol.wave12.part_image_runtime_hardener.v1",
  part_id: partId,
  pass: checkOnly ? changed.length === 0 : true,
  check_only: checkOnly,
  changed,
  requested_asset_count: normalized.requested,
  candidate_count: mediaAssets.length,
  blocked_count: normalized.blockedCount,
  candidate_bytes: mediaAssets.reduce((sum, asset) => sum + asset.bytes, 0),
  human_visual_approval: false,
  release_ready: false
}, null, 2));
process.exit(checkOnly && changed.length > 0 ? 1 : 0);
