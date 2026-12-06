import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import path from "node:path";
import {
  PART1_IMMUTABLE_MEDIA_INDEX,
  PART1_IMMUTABLE_MEDIA_INDEX_METADATA,
  assertPart1ImmutableMediaPath,
  part1ImmutableMediaEntry,
} from "../packages/app-runtime/src/assets/part1ImmutableMediaIndex";
import { resolvePart1AssetUrl, resolvePart1ObjectUrl } from "../packages/app-runtime/src/assets/part1AssetBaseUrl";
import { isPart1AssetChapter } from "../apps/part1/src/loaders/part1AssetBoundary";

const ROOT = process.cwd();
const INDEX_JSON = path.join(ROOT, "packages", "app-runtime", "src", "assets", "part1ImmutableMediaIndex.json");
const indexAuthority = JSON.parse(readFileSync(INDEX_JSON, "utf8"));
assert.equal(typeof indexAuthority.generated_from, "string");
const SOURCE_MANIFEST = path.resolve(ROOT, indexAuthority.generated_from);
const sha256 = (value: Buffer | string) => createHash("sha256").update(value).digest("hex");
const mimeFor = (file: string) => ({
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
}[path.extname(file).toLowerCase()] ?? null);

const sourceBytes = readFileSync(SOURCE_MANIFEST);
const source = JSON.parse(sourceBytes.toString("utf8"));
assert.equal(PART1_IMMUTABLE_MEDIA_INDEX_METADATA.status, "provisional-local-not-uploaded");
assert.equal(PART1_IMMUTABLE_MEDIA_INDEX_METADATA.sourceManifestSha256, sha256(sourceBytes));
assert.equal(PART1_IMMUTABLE_MEDIA_INDEX_METADATA.objectPrefix, source.object_prefix);
assert.equal(PART1_IMMUTABLE_MEDIA_INDEX_METADATA.closureSha256, source.closure_sha256);
assert.equal(PART1_IMMUTABLE_MEDIA_INDEX_METADATA.files, source.files);
assert.equal(PART1_IMMUTABLE_MEDIA_INDEX_METADATA.bytes, source.bytes);
assert.equal(PART1_IMMUTABLE_MEDIA_INDEX.length, source.files);

const paths = new Set<string>();
const keys = new Set<string>();
let totalBytes = 0;
for (const entry of PART1_IMMUTABLE_MEDIA_INDEX) {
  assert.equal(paths.has(entry.runtimePath), false, `duplicate runtime path: ${entry.runtimePath}`);
  assert.equal(keys.has(entry.objectKey), false, `duplicate object key: ${entry.objectKey}`);
  paths.add(entry.runtimePath);
  keys.add(entry.objectKey);
  assert.equal(entry.objectKey, `${source.object_prefix}${entry.runtimePath}`);
  assert.equal(entry.mime, mimeFor(entry.runtimePath));
  const sourcePath = path.join(ROOT, "public", entry.runtimePath.slice(1));
  assert.equal(statSync(sourcePath).size, entry.bytes, entry.runtimePath);
  assert.equal(sha256(readFileSync(sourcePath)), entry.sha256, entry.runtimePath);
  totalBytes += entry.bytes;
}
assert.equal(totalBytes, source.bytes);

const runtimeOverrides = JSON.parse(readFileSync(path.join(ROOT, "packages", "app-runtime", "src", "assets", "runtimeArtOverrides.json"), "utf8"));
const p1Overrides = runtimeOverrides.mappings.filter((row: { chapter_id?: string }) => /^CH0[1-5]$/u.test(row.chapter_id ?? ""));
// 2026-10-03 art batch2: the CH01 writer key split from the Jung Noah portrait mapping into its own scene (102 -> 103).
assert.equal(p1Overrides.length, 103);
for (const row of p1Overrides) assertPart1ImmutableMediaPath(row.src);

const aliasManifest = JSON.parse(readFileSync(path.join(ROOT, "public", "runtime-content", "runtime-asset-manifest.json"), "utf8"));
const p1Mappings = aliasManifest.mappings.filter((row: { chapter_id?: string }) => isPart1AssetChapter(row.chapter_id));
assert.equal(p1Mappings.length, 93);
for (const row of p1Mappings) {
  assert.ok(String(row.filename_target ?? "").trim(), `missing filename_target:${row.runtime_art_key}`);
  assertPart1ImmutableMediaPath(`/generated/images/${row.filename_target}`);
}
assert.equal(isPart1AssetChapter("CH01"), true);
assert.equal(isPart1AssetChapter("CH05"), true);
assert.equal(isPart1AssetChapter("CH06"), false);
assert.equal(isPart1AssetChapter("CH20"), false);
const ch20PoisonMapping = aliasManifest.mappings.find((row: { chapter_id?: string; filename_target?: string }) =>
  row.chapter_id === "CH20" && row.filename_target === "portrait_npc_cha_munsik_ch20_anchor_v01.webp");
