import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const checkOnly = process.argv.includes("--check");
const selfTest = process.argv.find((value) => value.startsWith("--self-test")) ?? null;
const paths = {
  manifest: path.join(root, "docs", "ops", "APR027_CH10_ROUTE_IMAGE_CANDIDATES.json"),
  reportJson: path.join(root, "docs", "ops", "APR027_CH10_ROUTE_MEDIA_AUDIT.json"),
  reportMd: path.join(root, "docs", "ops", "APR027_CH10_ROUTE_MEDIA_AUDIT.md"),
  chapter: path.join(root, "private", "content", "data", "chapters", "ch10.json"),
  runtimePack: path.join(root, "public", "runtime-content", "game-content-pack.json"),
  media: path.join(root, "public", "runtime-content", "media-pack.json"),
  overrides: path.join(root, "packages", "app-runtime", "src", "assets", "runtimeArtOverrides.json")
};

const EXPECTED_ROUTES = [
  ["official", "EV_CH10_RESULT_OFFICIAL", "ch10_result_official"],
  ["broker", "EV_CH10_RESULT_BROKER", "ch10_result_broker"],
  ["witness", "EV_CH10_RESULT_WITNESS", "ch10_result_witness"]
];
const PREFIX = "p2.apr027.";

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function serialize(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function sha256(value) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

function pngFacts(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const bytes = fs.readFileSync(filePath);
  const signature = bytes.subarray(0, 8).toString("hex");
  if (signature !== "89504e470d0a1a0a" || bytes.length < 24) return null;
  return {
    bytes: bytes.length,
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
    sha256: sha256(bytes)
  };
}

function getEvent(chapter, eventId) {
  return (chapter.events ?? []).find((event) => event.event_id === eventId) ?? null;
}

function validateContract(manifest, chapter, runtimeChapter) {
  const candidates = manifest.candidates ?? [];
  const checks = [];
  const add = (id, pass, detail) => checks.push({ id, pass: Boolean(pass), detail });
  const routes = candidates.map((candidate) => candidate.route_id);
  const artKeys = candidates.map((candidate) => candidate.runtime_art_key);
  const musicKeys = candidates.map((candidate) => candidate.runtime_music_key);
  const targets = candidates.map((candidate) => candidate.runtime_target);
  const sources = candidates.map((candidate) => candidate.runtime_src);
  const authorities = candidates.map((candidate) => candidate.original_generated_image_authority_path);
  const hashes = candidates.map((candidate) => candidate.sha256);

  add("APR027-IMG-001",
    manifest.schema === "donggrol.apr027.ch10_route_image_candidates.v1"
      && manifest.approval_id === "APR-027"
      && manifest.part_id === "P2"
      && manifest.chapter_id === "CH10"
      && candidates.length === 3
      && manifest.generation_contract?.requested_routes === 3
      && manifest.generation_contract?.successful_versioned_assets === 3
      && manifest.generation_contract?.blocked_attempts === 1
      && manifest.generation_contract?.retry_calls === 1
      && manifest.generation_contract?.one_call_per_versioned_asset === true
      && manifest.generation_contract?.cli_or_api_fallback_used === false
      && manifest.generation_contract?.existing_asset_overwrite === false,
    "three successful versioned route assets plus one preserved blocked no-asset attempt");

  add("APR027-IMG-002",
    JSON.stringify(routes) === JSON.stringify(EXPECTED_ROUTES.map(([route]) => route))
      && new Set(artKeys).size === 3
      && new Set(musicKeys).size === 3
      && new Set(targets).size === 3
      && new Set(sources).size === 3
      && new Set(authorities).size === 3
      && new Set(hashes).size === 3,
    "route, art, music, target, source, authority, and hash identities are distinct");

  const rowFacts = candidates.map((candidate) => {
    const repoPath = path.join(root, candidate.runtime_target);
    const authorityPath = path.resolve(candidate.original_generated_image_authority_path);
    const repoFacts = pngFacts(repoPath);
    const authorityFacts = pngFacts(authorityPath);
    const expected = {
      bytes: candidate.bytes,
      width: candidate.width,
      height: candidate.height,
      sha256: candidate.sha256
    };
    return {
      route_id: candidate.route_id,
      repo: repoFacts,
      authority: authorityFacts,
      pass: candidate.runtime_target.startsWith("public/generated/images/p2_apr027_ch10_harbor_result_")
        && candidate.runtime_target.endsWith("_v01.png")
        && candidate.runtime_src === `/${candidate.runtime_target.replace(/^public\//u, "")}`
        && authorityPath.toLowerCase().startsWith("c:\\users\\wlflq\\.codex\\generated_images\\")
        && JSON.stringify(repoFacts) === JSON.stringify(expected)
        && JSON.stringify(authorityFacts) === JSON.stringify(expected)
        && candidate.width >= 1200
        && candidate.height >= 1200
        && candidate.human_visual_approval === false
        && candidate.release_approved === false
    };
  });
  add("APR027-IMG-003", rowFacts.every((row) => row.pass), "repo and built-in authority PNG bytes, dimensions, and SHA256 match");

  const contentBindings = EXPECTED_ROUTES.map(([routeId, eventId, key]) => {
    const candidate = candidates.find((row) => row.route_id === routeId);
    const sourceEvent = getEvent(chapter, eventId);
    const runtimeEvent = runtimeChapter ? getEvent(runtimeChapter, eventId) : sourceEvent;
    return {
      route_id: routeId,
      event_id: eventId,
      key,
      pass: candidate?.event_id === eventId
        && candidate?.runtime_art_key === key
        && candidate?.runtime_music_key === key
        && sourceEvent?.presentation?.art_key === key
        && sourceEvent?.presentation?.music_key === key
        && runtimeEvent?.presentation?.art_key === key
        && runtimeEvent?.presentation?.music_key === key
    };
  });
  add("APR027-IMG-004", contentBindings.every((row) => row.pass), "source and deterministic runtime export bind exact route art/music keys");

  const sharedResult = getEvent(chapter, "EV_CH10_RESULT");
  add("APR027-IMG-005",
    sharedResult?.presentation?.art_key === "ch10_result"
      && sharedResult?.presentation?.music_key === "ch10_result",
    "shared route-selection result keeps the historical fallback key");
  add("APR027-IMG-006",
    candidates.every((candidate) => candidate.human_visual_approval === false && candidate.release_approved === false)
      && manifest.approval_state?.human_visual_approval === false
      && manifest.approval_state?.release_approved === false,
    "technical import cannot fabricate human or release approval");

  return { pass: checks.every((check) => check.pass), checks, rowFacts, contentBindings };
}

function buildOutputs(manifest, media, overrides) {
  const candidates = manifest.candidates;
  const mediaAssets = candidates.map((candidate) => ({
    logical_id: `${PREFIX}${candidate.candidate_id}.v01`,
    kind: "ending",
    part_id: "P2",
    chapter_id: "CH10",
    runtime_targets: [candidate.runtime_art_key],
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
    source_review_id: candidate.review_id,
    release_approved: false
  }));
  const runtimeKeys = new Set(candidates.map((candidate) => candidate.runtime_art_key));
  const mediaOutput = {
    ...media,
    generated_at: manifest.generated_at,
    release_ready: false,
    assets: [
      ...(media.assets ?? []).filter((asset) => !String(asset.logical_id).startsWith(PREFIX)),
      ...mediaAssets
    ]
  };
  const overrideOutput = {
    ...overrides,
    mappings: [
      ...(overrides.mappings ?? []).filter((mapping) =>
        !(mapping.runtime_art_keys ?? []).some((key) => runtimeKeys.has(key))),
      ...candidates.map((candidate) => ({
        chapter_id: "CH10",
        runtime_art_keys: [candidate.runtime_art_key],
        src: candidate.runtime_src
      }))
    ]
  };
  const manifestOutput = {
    ...manifest,
    approval_state: {
      ...manifest.approval_state,
      technical_imported: true,
      technical_import_evidence: "docs/ops/APR027_CH10_ROUTE_MEDIA_AUDIT.json",
      human_visual_approval: false,
      release_approved: false
    }
  };
  return { manifestOutput, mediaOutput, overrideOutput, mediaAssets };
}

function validateRuntimeOutputs(outputs) {
  const checks = [];
  const add = (id, pass, detail) => checks.push({ id, pass: Boolean(pass), detail });
  const expectedKeys = EXPECTED_ROUTES.map(([, , key]) => key);
  const expectedSrc = new Map(outputs.manifestOutput.candidates.map((candidate) => [candidate.runtime_art_key, candidate.runtime_src]));
  const actualAssets = (outputs.mediaOutput.assets ?? []).filter((asset) => String(asset.logical_id).startsWith(PREFIX));
  const mappingRows = (outputs.overrideOutput.mappings ?? []).filter((mapping) =>
    (mapping.runtime_art_keys ?? []).some((key) => expectedKeys.includes(key)));
  add("APR027-IMG-007", actualAssets.length === 3
    && actualAssets.every((asset) => asset.technical_review === "passed"
      && asset.human_visual_approval === false
      && asset.release_approved === false
      && asset.runtime_override_bound === true),
  "media-pack carries exactly three technical-only APR-027 rows");
  add("APR027-IMG-008", mappingRows.length === 3
    && expectedKeys.every((key) => mappingRows.some((mapping) =>
      mapping.chapter_id === "CH10"
        && JSON.stringify(mapping.runtime_art_keys) === JSON.stringify([key])
        && mapping.src === expectedSrc.get(key))),
  "runtime override resolves each route key to its exact distinct PNG");
  add("APR027-IMG-009", outputs.manifestOutput.approval_state?.technical_imported === true
    && outputs.manifestOutput.approval_state?.human_visual_approval === false
    && outputs.manifestOutput.approval_state?.release_approved === false,
  "technical-import state remains separated from human and release gates");
  return { pass: checks.every((check) => check.pass), checks };
}

function negativeMutation(name, manifest, chapter) {
  const mutatedManifest = structuredClone(manifest);
  const mutatedChapter = structuredClone(chapter);
  if (name === "false-human") mutatedManifest.candidates[0].human_visual_approval = true;
  else if (name === "hash-drift") mutatedManifest.candidates[1].sha256 = "0".repeat(64);
  else if (name === "route-key-collision") {
    mutatedManifest.candidates[1].runtime_art_key = mutatedManifest.candidates[0].runtime_art_key;
    mutatedManifest.candidates[1].runtime_music_key = mutatedManifest.candidates[0].runtime_music_key;
  } else if (name === "source-collision") {
    mutatedManifest.candidates[1].runtime_target = mutatedManifest.candidates[0].runtime_target;
    mutatedManifest.candidates[1].runtime_src = mutatedManifest.candidates[0].runtime_src;
  } else if (name === "content-binding") {
    getEvent(mutatedChapter, "EV_CH10_RESULT_BROKER").presentation.art_key = "ch10_result";
  } else if (name === "false-release") mutatedManifest.candidates[2].release_approved = true;
  else throw new Error(`Unknown self-test: ${name}`);
  return { manifest: mutatedManifest, chapter: mutatedChapter };
}

for (const requiredPath of [paths.manifest, paths.chapter, paths.runtimePack, paths.media, paths.overrides]) {
  if (!fs.existsSync(requiredPath)) throw new Error(`Missing APR-027 input: ${requiredPath}`);
}

const manifest = readJson(paths.manifest);
const chapter = readJson(paths.chapter);
const runtimePack = readJson(paths.runtimePack);
const runtimeChapter = runtimePack.chapters?.CH10 ?? null;
const media = readJson(paths.media);
const overrides = readJson(paths.overrides);

if (selfTest) {
  const names = selfTest === "--self-test-all"
    ? ["false-human", "hash-drift", "route-key-collision", "source-collision", "content-binding", "false-release"]
    : [selfTest.replace(/^--self-test-?/u, "")];
  const baseline = validateContract(manifest, chapter, runtimeChapter);
  if (!baseline.pass) throw new Error("Clean APR-027 baseline must pass before negative tests");
  const results = names.map((name) => {
    const mutation = negativeMutation(name, manifest, chapter);
    const result = validateContract(mutation.manifest, mutation.chapter, runtimeChapter);
    return { name, expected_failure_detected: result.pass === false, failed_checks: result.checks.filter((check) => !check.pass).map((check) => check.id) };
  });
  console.log(JSON.stringify({ schema: "donggrol.apr027.ch10_route_media_negative.v1", pass: results.every((row) => row.expected_failure_detected), results }, null, 2));
  process.exit(results.every((row) => row.expected_failure_detected) ? 0 : 1);
}

const contractAudit = validateContract(manifest, chapter, runtimeChapter);
if (!contractAudit.pass) {
  console.error(JSON.stringify({ schema: "donggrol.apr027.ch10_route_media_audit.v1", pass: false, checks: contractAudit.checks }, null, 2));
  process.exit(1);
}
const outputs = buildOutputs(manifest, media, overrides);
const runtimeAudit = validateRuntimeOutputs(outputs);
if (!runtimeAudit.pass) throw new Error("APR-027 runtime output construction failed");

const expected = {
  manifest: serialize(outputs.manifestOutput),
  media: serialize(outputs.mediaOutput),
  overrides: serialize(outputs.overrideOutput)
};
const changed = [
  [paths.manifest, expected.manifest],
  [paths.media, expected.media],
  [paths.overrides, expected.overrides]
].filter(([filePath, value]) => fs.readFileSync(filePath, "utf8") !== value);

const report = {
  schema: "donggrol.apr027.ch10_route_media_audit.v1",
  approval_id: "APR-027",
  pass: changed.length === 0 || !checkOnly,
  managed_paths: [
    "docs/ops/APR027_CH10_ROUTE_IMAGE_CANDIDATES.json",
    "public/runtime-content/media-pack.json",
    "packages/app-runtime/src/assets/runtimeArtOverrides.json"
  ],
  candidate_count: 3,
  candidate_bytes: outputs.mediaAssets.reduce((sum, asset) => sum + asset.bytes, 0),
  route_keys: EXPECTED_ROUTES.map(([route_id, event_id, key]) => ({ route_id, event_id, art_key: key, music_key: key })),
  checks: [...contractAudit.checks, ...runtimeAudit.checks],
  manifest_sha256: sha256(expected.manifest),
  media_pack_sha256: sha256(expected.media),
  runtime_overrides_sha256: sha256(expected.overrides),
  technical_imported: true,
  human_visual_approval: false,
  release_approved: false
};
const reportJson = serialize(report);
const reportMd = `${[
  "# APR-027 CH10 Route Media Audit",
  "",
  `- pass: ${report.pass}`,
  `- candidates: ${report.candidate_count}`,
  `- bytes: ${report.candidate_bytes}`,
  "- technical import: true",
  "- human visual approval: false",
  "- release approval: false",
  "",
  ...report.checks.map((check) => `- ${check.pass ? "PASS" : "FAIL"} ${check.id}: ${check.detail}`)
].join("\n")}\n`;

if (!checkOnly) {
  fs.writeFileSync(paths.manifest, expected.manifest, "utf8");
  fs.writeFileSync(paths.media, expected.media, "utf8");
  fs.writeFileSync(paths.overrides, expected.overrides, "utf8");
  fs.writeFileSync(paths.reportJson, reportJson, "utf8");
  fs.writeFileSync(paths.reportMd, reportMd, "utf8");
} else {
  const reportCurrent = fs.existsSync(paths.reportJson) && fs.readFileSync(paths.reportJson, "utf8") === reportJson;
  const markdownCurrent = fs.existsSync(paths.reportMd) && fs.readFileSync(paths.reportMd, "utf8") === reportMd;
  if (!reportCurrent || !markdownCurrent) {
    report.pass = false;
    report.drift_paths = [
      ...changed.map(([filePath]) => path.relative(root, filePath).replaceAll(path.sep, "/")),
      ...[!reportCurrent ? "docs/ops/APR027_CH10_ROUTE_MEDIA_AUDIT.json" : null, !markdownCurrent ? "docs/ops/APR027_CH10_ROUTE_MEDIA_AUDIT.md" : null].filter(Boolean)
    ];
  }
}

console.log(JSON.stringify(report, null, 2));
process.exit(report.pass ? 0 : 1);
