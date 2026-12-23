import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const target = path.join(root, "docs/ops/PART1_SEMANTIC_PATH_DISTRIBUTION_AUTHORITY.json");
const backupRoot = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-01\p1-9500-step14-semantic-authority`;
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-step14-semantic-authority");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
const sha = (value) => createHash("sha256").update(value).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const before = fs.readFileSync(target);
const authority = JSON.parse(before.toString("utf8"));
const sourceFiles = authority.source_files.map((row) => {
  const body = fs.readFileSync(path.join(root, row.relative));
  return { relative: row.relative, bytes: body.length, sha256: sha(body) };
});
authority.status = "post-step14-pacing-source-refreshed";
authority.frozen_at_utc = new Date().toISOString();
authority.source_files = sourceFiles;
authority.source_fingerprint_sha256 = sha(Buffer.from(JSON.stringify(sourceFiles)));
delete authority.authority_sha256;
authority.authority_sha256 = sha(Buffer.from(JSON.stringify(authority)));
const after = json(authority);
const report = {
  schema: "donggrol.p1_step14_semantic_authority_refresh.v1",
  mode: apply ? "apply" : "plan",
  status: apply ? "committed-preverification" : "planned",
  target: { absolute: target, before_bytes: before.length, before_sha256: sha(before), after_bytes: after.length, after_sha256: sha(after) },
  source_files: sourceFiles,
  writes_performed: false,
  recovery: null,
};
if (apply) {
  if (!confirmed) throw new Error("missing_confirmation:--confirm-step14-semantic-authority");
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(backupRoot, attemptId);
  fs.mkdirSync(backupDir, { recursive: true });
  const backup = path.join(backupDir, path.basename(target));
  fs.copyFileSync(target, backup);
  if (sha(fs.readFileSync(backup)) !== sha(before)) throw new Error("backup_readback_mismatch");
  fs.writeFileSync(target, after);
  if (sha(fs.readFileSync(target)) !== sha(after)) throw new Error("target_readback_mismatch");
  const counter = spawnSync(process.execPath, [path.join(root, "node_modules/tsx/dist/cli.mjs"), path.join(root, "scripts/audit-part1-semantic-path-count.ts")], { cwd: root, encoding: "utf8", maxBuffer: 20_000_000 });
  if (counter.status !== 0) throw new Error(`independent_counter_failed:${counter.stderr || counter.stdout}`);
  const receipt = JSON.parse(counter.stdout);
  if (receipt.pass !== true) throw new Error("independent_counter_not_passed");
  report.status = "terminal-verified";
  report.writes_performed = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, backup_sha256: sha(before) };
  report.counter = { semantic_paths: receipt.progress_normalized_semantic_paths, population_sha256: receipt.semantic_population_sha256 };
  fs.writeFileSync(path.join(backupDir, "result.json"), json(report));
}
console.log(JSON.stringify(report, null, 2));
