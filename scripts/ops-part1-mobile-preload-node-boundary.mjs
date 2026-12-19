import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-mobile-preload-node-boundary`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-mobile-preload-node-boundary");
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-mobile-preload-node-boundary");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const specs = [
  ["apps/part1/src/loaders/runtimeLoadPolicy.ts", "bfae327c14b8171577eb872a093cfd1efbdfca9f347fce672112da25bcbbab31", "policy"],
  ["scripts/templates/part1-mobile-bootstrap/runtimeLoadPolicy.ts", "bfae327c14b8171577eb872a093cfd1efbdfca9f347fce672112da25bcbbab31", "policy"],
  ["scripts/test-part1-mobile-bootstrap.ts", "9e20ad7bd819d27ee78781cbcf5f5462cebab30c39c2146b276b728239cc8720", "test"],
  ["scripts/templates/part1-mobile-bootstrap/test-part1-mobile-bootstrap.ts", "9e20ad7bd819d27ee78781cbcf5f5462cebab30c39c2146b276b728239cc8720", "test"],
];
function replaceOnce(value, before, after, label) {
  const hits = value.split(before).length - 1;
  if (hits !== 1) throw new Error(`replace_cardinality:${label}:${hits}`);
  return value.replace(before, after);
}
function transform(source, kind) {
  if (kind === "policy") {
    return replaceOnce(
      source,
      '  const policy = kind === "image" ? PART1_IMAGE_PRELOAD_POLICY : PART1_AUDIO_PRELOAD_POLICY;\n  let lastError: unknown = null;',
      '  const policy = kind === "image" ? PART1_IMAGE_PRELOAD_POLICY : PART1_AUDIO_PRELOAD_POLICY;\n  if (typeof window === "undefined") return;\n  let lastError: unknown = null;',
      "policy-node-boundary",
    );
  }
  return replaceOnce(
    source,
    'assert(sameOriginIndex >= 0 && loadingEmitIndex > sameOriginIndex, "same_origin_zero_network_before_state");',
    'assert(policy.includes(\'if (typeof window === "undefined") return;\'), "node_preload_zero_network");\nassert(sameOriginIndex >= 0 && loadingEmitIndex > sameOriginIndex, "same_origin_zero_network_before_state");',
    "test-node-boundary",
  );
}
const outputs = specs.map(([relative, expected, kind]) => {
  const absolute = path.join(ROOT, relative);
  const before = readFileSync(absolute);
  const actual = sha256(before);
  if (actual !== expected) throw new Error(`preimage_drift:${relative}:${actual}`);
  const body = transform(before.toString("utf8"), kind);
  return { relative, absolute, before, before_sha256: actual, body, after_sha256: sha256(Buffer.from(body)) };
});
const report = { schema: "donggrol.p1_mobile_preload_node_boundary.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", outputs: outputs.map(({ absolute, before, body, ...row }) => row), backup_dir: null, writes_performed: false, pass: true };
if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_PARENT, id);
  if (existsSync(backupDir)) throw new Error("backup_exists");
  mkdirSync(backupDir, { recursive: false });
  const files = [];
  for (const output of outputs) {
    const backup = path.join(backupDir, "files", output.relative);
    mkdirSync(path.dirname(backup), { recursive: true });
    copyFileSync(output.absolute, backup);
    if (sha256(readFileSync(backup)) !== output.before_sha256) throw new Error(`backup_hash_mismatch:${output.relative}`);
    files.push({ relative: output.relative, backup, bytes: output.before.length, sha256: output.before_sha256 });
  }
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_mobile_preload_node_boundary_backup.v1", attempt_id: id, files }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest, "utf8");
  for (const output of outputs) writeFileSync(output.absolute, output.body, "utf8");
  for (const output of outputs) if (sha256(readFileSync(output.absolute)) !== output.after_sha256) throw new Error(`postwrite_mismatch:${output.relative}`);
  report.backup_dir = backupDir;
  report.prechange_manifest_sha256 = sha256(Buffer.from(manifest));
  report.writes_performed = true;
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}
console.log(JSON.stringify(report, null, 2));
