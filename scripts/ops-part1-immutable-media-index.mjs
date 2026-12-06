import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTROL_ROOT = path.resolve(ROOT, "..", "..", "storage", "codex-control");
const SOURCE_MANIFEST = path.join(CONTROL_ROOT, "reports", "DonggrolGameBook", "2026-08-14", "p1-cloudflare-staging-handoff", "upload-manifest.json");
const TEMPLATE_ROOT = path.join(ROOT, "scripts", "templates", "part1-immutable-media-index");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-immutable-media-index`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-immutable-media-index");

const EXPECTED = Object.freeze({
  sourceManifest: "a8f53e0c1814f594027a44a8b95bbefa01364212052758e947073e591d547453",
  runtime: "eb6ba34e3bd5a2f66a5f904f91deb34015fda32fd169503922d4f343f8f0a106",
  appRuntimeIndex: "0838fafa3868c6a05c409d4c7c23e8366e98aa3ef4d1f84dc5d08eb583b34913",
  contentLoader: "24832f5478263fe50688b62648e00b78d2bc7be135fd1ada256668b1a48e184f",
  battle: "ff72f54792fad3921f1c1dec3fd6fb7bd13b39831e3706ed78b4be84bde3d957",
  packageJson: "e8c8dea2cb16af71b628caf7fd7815d9f8970fc5c6504f705cc40e54679177a4",
  runtimeOverrides: "bf2dc6a06537b0ad3cb705354f514cd9332156c77fbd3e2412ce70194ed113a0",
});

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-immutable-media-index");

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const toLf = (value) => value.replace(/\r\n/gu, "\n");
const withEol = (value, before) => before.includes("\r\n") ? value.replace(/\n/gu, "\r\n") : value;

function assertInside(parent, child, label) {
  const relative = path.relative(path.resolve(parent), path.resolve(child));
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) throw new Error(`path_boundary:${label}:${child}`);
}

function replaceOnce(value, before, after, label) {
  const first = value.indexOf(before);
  if (first < 0 || value.indexOf(before, first + before.length) >= 0) throw new Error(`replace_cardinality:${label}`);
  return `${value.slice(0, first)}${after}${value.slice(first + before.length)}`;
}

function mimeFor(file) {
  const mime = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    ".webp": "image/webp",
    ".mp3": "audio/mpeg",
  }[path.extname(file).toLowerCase()];
  if (!mime) throw new Error(`unsupported_media_mime:${file}`);
  return mime;
}

const existingTargets = [
  ["runtime", "packages/app-runtime/src/assets/part1RuntimeAssetUrls.ts", EXPECTED.runtime],
  ["appRuntimeIndex", "packages/app-runtime/src/index.ts", EXPECTED.appRuntimeIndex],
  ["contentLoader", "apps/part1/src/loaders/contentLoader.ts", EXPECTED.contentLoader],
  ["battle", "apps/part1/src/screens/BattleScreen.tsx", EXPECTED.battle],
  ["packageJson", "package.json", EXPECTED.packageJson],
];
const newTargets = [
  "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json",
  "packages/app-runtime/src/assets/part1ImmutableMediaIndex.ts",
  "scripts/test-part1-immutable-media-index.ts",
];

const current = new Map();
for (const [label, relative, expected] of existingTargets) {
  const absolute = path.join(ROOT, relative);
  assertInside(ROOT, absolute, label);
  const bytes = readFileSync(absolute);
  const actual = sha256(bytes);
  if (actual !== expected) throw new Error(`preimage_drift:${label}:${actual}`);
  current.set(label, { absolute, relative, raw: bytes.toString("utf8"), bytes, sha256: actual });
}
for (const relative of newTargets) {
  const absolute = path.join(ROOT, relative);
  assertInside(ROOT, absolute, relative);
  if (existsSync(absolute)) throw new Error(`new_path_exists:${relative}`);
}
if (sha256(readFileSync(SOURCE_MANIFEST)) !== EXPECTED.sourceManifest) throw new Error("source_manifest_drift");
if (sha256(readFileSync(path.join(ROOT, "packages/app-runtime/src/assets/runtimeArtOverrides.json"))) !== EXPECTED.runtimeOverrides) throw new Error("runtime_overrides_drift");

const source = JSON.parse(readFileSync(SOURCE_MANIFEST, "utf8"));
if (source.deploy_status !== "not_uploaded" || source.files !== 125 || source.rows.length !== 125) throw new Error("source_manifest_contract_drift");
const rows = source.rows.map((row) => {
  const runtimePath = `/${row.source_path.replace(/^public\//u, "")}`;
  if (row.object_key !== `${source.object_prefix}${runtimePath}`) throw new Error(`object_key_prefix_mismatch:${runtimePath}`);
  const sourcePath = path.join(ROOT, row.source_path);
  assertInside(path.join(ROOT, "public"), sourcePath, runtimePath);
  const bytes = readFileSync(sourcePath);
  if (bytes.length !== row.bytes || sha256(bytes) !== row.sha256) throw new Error(`source_media_drift:${runtimePath}`);
  return { runtime_path: runtimePath, object_key: row.object_key, bytes: row.bytes, sha256: row.sha256, mime: mimeFor(runtimePath) };
});
if (new Set(rows.map((row) => row.runtime_path)).size !== rows.length) throw new Error("duplicate_runtime_path");
if (rows.reduce((sum, row) => sum + row.bytes, 0) !== source.bytes) throw new Error("source_total_bytes_mismatch");