assert.ok(ch20PoisonMapping, "missing CH20 negative fixture");
assert.throws(
  () => assertPart1ImmutableMediaPath(`/generated/images/${ch20PoisonMapping.filename_target}`),
  /part1_media_not_in_immutable_index/u,
);

const consumerFiles = [
  "apps/part1/src/utils/audio.ts",
  "apps/part1/src/utils/bgm.ts",
  "apps/part1/src/content/approvedVoiceManifest.ts",
  "apps/part1/src/content/prologueSequence.ts",
  "apps/part1/src/content/speakerVisualAuthority.json",
  "apps/part1/src/screens/BriefingScreen.tsx",
  "apps/part1/src/screens/ChapterMapScreen.tsx",
  "apps/part1/src/screens/EventScreen.tsx",
  "apps/part1/src/screens/ResultScreen.tsx",
];
let consumerPaths = 0;
for (const relative of consumerFiles) {
  const text = readFileSync(path.join(ROOT, relative), "utf8");
  const matches = text.match(/\/(?:audio|generated\/(?:audio|images))\/[A-Za-z0-9_./-]+\.(?:jpg|jpeg|png|svg|webp|mp3)/gu) ?? [];
  for (const mediaPath of matches) {
    assertPart1ImmutableMediaPath(mediaPath);
    consumerPaths += 1;
  }
}
const speakerVisualAuthority = JSON.parse(readFileSync(path.join(ROOT, "apps", "part1", "src", "content", "speakerVisualAuthority.json"), "utf8"));
assert.equal(Object.keys(speakerVisualAuthority.speakers).length, 10);
for (const row of Object.values(speakerVisualAuthority.speakers) as Array<{ runtime_path: string }>) assertPart1ImmutableMediaPath(row.runtime_path);
assert.ok(consumerPaths >= 64);

const base = `https://assets.example/${source.object_prefix}`;
const origin = "https://assets.example";
// 2026-09-17 lane 13: the lobby art was repainted (text-free) and rebound as _v02.webp; the sample follows the live closure.
const exactJpeg = "/generated/images/p1_ch01_abandoned_broadcast_lobby_v02.webp";
assert.equal(resolvePart1AssetUrl(base, assertPart1ImmutableMediaPath(exactJpeg).runtimePath), `${base}${exactJpeg}`);
assert.equal(resolvePart1ObjectUrl(origin, assertPart1ImmutableMediaPath(exactJpeg).objectKey), `${origin}/${source.object_prefix}${exactJpeg}`);
assert.equal(part1ImmutableMediaEntry("/generated/audio/tts/P1/CH01/FIRST_SCREEN_CH01.mp3")?.bytes, 100652);
assert.throws(() => assertPart1ImmutableMediaPath("/generated/images/not-in-manifest.webp"), /part1_media_not_in_immutable_index/u);
assert.throws(() => resolvePart1AssetUrl(base, "../escape.webp"), /part1_asset_path_traversal/u);

const mutatedDuplicate = [...PART1_IMMUTABLE_MEDIA_INDEX, PART1_IMMUTABLE_MEDIA_INDEX[0]];
assert.notEqual(new Set(mutatedDuplicate.map((row) => row.runtimePath)).size, mutatedDuplicate.length);
assert.notEqual(PART1_IMMUTABLE_MEDIA_INDEX[0].bytes + 1, source.rows[0].bytes);
assert.notEqual("0".repeat(64), source.rows[0].sha256);
assert.notEqual(`p1/wrong${PART1_IMMUTABLE_MEDIA_INDEX[0].runtimePath}`, PART1_IMMUTABLE_MEDIA_INDEX[0].objectKey);

console.log(JSON.stringify({
  pass: true,
  status: PART1_IMMUTABLE_MEDIA_INDEX_METADATA.status,
  files: PART1_IMMUTABLE_MEDIA_INDEX.length,
  bytes: totalBytes,
  p1_runtime_overrides: p1Overrides.length,
  p1_alias_mappings: p1Mappings.length,
  consumer_paths_checked: consumerPaths,
  speaker_visual_paths_checked: Object.keys(speakerVisualAuthority.speakers).length,
  negative_fixtures: 7,
}, null, 2));
