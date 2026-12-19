import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-mobile-bootstrap-correction`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-mobile-bootstrap-correction");
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-mobile-bootstrap-correction");
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const targets = [
  "scripts/test-part1-mobile-bootstrap.ts",
  "scripts/templates/part1-mobile-bootstrap/test-part1-mobile-bootstrap.ts",
];
const expected = "759f69541b35e868a9cdfb4b987d3b1d1c3f9a4a360bce3d86fc02b72b6c1ffa";
const outputs = targets.map((relative) => {
  const absolute = path.join(ROOT, relative);
  const before = readFileSync(absolute);
  const actual = sha256(before);
  if (actual !== expected) throw new Error(`preimage_drift:${relative}:${actual}`);
  const source = before.toString("utf8");
  const needle = 'from "../../apps/part1/src/loaders/runtimeLoadPolicy";';
  if (source.split(needle).length - 1 !== 1) throw new Error(`replace_cardinality:${relative}`);
  const body = source.replace(needle, 'from "../apps/part1/src/loaders/runtimeLoadPolicy";');
  return { relative, absolute, before, body, bytes: Buffer.byteLength(body), sha256: sha256(Buffer.from(body)) };
});
const report = { schema: "donggrol.p1_mobile_bootstrap_correction.v1", mode: APPLY ? "apply" : "plan", status: APPLY ? "committed-preverification" : "planned", failure: "test_harness_import_path", outputs: outputs.map(({ absolute, before, body, ...row }) => row), writes_performed: false, backup_dir: null, pass: true };
if (APPLY) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_PARENT, attemptId);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(backupDir, { recursive: false });
  const files = [];
  for (const output of outputs) {
    const backup = path.join(backupDir, "files", output.relative);
    mkdirSync(path.dirname(backup), { recursive: true });
    copyFileSync(output.absolute, backup);
    if (sha256(readFileSync(backup)) !== expected) throw new Error(`backup_hash_mismatch:${output.relative}`);
    files.push({ relative: output.relative, backup, bytes: output.before.length, sha256: expected });
  }
  const manifestText = `${JSON.stringify({ schema: "donggrol.p1_mobile_bootstrap_correction_backup.v1", attempt_id: attemptId, files }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifestText, "utf8");
  for (const output of outputs) writeFileSync(output.absolute, output.body, "utf8");
  for (const output of outputs) if (sha256(readFileSync(output.absolute)) !== output.sha256) throw new Error(`postwrite_mismatch:${output.relative}`);
  report.writes_performed = true;
  report.backup_dir = backupDir;
  report.prechange_manifest_sha256 = sha256(Buffer.from(manifestText));
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
}
console.log(JSON.stringify(report, null, 2));