const indexJson = `${JSON.stringify({
  schema: "donggrol.p1_immutable_media_index.v1",
  status: "provisional-local-not-uploaded",
  generated_from: path.relative(ROOT, SOURCE_MANIFEST).replaceAll("\\", "/"),
  source_manifest_sha256: EXPECTED.sourceManifest,
  source_manifest_schema: source.schema,
  source_deploy_status: source.deploy_status,
  object_prefix: source.object_prefix,
  closure_sha256: source.closure_sha256,
  files: source.files,
  bytes: source.bytes,
  rows,
}, null, 2)}\n`;

const runtimeBefore = current.get("runtime").raw;
let runtime = toLf(runtimeBefore);
runtime = replaceOnce(runtime,
  'import { normalizePart1AssetBaseUrl, resolvePart1AssetUrl } from "./part1AssetBaseUrl";',
  'import { normalizePart1AssetBaseUrl, resolvePart1AssetUrl } from "./part1AssetBaseUrl";\nimport { assertPart1ImmutableMediaPath } from "./part1ImmutableMediaIndex";',
  "runtime-import");
runtime = replaceOnce(runtime,
  "  return resolvePart1AssetUrl(PART1_PUBLIC_ASSET_BASE_URL, path);",
  "  const validatedPath = resolvePart1AssetUrl(null, path);\n  assertPart1ImmutableMediaPath(validatedPath);\n  return resolvePart1AssetUrl(PART1_PUBLIC_ASSET_BASE_URL, validatedPath);",
  "runtime-index-enforcement");
runtime = withEol(runtime, runtimeBefore);

const appIndexBefore = current.get("appRuntimeIndex").raw;
let appIndex = toLf(appIndexBefore);
appIndex = replaceOnce(appIndex,
  'export {\n  resolvePart1RuntimeArtUrl,\n  resolvePart1RuntimeAssetUrl\n} from "./assets/part1RuntimeAssetUrls";',
  'export {\n  resolvePart1RuntimeArtUrl,\n  resolvePart1RuntimeAssetUrl\n} from "./assets/part1RuntimeAssetUrls";\nexport {\n  PART1_IMMUTABLE_MEDIA_INDEX,\n  PART1_IMMUTABLE_MEDIA_INDEX_METADATA,\n  assertPart1ImmutableMediaPath,\n  part1ImmutableMediaEntry\n} from "./assets/part1ImmutableMediaIndex";\nexport type { Part1ImmutableMediaEntry, Part1ImmutableMediaIndexMetadata } from "./assets/part1ImmutableMediaIndex";',
  "app-runtime-index-export");
appIndex = withEol(appIndex, appIndexBefore);

const loaderBefore = current.get("contentLoader").raw;
let loader = toLf(loaderBefore);
loader = replaceOnce(loader,
  '      const filename = mapping.filename_target?.trim() || `${mapping.art_key_final}.webp`;\n      const assetPath = `/generated/images/${filename}`;',
  '      const filename = mapping.filename_target?.trim();\n      if (!filename) continue;\n      const assetPath = `/generated/images/${filename}`;',
  "loader-manifest-filename");
loader = replaceOnce(loader,
  '        this.artPathGlobal.get(key) ??\n        this.artPathGlobal.get(finalKey) ??\n        `/generated/images/${finalKey}.webp`;\n      return resolvePart1RuntimeAssetUrl(assetPath);',
  '        this.artPathGlobal.get(key) ??\n        this.artPathGlobal.get(finalKey) ??\n        null;\n      return assetPath ? resolvePart1RuntimeAssetUrl(assetPath) : null;',
  "loader-final-key-fallback");
loader = replaceOnce(loader,
  '      if (altKey) {\n        return resolvePart1RuntimeAssetUrl(this.artPathGlobal.get(altKey) ?? `/generated/images/${altKey}.webp`);\n      }',
  '      const altPath = altKey ? this.artPathGlobal.get(altKey) : null;\n      if (altPath) return resolvePart1RuntimeAssetUrl(altPath);',
  "loader-portrait-fallback");
loader = replaceOnce(loader,
  '      if (altKey) return resolvePart1RuntimeAssetUrl(this.artPathGlobal.get(altKey) ?? `/generated/images/${altKey}.webp`);',
  '      const altPath = altKey ? this.artPathGlobal.get(altKey) : null;\n      if (altPath) return resolvePart1RuntimeAssetUrl(altPath);',
  "loader-threat-fallback");
loader = withEol(loader, loaderBefore);

