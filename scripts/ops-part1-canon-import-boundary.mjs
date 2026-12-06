#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const repoRoot = path.resolve(import.meta.dirname, "..");
const backupRoot = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-14\\p1-canon-import-boundary";
const apply = process.argv.includes("--apply");
const confirmed = process.argv.includes("--confirm-part1-canon-import-boundary");
const targets = ["apps/part1/src/utils/survival.ts", "packages/app-runtime/package.json", "package.json"];
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const read = (relativePath) => fs.readFileSync(path.resolve(repoRoot, relativePath));

function buildMutations() {
  const mutations = new Map();
  const survivalPath = targets[0];
  const survival = read(survivalPath).toString("utf8");
  const unsafeImport = `import { hasCompletePart1Evidence } from "@donggrol/app-runtime";`;
  const safeImport = `import { hasCompletePart1Evidence } from "@donggrol/app-runtime/campaign-handoff";`;
  if (!survival.includes(unsafeImport) && !survival.includes(safeImport)) throw new Error("survival_import_anchor_drift");
  mutations.set(survivalPath, Buffer.from(survival.replace(unsafeImport, safeImport), "utf8"));

  const packagePath = targets[1];
  const packageJson = JSON.parse(read(packagePath).toString("utf8"));
  packageJson.exports["./campaign-handoff"] = "./src/services/campaignHandoff.ts";
  mutations.set(packagePath, Buffer.from(`${JSON.stringify(packageJson, null, 2)}\n`, "utf8"));

  const rootPackagePath = targets[2];
  const rootPackage = JSON.parse(read(rootPackagePath).toString("utf8"));
  rootPackage.scripts["ops:part1:canon-import-boundary"] = "scripts\\ops-part1-canon-import-boundary.bat";
  mutations.set(rootPackagePath, Buffer.from(`${JSON.stringify(rootPackage, null, 2)}\n`, "utf8"));
  return mutations;
}

function rowsFor(mutations) {
  return targets.map((relativePath) => {
    const before = read(relativePath);
    const after = mutations.get(relativePath);
    return {
      relative_path: relativePath,
      before_bytes: before.length,
      before_sha256: sha256(before),
      after_bytes: after.length,
      after_sha256: sha256(after),
      changed: !before.equals(after)
    };
  });
}

function writeBackup(rows) {
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const attemptRoot = path.join(backupRoot, attemptId);
  for (const row of rows) {
    const destination = path.join(attemptRoot, "files", row.relative_path);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.resolve(repoRoot, row.relative_path), destination, fs.constants.COPYFILE_EXCL);
    const copy = fs.readFileSync(destination);
    if (copy.length !== row.before_bytes || sha256(copy) !== row.before_sha256) throw new Error(`backup_readback_failed:${row.relative_path}`);
  }
  const manifest = { schema: "donggrol.p1.canon_import_boundary_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), repo_root: repoRoot, targets: rows };
  const manifestPath = path.join(attemptRoot, "manifest.prechange.json");
  fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return { attempt_root: attemptRoot, manifest_path: manifestPath, manifest_sha256: sha256(fs.readFileSync(manifestPath)) };
}

function run(command, args) {
  const result = spawnSync(command, args, { cwd: repoRoot, encoding: "utf8", shell: false });
  if (result.status !== 0) throw new Error(`verification_failed:${args.join(" ")}:${result.stderr || result.stdout}`);
  return result.stdout.trim();
}

let attemptRoot = null;
try {
  if (apply && !confirmed) throw new Error("missing_confirmation:--confirm-part1-canon-import-boundary");
  const mutations = buildMutations();
  const rows = rowsFor(mutations);
  const report = { schema: "donggrol.p1.canon_import_boundary_ops.v1", mode: apply ? "apply" : "plan", repo_root: repoRoot, backup_root: backupRoot, target_count: rows.length, target_bytes: rows.reduce((sum, row) => sum + row.before_bytes, 0), changed_count: rows.filter((row) => row.changed).length, targets: rows, required_apply_flags: ["--apply", "--confirm-part1-canon-import-boundary"], writes_performed: false };
  if (!apply) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
  } else {
    const backup = writeBackup(rows);
    attemptRoot = backup.attempt_root;
    for (const row of rows) if (row.changed) fs.writeFileSync(path.resolve(repoRoot, row.relative_path), mutations.get(row.relative_path));
    const tsxCli = path.resolve(repoRoot, "node_modules", "tsx", "dist", "cli.mjs");
    const endingTest = run(process.execPath, [tsxCli, "scripts/test-part1-endings.ts"]);
    const audit = JSON.parse(run(process.execPath, ["scripts/audit-part1-canon-lock.mjs"]));
    const afterRows = rowsFor(buildMutations());
    if (afterRows.some((row) => row.changed)) throw new Error("import_boundary_not_idempotent");
    const manifest = { schema: "donggrol.p1.canon_import_boundary_apply.v1", status: "committed-precleanup", applied_at_utc: new Date().toISOString(), backup, verification: { ending_test: endingTest, audit }, after_targets: afterRows };
    const manifestPath = path.join(attemptRoot, "manifest.json");
    fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    process.stdout.write(`${JSON.stringify({ ...report, writes_performed: true, backup, verification: manifest.verification, manifest_path: manifestPath, manifest_sha256: sha256(fs.readFileSync(manifestPath)) }, null, 2)}\n`);
  }
} catch (error) {
  if (attemptRoot) fs.writeFileSync(path.join(attemptRoot, "failure.json"), `${JSON.stringify({ schema: "donggrol.p1.canon_import_boundary_failure.v1", status: "failed-closed committed", failed_at_utc: new Date().toISOString(), error: error instanceof Error ? error.message : String(error) }, null, 2)}\n`, "utf8");
  process.stderr.write(`${JSON.stringify({ pass: false, attempt_root: attemptRoot, error: error instanceof Error ? error.message : String(error) })}\n`);
  process.exitCode = 1;
}
