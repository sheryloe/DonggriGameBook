import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const value = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : null;
};
const apply = args.includes("--apply");
const manifestPath = path.resolve(value("--manifest") ?? "");
const targetPath = path.resolve(
  value("--target") ??
    "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json",
);
const planPath = path.resolve(value("--plan-file") ?? "immutable-index-plan.json");
const receiptPath = path.resolve(
  value("--receipt-file") ?? "immutable-index-apply-receipt.json",
);
const backupRoot = value("--backup-root")
  ? path.resolve(value("--backup-root"))
  : null;
const sha256 = (bytes) =>
  createHash("sha256").update(bytes).digest("hex");
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
const mimeByExtension = new Map([
  [".jpg", "image/jpeg"],
  [".mp3", "audio/mpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
]);

function readManifest() {
  const bytes = fs.readFileSync(manifestPath);
  const manifest = JSON.parse(bytes);
  if (manifest.schema !== "donggrol.p1_cloudflare_upload_manifest.v1")
    throw new Error("manifest_schema_mismatch");
  if (manifest.deploy_status !== "not_uploaded")
    throw new Error("manifest_deploy_status_mismatch");
  if (manifest.rows.length !== manifest.files)
    throw new Error("manifest_file_count_mismatch");
  if (
    manifest.rows.reduce((sum, row) => sum + row.bytes, 0) !== manifest.bytes
  )
    throw new Error("manifest_byte_count_mismatch");
  if (manifest.object_prefix !== `p1/${manifest.closure_sha256.slice(0, 16)}`)
    throw new Error("manifest_prefix_mismatch");
  const runtimePaths = new Set();
  const objectKeys = new Set();
  for (const row of manifest.rows) {
    const sourcePath = String(row.source_path).replaceAll("\\", "/");
    if (!sourcePath.startsWith("public/"))
      throw new Error(`source_outside_public:${sourcePath}`);
    const runtimePath = `/${sourcePath.slice("public/".length)}`;
    if (runtimePaths.has(runtimePath))
      throw new Error(`duplicate_runtime_path:${runtimePath}`);
    if (objectKeys.has(row.object_key))
      throw new Error(`duplicate_object_key:${row.object_key}`);
    runtimePaths.add(runtimePath);
    objectKeys.add(row.object_key);
    const extension = path.extname(sourcePath).toLowerCase();
    if (!mimeByExtension.has(extension))
      throw new Error(`unknown_mime_extension:${extension}`);
    const localPath = path.resolve(sourcePath);
    const localBytes = fs.readFileSync(localPath);
    if (localBytes.length !== row.bytes)
      throw new Error(`source_byte_mismatch:${sourcePath}`);
    if (sha256(localBytes) !== row.sha256)
      throw new Error(`source_hash_mismatch:${sourcePath}`);
    if (!String(row.object_key).startsWith(`${manifest.object_prefix}/`))
      throw new Error(`object_prefix_mismatch:${row.object_key}`);
  }
  return { manifest, manifestSha256: sha256(bytes) };
}

function buildSuccessor(manifest, manifestSha256) {
  return {
    schema: "donggrol.p1_immutable_media_index.v1",
    status: "provisional-local-not-uploaded",
    generated_from: manifestPath.replaceAll("\\", "/"),
    source_manifest_sha256: manifestSha256,
    source_manifest_schema: manifest.schema,
    source_deploy_status: manifest.deploy_status,
    object_prefix: manifest.object_prefix,
    closure_sha256: manifest.closure_sha256,
    files: manifest.files,
    bytes: manifest.bytes,
    rows: manifest.rows.map((row) => {
      const sourcePath = String(row.source_path).replaceAll("\\", "/");
      return {
        runtime_path: `/${sourcePath.slice("public/".length)}`,
        object_key: row.object_key,
        bytes: row.bytes,
        sha256: row.sha256,
        mime: mimeByExtension.get(path.extname(sourcePath).toLowerCase()),
      };
    }),
  };
}

const { manifest, manifestSha256 } = readManifest();
const targetBefore = fs.readFileSync(targetPath);
const successorBytes = Buffer.from(json(buildSuccessor(manifest, manifestSha256)));
const planCore = {
  schema: "donggrol.p1_immutable_index_successor_plan.v1",
  manifest_path: manifestPath,
  manifest_sha256: manifestSha256,
  target_path: targetPath,
  target_before_sha256: sha256(targetBefore),
  successor_sha256: sha256(successorBytes),
  object_prefix: manifest.object_prefix,
  closure_sha256: manifest.closure_sha256,
  files: manifest.files,
  bytes: manifest.bytes,
};
const planDigest = sha256(Buffer.from(JSON.stringify(planCore)));

if (!apply) {
  fs.writeFileSync(
    planPath,
    json({ ...planCore, plan_digest: planDigest }),
    { flag: "wx" },
  );
  console.log(json({ pass: true, mode: "plan", ...planCore, plan_digest: planDigest }));
  process.exit(0);
}

if (!backupRoot) throw new Error("backup_root_required");
const frozenPlan = JSON.parse(fs.readFileSync(planPath));
if (frozenPlan.plan_digest !== planDigest) throw new Error("plan_digest_mismatch");
if (sha256(fs.readFileSync(targetPath)) !== frozenPlan.target_before_sha256)
  throw new Error("target_cas_mismatch");
if (fs.existsSync(backupRoot)) throw new Error("backup_collision");
fs.mkdirSync(backupRoot, { recursive: false });
const backupPath = path.join(backupRoot, path.basename(targetPath));
fs.copyFileSync(targetPath, backupPath, fs.constants.COPYFILE_EXCL);
if (sha256(fs.readFileSync(backupPath)) !== frozenPlan.target_before_sha256)
  throw new Error("backup_hash_mismatch");
if (sha256(fs.readFileSync(targetPath)) !== frozenPlan.target_before_sha256)
  throw new Error("target_cas_changed_before_write");
fs.writeFileSync(targetPath, successorBytes);
const readback = fs.readFileSync(targetPath);
if (sha256(readback) !== frozenPlan.successor_sha256)
  throw new Error("readback_hash_mismatch");
const parsed = JSON.parse(readback);
if (
  parsed.files !== manifest.files ||
  parsed.bytes !== manifest.bytes ||
  parsed.object_prefix !== manifest.object_prefix ||
  parsed.closure_sha256 !== manifest.closure_sha256 ||
  parsed.source_manifest_sha256 !== manifestSha256 ||
  parsed.rows.length !== manifest.rows.length
)
  throw new Error("readback_contract_mismatch");
const receipt = {
  schema: "donggrol.p1_immutable_index_successor_receipt.v1",
  pass: true,
  plan_digest: planDigest,
  manifest_sha256: manifestSha256,
  target_before_sha256: frozenPlan.target_before_sha256,
  target_after_sha256: sha256(readback),
  backup_path: backupPath,
  backup_sha256: sha256(fs.readFileSync(backupPath)),
  object_prefix: parsed.object_prefix,
  closure_sha256: parsed.closure_sha256,
  files: parsed.files,
  bytes: parsed.bytes,
  mime_types: [...new Set(parsed.rows.map((row) => row.mime))].sort(),
};
fs.writeFileSync(receiptPath, json(receipt), { flag: "wx" });
console.log(json(receipt));