const battleBefore = current.get("battle").raw;
let battle = toLf(battleBefore);
battle = replaceOnce(battle,
  '      ENEMY_ART_KEY_MAP[enemyId] ?? artKey,\n      `/generated/images/threat_${enemyId}.webp`\n    );',
  '      ENEMY_ART_KEY_MAP[enemyId] ?? artKey,\n    );',
  "battle-extension-fallback");
battle = withEol(battle, battleBefore);

const packageBefore = current.get("packageJson").raw;
let packageJson = toLf(packageBefore);
packageJson = replaceOnce(packageJson,
  '    "qa:part1:visual-payload": "node scripts/audit-part1-visual-payload.mjs",',
  '    "qa:part1:visual-payload": "node scripts/audit-part1-visual-payload.mjs",\n    "qa:part1:asset-url-hardening": "npx tsx scripts/test-part1-asset-base-url.ts",\n    "qa:part1:immutable-media-index": "npx tsx scripts/test-part1-immutable-media-index.ts",',
  "package-qa-scripts");
packageJson = replaceOnce(packageJson,
  '    "ops:part1:asset-base-url": "scripts\\\\ops-part1-asset-base-url.bat",',
  '    "ops:part1:asset-base-url": "scripts\\\\ops-part1-asset-base-url.bat",\n    "ops:part1:immutable-media-index": "scripts\\\\ops-part1-immutable-media-index.bat",',
  "package-ops-script");
packageJson = replaceOnce(packageJson,
  ' && npm run qa:part1:choice-resource-repeat-safety",',
  ' && npm run qa:part1:choice-resource-repeat-safety && npm run qa:part1:asset-url-hardening && npm run qa:part1:immutable-media-index",',
  "package-content-guard");
packageJson = withEol(packageJson, packageBefore);

const adapterTemplate = readFileSync(path.join(TEMPLATE_ROOT, "part1ImmutableMediaIndex.ts"), "utf8");
const testTemplate = readFileSync(path.join(TEMPLATE_ROOT, "test-part1-immutable-media-index.ts"), "utf8");
const outputs = [
  ["packages/app-runtime/src/assets/part1RuntimeAssetUrls.ts", runtime],
  ["packages/app-runtime/src/index.ts", appIndex],
  ["apps/part1/src/loaders/contentLoader.ts", loader],
  ["apps/part1/src/screens/BattleScreen.tsx", battle],
  ["package.json", packageJson],
  ["packages/app-runtime/src/assets/part1ImmutableMediaIndex.json", indexJson],
  ["packages/app-runtime/src/assets/part1ImmutableMediaIndex.ts", adapterTemplate],
  ["scripts/test-part1-immutable-media-index.ts", testTemplate],
].map(([relative, body]) => ({ relative, path: path.join(ROOT, relative), body, bytes: Buffer.byteLength(body), sha256: sha256(Buffer.from(body)) }));

const report = {
  schema: "donggrol.p1_immutable_media_index_operation.v1",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  provisional_local: true,
  source_manifest: { path: SOURCE_MANIFEST, sha256: EXPECTED.sourceManifest, deploy_status: source.deploy_status, files: source.files, bytes: source.bytes, object_prefix: source.object_prefix, closure_sha256: source.closure_sha256 },
  outputs: outputs.map(({ body, path: absolute, ...row }) => row),
  changed_runtime_files: 4,
  p2_p4_changed: false,
  writes_performed: false,
  backup_dir: null,
  pass: true,
};

if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_PARENT, attemptId);
  assertInside(BACKUP_PARENT, backupDir, "backup-attempt");
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: false });
  const backedUp = [];
  for (const [, relative] of existingTargets) {
    const sourcePath = path.join(ROOT, relative);
    const backupPath = path.join(backupDir, "files", relative);
    mkdirSync(path.dirname(backupPath), { recursive: true });
    copyFileSync(sourcePath, backupPath);
    const hash = sha256(readFileSync(backupPath));
    if (hash !== sha256(readFileSync(sourcePath))) throw new Error(`backup_hash_mismatch:${relative}`);
    backedUp.push({ relative, source: sourcePath, backup: backupPath, bytes: readFileSync(backupPath).length, sha256: hash });
  }
  const prechange = { schema: "donggrol.p1_immutable_media_index_backup.v1", attempt_id: attemptId, source_manifest: report.source_manifest, files: backedUp, new_paths: newTargets.map((relative) => ({ relative, existed_before: false })) };
  const prechangeText = `${JSON.stringify(prechange, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), prechangeText, "utf8");
  const prechangeManifestSha256 = sha256(Buffer.from(prechangeText));
  for (const output of outputs) {
    mkdirSync(path.dirname(output.path), { recursive: true });
    writeFileSync(output.path, output.body, "utf8");
  }
  for (const output of outputs) {
    const bytes = readFileSync(output.path);
    if (bytes.length !== output.bytes || sha256(bytes) !== output.sha256) throw new Error(`postwrite_mismatch:${output.relative}`);
  }
  report.writes_performed = true;
  report.backup_dir = backupDir;
  report.prechange_manifest_sha256 = prechangeManifestSha256;
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify(report, null, 2));
