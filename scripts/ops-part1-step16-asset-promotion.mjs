import { createHash, randomUUID } from "node:crypto";
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTROL_MANIFEST = path.resolve(ROOT, "..", "..", "storage", "codex-control", "reports", "DonggrolGameBook", "2026-08-22", "p1-web-responsive-handoff", "upload-manifest.json");
const QUEUE_PATH = path.join(ROOT, "docs", "ops", "PART1_STEP16_VISUAL_QUEUE.json");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-01\p1-9500-step16-asset-promotion`;
const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-p1-step16-asset-promotion");
if (APPLY !== CONFIRM) throw new Error("apply_requires_exact_confirmation");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const readJson = (absolute) => JSON.parse(readFileSync(absolute, "utf8"));
const inside = (parent, child) => {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`path_boundary:${child}`);
};
const chapterFor = (row) => {
  const match = /_ch(0[1-5])(?:_|$)/iu.exec(row.asset_id);
  if (match) return `CH${match[1]}`;
  if (row.category === "ending") return "CH05";
  if (row.asset_id === "boss_editing_aberration") return "CH01";
  if (row.asset_id === "boss_cheongeum") return "CH02";
  if (row.asset_id === "boss_glassgarden") return "CH03";
  throw new Error(`chapter_unresolved:${row.asset_id}`);
};

const queueBytes = readFileSync(QUEUE_PATH);
const queue = JSON.parse(queueBytes.toString("utf8"));
if (!queue.pass || queue.queue_count !== 48 || queue.disposition_counts?.review_candidate !== 31) throw new Error("queue_contract_drift");
const selected = queue.rows.filter((row) => row.disposition === "review_candidate").map((row) => {
  const source = path.resolve(row.candidate_path);
  const bytes = readFileSync(source);
  if (bytes.length !== row.observed_bytes || sha256(bytes) !== row.observed_sha256) throw new Error(`candidate_drift:${row.asset_id}`);
  const filename = `${row.asset_id}_step16_v01.webp`;
  const relative = `public/generated/images/${filename}`;
  const target = path.join(ROOT, relative);
  inside(path.join(ROOT, "public", "generated", "images"), target);
  if (existsSync(target)) throw new Error(`target_exists:${relative}`);
  return { ...row, chapter_id: chapterFor(row), source, target, relative, filename, runtime_path: `/generated/images/${filename}` };
});
if (new Set(selected.map((row) => row.asset_id)).size !== 31 || new Set(selected.map((row) => row.target)).size !== 31) throw new Error("selection_duplicate");

const mutable = [
  "packages/app-runtime/src/assets/part1RuntimeArtOverrides.json",
  "packages/app-runtime/src/assets/runtimeArtOverrides.json",
  "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json",
  "public/runtime-content/runtime-asset-manifest.json",
  "apps/part1/src/content/runtimeClosure.json",
  "public/media-rights.json",
].map((relative) => ({ relative, absolute: path.join(ROOT, relative) }));
mutable.push({ relative: path.relative(ROOT, CONTROL_MANIFEST).replaceAll("\\", "/"), absolute: CONTROL_MANIFEST });
for (const file of mutable) if (!existsSync(file.absolute)) throw new Error(`missing_mutable:${file.relative}`);

const updateOverrides = (source) => {
  const next = structuredClone(source);
  for (const asset of selected) {
    const retained = [];
    for (const mapping of next.mappings) {
      if (mapping.chapter_id !== asset.chapter_id || !mapping.runtime_art_keys.includes(asset.asset_id)) {
        retained.push(mapping);
        continue;
      }
      const keys = mapping.runtime_art_keys.filter((key) => key !== asset.asset_id);
      if (keys.length) retained.push({ ...mapping, runtime_art_keys: keys });
    }
    retained.push({ chapter_id: asset.chapter_id, runtime_art_keys: [asset.asset_id], src: asset.runtime_path });
    next.mappings = retained;
  }
  return next;
};

const updateAliasManifest = (source) => {
  const next = structuredClone(source);
  next.generated_at = new Date().toISOString();
  for (const asset of selected) {
    if (!next.known_art_keys.includes(asset.asset_id)) next.known_art_keys.push(asset.asset_id);
    const existing = next.mappings.find((row) => row.chapter_id === asset.chapter_id && row.runtime_art_key === asset.asset_id);
    const projection = { chapter_id: asset.chapter_id, runtime_art_key: asset.asset_id, asset_id: asset.asset_id, art_key_final: asset.asset_id, filename_target: asset.filename };
    if (existing) Object.assign(existing, projection);
    else next.mappings.push(projection);
  }
  next.known_art_keys.sort((a, b) => a.localeCompare(b, "en"));
  next.mappings.sort((a, b) => `${a.chapter_id}:${a.runtime_art_key}`.localeCompare(`${b.chapter_id}:${b.runtime_art_key}`, "en"));
  return next;
};

const manifest = readJson(CONTROL_MANIFEST);
if (manifest.deploy_status !== "not_uploaded") throw new Error("manifest_not_local");
const addedRows = selected.map((asset) => ({ source_path: asset.relative.replaceAll("\\", "/"), object_key: "", bytes: asset.observed_bytes, sha256: asset.observed_sha256 }));
const rows = [...manifest.rows, ...addedRows].sort((a, b) => a.source_path.localeCompare(b.source_path, "en"));
if (new Set(rows.map((row) => row.source_path)).size !== rows.length) throw new Error("manifest_duplicate_path");
const closureRows = rows.map((row) => ({ path: row.source_path.slice(6), url: row.source_path.slice(6), bytes: row.bytes, sha256: row.sha256 }));
const closureSha256 = sha256(Buffer.from(JSON.stringify(closureRows)));
const objectPrefix = `p1/${closureSha256.slice(0, 16)}`;
for (const row of rows) row.object_key = `${objectPrefix}${row.source_path.slice(6)}`;
const totalBytes = rows.reduce((sum, row) => sum + row.bytes, 0);
const nextManifest = { ...manifest, generated_at: new Date().toISOString(), object_prefix: objectPrefix, closure_sha256: closureSha256, files: rows.length, bytes: totalBytes, rows };
const manifestText = json(nextManifest);
const manifestSha256 = sha256(Buffer.from(manifestText));

const oldIndex = readJson(path.join(ROOT, "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json"));
const nextIndex = {
  ...oldIndex,
  source_manifest_sha256: manifestSha256,
  object_prefix: objectPrefix,
  closure_sha256: closureSha256,
  files: rows.length,
  bytes: totalBytes,
  rows: rows.map((row) => ({
    runtime_path: row.source_path.slice(6),
    object_key: row.object_key,
    bytes: row.bytes,
    sha256: row.sha256,
    mime: row.source_path.endsWith(".webp")
      ? "image/webp"
      : oldIndex.rows.find((old) => old.runtime_path === row.source_path.slice(6))?.mime,
  })),
};
if (nextIndex.rows.some((row) => !row.mime)) throw new Error("immutable_index_mime_missing");

const runtimeClosure = readJson(path.join(ROOT, "apps/part1/src/content/runtimeClosure.json"));
runtimeClosure.content_version = `${runtimeClosure.content_version.slice(0, runtimeClosure.content_version.lastIndexOf("-") + 1)}${closureSha256.slice(0, 16)}`;
runtimeClosure.media = { schema: nextIndex.schema, source_manifest_sha256: manifestSha256, object_prefix: objectPrefix, closure_sha256: closureSha256, files: rows.length, bytes: totalBytes };
const rights = readJson(path.join(ROOT, "public/media-rights.json"));
rights.closure_sha256 = closureSha256;
rights.files = rows.length;
rights.counts.images += selected.length;

const outputs = new Map([
  ["packages/app-runtime/src/assets/part1RuntimeArtOverrides.json", json(updateOverrides(readJson(path.join(ROOT, "packages/app-runtime/src/assets/part1RuntimeArtOverrides.json"))))],
  ["packages/app-runtime/src/assets/runtimeArtOverrides.json", json(updateOverrides(readJson(path.join(ROOT, "packages/app-runtime/src/assets/runtimeArtOverrides.json"))))],
  ["packages/app-runtime/src/assets/part1ImmutableMediaIndex.json", json(nextIndex)],
  ["public/runtime-content/runtime-asset-manifest.json", json(updateAliasManifest(readJson(path.join(ROOT, "public/runtime-content/runtime-asset-manifest.json"))))],
  ["apps/part1/src/content/runtimeClosure.json", json(runtimeClosure)],
  ["public/media-rights.json", json(rights)],
  [path.relative(ROOT, CONTROL_MANIFEST).replaceAll("\\", "/"), manifestText],
]);

const report = {
  schema: "donggrol.p1_step16_asset_promotion.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  queue_sha256: sha256(queueBytes),
  selected_assets: selected.length,
  added_bytes: selected.reduce((sum, row) => sum + row.observed_bytes, 0),
  media_closure: { files: rows.length, bytes: totalBytes, closure_sha256: closureSha256, object_prefix: objectPrefix, source_manifest_sha256: manifestSha256 },
  targets: selected.map((row) => ({ asset_id: row.asset_id, chapter_id: row.chapter_id, source: row.source, target: row.relative, bytes: row.observed_bytes, sha256: row.observed_sha256 })),
  mutable_files: [...outputs].map(([relative, body]) => ({ relative, before_sha256: sha256(readFileSync(relative.startsWith("../") ? CONTROL_MANIFEST : path.join(ROOT, relative))), after_sha256: sha256(Buffer.from(body)), after_bytes: Buffer.byteLength(body) })),
  backup_dir: null,
  writes_performed: false,
  pass: true,
};

if (APPLY) {
  mkdirSync(BACKUP_ROOT, { recursive: true });
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attempt);
  inside(BACKUP_ROOT, backupDir);
  mkdirSync(backupDir, { recursive: false });
  for (const file of mutable) {
    const backup = path.join(backupDir, "preimages", file.relative.replaceAll("../", "control-plane/"));
    mkdirSync(path.dirname(backup), { recursive: true });
    copyFileSync(file.absolute, backup, constants.COPYFILE_EXCL);
    if (sha256(readFileSync(backup)) !== sha256(readFileSync(file.absolute))) throw new Error(`backup_hash_mismatch:${file.relative}`);
  }
  for (const asset of selected) copyFileSync(asset.source, asset.target, constants.COPYFILE_EXCL);
  for (const [relative, body] of outputs) writeFileSync(relative.startsWith("../") ? CONTROL_MANIFEST : path.join(ROOT, relative), body, "utf8");
  for (const asset of selected) if (sha256(readFileSync(asset.target)) !== asset.observed_sha256) throw new Error(`copy_verify_failed:${asset.asset_id}`);
  report.status = "committed-preverification";
  report.backup_dir = backupDir;
  report.writes_performed = true;
  writeFileSync(path.join(backupDir, "result.json"), json(report), { encoding: "utf8", flag: "wx" });
}

console.log(json(report));
