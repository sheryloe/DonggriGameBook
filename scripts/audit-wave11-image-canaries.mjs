import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";

const root = process.cwd();
const manifestPath = resolve(root, "docs/ops/WAVE11_IMAGE_CANARY_MANIFEST.json");
const overridesPath = resolve(root, "packages/app-runtime/src/assets/runtimeArtOverrides.json");
const mediaPackPath = resolve(root, "public/runtime-content/media-pack.json");

function invariant(condition, message) {
  if (!condition) throw new Error(message);
}

function sha256(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function pngDimensions(buffer) {
  invariant(buffer.subarray(1, 4).toString("ascii") === "PNG", "asset is not PNG");
  return {
    width: buffer.readUInt32BE(16),
    height: buffer.readUInt32BE(20)
  };
}

function validate(inputManifest, inputOverrides, inputMediaPack) {
  const errors = [];
  const check = (condition, message) => {
    if (!condition) errors.push(message);
  };

  check(inputManifest.schema === "donggrol.wave11.image_canary_manifest.v1", "manifest schema drift");
  check(inputManifest.assets?.length === 3, "canary count must equal 3");
  check(inputManifest.style_contract?.human_visual_approval === true, "style contract human approval missing");
  check(inputManifest.human_approval?.approval_source === "explicit-user-approval", "approval source drift");
  check(inputManifest.human_approval?.approved_asset_count === 3, "approved asset count drift");
  check(inputManifest.visual_quality_proven === true, "visual approval must remain true");
  check(inputManifest.release_go_allowed === false, "release GO must remain false");
  check(inputMediaPack.schema === "donggrol.media_pack.v1", "media pack schema drift");
  check(inputMediaPack.release_ready === false, "media pack release GO must remain false");
  check(
    (inputMediaPack.assets ?? []).filter((asset) => String(asset.logical_id).startsWith("p4.wave11.")).length === 3,
    "Wave 11 media pack canary count must equal 3"
  );

  const seenPaths = new Set();
  for (const asset of inputManifest.assets ?? []) {
    check(!seenPaths.has(asset.runtime_path), `duplicate runtime path: ${asset.runtime_path}`);
    seenPaths.add(asset.runtime_path);

    const absolute = resolve(root, asset.runtime_path);
    let buffer;
    try {
      buffer = readFileSync(absolute);
    } catch {
      errors.push(`missing canary: ${asset.runtime_path}`);
      continue;
    }
    const dimensions = pngDimensions(buffer);
    check(statSync(absolute).size === asset.bytes, `byte drift: ${asset.runtime_path}`);
    check(sha256(buffer) === asset.sha256, `hash drift: ${asset.runtime_path}`);
    check(dimensions.width === asset.width && dimensions.height === asset.height, `dimension drift: ${asset.runtime_path}`);
    check(asset.technical_inspection === "passed", `technical inspection missing: ${asset.asset_id}`);
    check(asset.human_visual_approval === true, `human approval missing: ${asset.asset_id}`);

    const expectedSrc = `/${asset.runtime_path.replace(/^public\//u, "")}`;
    const mapping = (inputOverrides.mappings ?? []).find(
      (entry) => entry.chapter_id === asset.chapter_id && entry.src === expectedSrc
    );
    check(Boolean(mapping), `runtime override missing: ${asset.asset_id}`);
    for (const key of asset.runtime_art_keys ?? []) {
      check(mapping?.runtime_art_keys?.includes(key), `runtime key missing: ${asset.asset_id}:${key}`);
    }

    const mediaAsset = (inputMediaPack.assets ?? []).find(
      (entry) => entry.source_path === asset.runtime_path
    );
    check(Boolean(mediaAsset), `media pack asset missing: ${asset.asset_id}`);
    check(mediaAsset?.chapter_id === asset.chapter_id, `media chapter drift: ${asset.asset_id}`);
    check(mediaAsset?.sha256 === asset.sha256, `media hash drift: ${asset.asset_id}`);
    check(mediaAsset?.bytes === asset.bytes, `media byte drift: ${asset.asset_id}`);
    check(mediaAsset?.technical_review === "passed", `media technical review drift: ${asset.asset_id}`);
    check(mediaAsset?.human_visual_approval === true, `media human approval missing: ${asset.asset_id}`);
    check(mediaAsset?.review_state === "human_accepted", `media review state drift: ${asset.asset_id}`);
    check(mediaAsset?.runtime_override_bound === true, `media runtime binding drift: ${asset.asset_id}`);
    for (const key of asset.runtime_art_keys ?? []) {
      check(mediaAsset?.runtime_targets?.includes(key), `media runtime target missing: ${asset.asset_id}:${key}`);
    }
  }
  return errors;
}

const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const overrides = JSON.parse(readFileSync(overridesPath, "utf8"));
const mediaPack = JSON.parse(readFileSync(mediaPackPath, "utf8"));
const positiveErrors = validate(manifest, overrides, mediaPack);
invariant(positiveErrors.length === 0, positiveErrors.join("\n"));

const mutations = [
  ["dropped-human-approval", (data) => { data.assets[0].human_visual_approval = false; }],
  ["forged-release-from-approval", (data) => { data.release_go_allowed = true; }],
  ["wrong-count", (data) => { data.assets.pop(); }],
  ["wrong-hash", (data) => { data.assets[0].sha256 = "0".repeat(64); }],
  ["duplicate-path", (data) => { data.assets[1].runtime_path = data.assets[0].runtime_path; }]
];

for (const [name, mutate] of mutations) {
  const candidate = structuredClone(manifest);
  mutate(candidate);
  invariant(validate(candidate, overrides, mediaPack).length > 0, `mutation not detected: ${name}`);
}

const overrideMutation = structuredClone(overrides);
overrideMutation.mappings = overrideMutation.mappings.filter((entry) => entry.chapter_id !== "CH18");
invariant(validate(manifest, overrideMutation, mediaPack).length > 0, "mutation not detected: missing-runtime-override");

const mediaApprovalMutation = structuredClone(mediaPack);
mediaApprovalMutation.assets.find(
  (asset) => String(asset.logical_id).startsWith("p4.wave11.")
).human_visual_approval = false;
invariant(
  validate(manifest, overrides, mediaApprovalMutation).length > 0,
  "mutation not detected: media-human-approval"
);

const mediaReleaseMutation = structuredClone(mediaPack);
mediaReleaseMutation.release_ready = true;
invariant(
  validate(manifest, overrides, mediaReleaseMutation).length > 0,
  "mutation not detected: media-release-go"
);

console.log(JSON.stringify({
  schema: "donggrol.wave11.image_canary_audit.v1",
  passed: true,
  checks: 10,
  assets: manifest.assets.length,
  runtime_keys: manifest.assets.flatMap((asset) => asset.runtime_art_keys).length,
  human_visual_approval: true,
  release_go_allowed: false,
  mutations_detected: 8
}, null, 2));
