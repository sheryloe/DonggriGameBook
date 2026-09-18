#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-item-semantics`;
const CONFIRM = "--confirm-part1-item-semantics";
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes(CONFIRM);
const SELF_TEST = process.argv.includes("--self-test");
const ALLOWED = new Set(["--apply", CONFIRM, "--self-test"]);
const TARGETS = [
  "package.json",
  "private/content/data/inventory.items.json",
  "private/content/data/loot_tables.json",
  "private/content/data/enemy.registry.json",
  "private/content/data/part1.item-semantic-authority.json",
  "public/runtime-content/game-content-pack.json",
  "apps/part1/src/types/game.ts",
  "apps/part1/src/utils/itemSemantics.ts",
  "apps/part1/src/utils/survival.ts",
  "apps/part1/src/store/gameStore.ts",
  "apps/part1/src/screens/SafehouseScreen.tsx",
  "apps/part1/src/screens/EventScreen.tsx",
  "apps/part1/src/engine/eventRunner.ts",
  "scripts/test-part1-item-runtime-contract.ts",
  "scripts/audit-part1-item-semantics.mjs",
  "scripts/ops-part1-item-semantics.mjs",
  "scripts/ops-part1-item-semantics.bat",
];

for (const arg of process.argv.slice(2)) if (!ALLOWED.has(arg)) throw new Error(`unknown_argument:${arg}`);
if (SELF_TEST && (APPLY || CONFIRMED)) throw new Error("self_test_must_not_apply");
if (CONFIRMED && !APPLY) throw new Error("confirmation_without_apply");
if (APPLY && !CONFIRMED) throw new Error(`missing_confirmation:${CONFIRM}`);

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
function bounded(path, parent, label) {
  const rel = relative(resolve(parent), resolve(path));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`path_boundary:${label}:${path}`);
}
function targetPath(relativePath) {
  const path = resolve(ROOT, ...relativePath.split("/"));
  bounded(path, ROOT, relativePath);
  return path;
}
function rows() {
  return TARGETS.map((relativePath) => {
    const path = targetPath(relativePath);
    if (!existsSync(path)) return { relative_path: relativePath, existed: false, bytes: 0, sha256: null };
    const content = readFileSync(path);
    return { relative_path: relativePath, existed: true, bytes: content.length, sha256: sha256(content) };
  });
}
function runVerification() {
  const audit = spawnSync(process.execPath, [targetPath("scripts/audit-part1-item-semantics.mjs")], { cwd: ROOT, encoding: "utf8", windowsHide: true });
  const contract = audit.status === 0
    ? spawnSync(process.execPath, [targetPath("node_modules/tsx/dist/cli.mjs"), targetPath("scripts/test-part1-item-runtime-contract.ts")], { cwd: ROOT, encoding: "utf8", windowsHide: true })
    : { status: null, stdout: "", stderr: "skipped_after_audit_failure" };
  return { pass: audit.status === 0 && contract.status === 0, audit_status: audit.status, contract_status: contract.status, stdout: `${audit.stdout ?? ""}${contract.stdout ?? ""}`, stderr: `${audit.stderr ?? ""}${contract.stderr ?? ""}` };
}
function backup(current) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const attemptDir = resolve(BACKUP_PARENT, attemptId);
  bounded(attemptDir, BACKUP_PARENT, "attempt");
  if (existsSync(attemptDir)) throw new Error(`attempt_exists:${attemptDir}`);
  mkdirSync(attemptDir, { recursive: false });
  const targets = [];
  for (const row of current) {
    if (!row.existed) { targets.push({ ...row, backup_relative: null, backup_verified: true }); continue; }
    const source = targetPath(row.relative_path);
    const backupRelative = `prechange-files/${row.relative_path}`;
    const destination = resolve(attemptDir, ...backupRelative.split("/"));
    bounded(destination, attemptDir, row.relative_path);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(source, destination);
    const copied = readFileSync(destination);
    if (copied.length !== row.bytes || sha256(copied) !== row.sha256) throw new Error(`backup_mismatch:${row.relative_path}`);
    targets.push({ ...row, backup_relative: backupRelative, backup_verified: true });
  }
  const manifest = { schema: "donggrol.p1_item_semantics_backup.v1", generated_at: new Date().toISOString(), attempt_id: attemptId, repo: ROOT, exact_write_allowlist: TARGETS, targets };
  const manifestPath = resolve(attemptDir, "prechange-manifest.json");
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return { attemptId, attemptDir, manifestPath, manifestSha256: sha256(readFileSync(manifestPath)) };
}
function desired(backupInfo, current, verification) {
  const targets = [];
  for (const row of current) {
    if (!row.existed) { targets.push({ ...row, authority_relative: null, authority_verified: true }); continue; }
    const source = targetPath(row.relative_path);
    const authorityRelative = `desired-files/${row.relative_path}`;
    const destination = resolve(backupInfo.attemptDir, ...authorityRelative.split("/"));
    bounded(destination, backupInfo.attemptDir, row.relative_path);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(source, destination);
    const copied = readFileSync(destination);
    if (copied.length !== row.bytes || sha256(copied) !== row.sha256) throw new Error(`desired_mismatch:${row.relative_path}`);
    targets.push({ ...row, authority_relative: authorityRelative, authority_verified: true });
  }
  const manifest = { schema: "donggrol.p1_item_semantics_desired_state.v1", generated_at: new Date().toISOString(), verified: verification.pass, audit_status: verification.audit_status, contract_status: verification.contract_status, targets };
  const path = resolve(backupInfo.attemptDir, "desired-manifest.json");
  writeFileSync(path, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return { path, sha256: sha256(readFileSync(path)) };
}
function readJson(path) {
  try { return JSON.parse(readFileSync(path, "utf8")); } catch { return null; }
}
function verifyDesired(attemptDir, manifest) {
  if (manifest?.schema !== "donggrol.p1_item_semantics_desired_state.v1" || manifest?.verified !== true) return false;
  if (JSON.stringify(manifest.targets?.map((row) => row.relative_path)) !== JSON.stringify(TARGETS)) return false;
  for (const row of manifest.targets) {
    if (!row.existed) continue;
    const source = resolve(attemptDir, ...String(row.authority_relative).split("/"));
    try {
      bounded(source, attemptDir, row.relative_path);
      const content = readFileSync(source);
      if (content.length !== row.bytes || sha256(content) !== row.sha256) return false;
    } catch { return false; }
  }
  return true;
}
function latestDesired() {
  if (!existsSync(BACKUP_PARENT)) return null;
  for (const name of readdirSync(BACKUP_PARENT, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort().reverse()) {
    const attemptDir = resolve(BACKUP_PARENT, name);
    const manifestPath = resolve(attemptDir, "desired-manifest.json");
    const manifest = existsSync(manifestPath) ? readJson(manifestPath) : null;
    if (verifyDesired(attemptDir, manifest)) return { attemptDir, manifestPath, manifest };
  }
  return null;
}
function restoreDesired(authority, before) {
  const beforeByPath = new Map(before.map((row) => [row.relative_path, row]));
  const written = [];
  const preservedNew = [];
  for (const row of authority.manifest.targets) {
    const prior = beforeByPath.get(row.relative_path);
    if (!row.existed) {
      if (prior?.existed) preservedNew.push(row.relative_path);
      continue;
    }
    if (prior?.existed && prior.bytes === row.bytes && prior.sha256 === row.sha256) continue;
    const source = resolve(authority.attemptDir, ...String(row.authority_relative).split("/"));
    bounded(source, authority.attemptDir, row.relative_path);
    const content = readFileSync(source);
    if (content.length !== row.bytes || sha256(content) !== row.sha256) throw new Error(`desired_authority_drift:${row.relative_path}`);
    const destination = targetPath(row.relative_path);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, content);
    const verified = readFileSync(destination);
    if (verified.length !== row.bytes || sha256(verified) !== row.sha256) throw new Error(`postwrite_drift:${row.relative_path}`);
    written.push(row.relative_path);
  }
  return { written, preservedNew };
}
function rollbackExisting(backupInfo, before, written) {
  const beforeByPath = new Map(before.map((row) => [row.relative_path, row]));
  const restored = [];
  for (const relativePath of [...written].reverse()) {
    const prior = beforeByPath.get(relativePath);
    if (!prior?.existed) continue;
    const source = resolve(backupInfo.attemptDir, "prechange-files", ...relativePath.split("/"));
    const content = readFileSync(source);
    const destination = targetPath(relativePath);
    writeFileSync(destination, content);
    const verified = readFileSync(destination);
    if (verified.length !== prior.bytes || sha256(verified) !== prior.sha256) throw new Error(`rollback_mismatch:${relativePath}`);
    restored.push(relativePath);
  }
  return restored;
}

if (SELF_TEST) {
  if (new Set(TARGETS).size !== TARGETS.length) throw new Error("duplicate_target");
  for (const relativePath of TARGETS) targetPath(relativePath);
  console.log(JSON.stringify({ schema: "donggrol.p1_item_semantics_operation_self_test.v1", pass: true, mutation: false, plan_default: true, confirmation_required: CONFIRM, target_count: TARGETS.length, exact_write_allowlist: TARGETS, rollback_policy: "restore-existing-preserve-new-no-delete" }, null, 2));
  process.exit(0);
}

const current = rows();
const verification = runVerification();
const authority = latestDesired();
const recoverable = verification.pass || Boolean(authority);
const report = { schema: "donggrol.p1_item_semantics_operation.v1", mode: APPLY ? "apply" : "plan", status: verification.pass ? (APPLY ? "ready-noop" : "planned-noop") : authority ? (APPLY ? "ready-repair" : "planned-repair") : "failed-closed-no-authority", generated_at: new Date().toISOString(), plan_default: true, exact_confirmation: CONFIRM, exact_write_allowlist: TARGETS, current_targets: current, verification, desired_authority: authority ? { manifest_path: authority.manifestPath } : null, backup_dir: null, manifest_sha256: null, desired_manifest_sha256: null, writes_performed: false, repaired_paths: [], preserved_new_paths: [], rollback_performed: false, rollback_restored_paths: [], pass: recoverable };
if (!APPLY) {
  console.log(JSON.stringify(report, null, 2));
  if (!report.pass) process.exitCode = 1;
} else {
  const backupInfo = backup(current);
  report.backup_dir = backupInfo.attemptDir;
  report.manifest_sha256 = backupInfo.manifestSha256;
  let repair = { written: [], preservedNew: [] };
  try {
    if (!verification.pass) {
      if (!authority) throw new Error("desired_state_audit_failed:no_verified_authority");
      repair = restoreDesired(authority, current);
    }
    report.writes_performed = repair.written.length > 0;
    report.repaired_paths = repair.written;
    report.preserved_new_paths = repair.preservedNew;
    const post = runVerification();
    report.post_verification = post;
    if (!post.pass) throw new Error(`postwrite_audit_failed:${post.audit_status}:${post.contract_status}`);
    const desiredInfo = desired(backupInfo, rows(), post);
    report.status = repair.written.length > 0 ? "committed-preverification" : "desired-state-verified-noop";
    report.pass = true;
    report.desired_manifest_sha256 = desiredInfo.sha256;
  } catch (error) {
    report.rollback_restored_paths = rollbackExisting(backupInfo, current, repair.written);
    report.rollback_performed = report.rollback_restored_paths.length > 0;
    report.status = report.rollback_performed ? "rolled-back" : "failed-closed";
    report.pass = false;
    report.error = error instanceof Error ? error.message : String(error);
  }
  writeFileSync(resolve(backupInfo.attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(JSON.stringify(report, null, 2));
  if (!report.pass) process.exitCode = 1;
}
