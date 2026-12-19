#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-quest-resolution-receipts`;
const AUDIT_RELATIVE = "scripts/audit-part1-quest-resolution-receipts.mjs";
const CONTRACT_RELATIVE = "scripts/test-part1-quest-resolution-receipts.ts";
const TSX_CLI_RELATIVE = "node_modules/tsx/dist/cli.mjs";
const CONFIRMATION = "--confirm-part1-quest-resolution-receipts";
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes(CONFIRMATION);
const SELF_TEST = process.argv.includes("--self-test");
const ALLOWED_ARGS = new Set(["--apply", CONFIRMATION, "--self-test"]);

// Frozen by prechange authority 20260817T000639363Z-781872c9:
// 18 existing plus 6 absent paths, with two approved final quest-state
// contract additions included in the stage recovery boundary.
const TARGETS = [
  "package.json",
  "private/content/data/part1.quest-arc-ledger.json",
  "private/content/data/chapters/ch01.json",
  "private/content/data/chapters/ch02.json",
  "private/content/data/chapters/ch03.json",
  "private/content/data/chapters/ch04.json",
  "private/content/data/chapters/ch05.json",
  "public/runtime-content/game-content-pack.json",
  "apps/part1/src/types/game.ts",
  "apps/part1/src/utils/questLifecycle.ts",
  "apps/part1/src/utils/questState.ts",
  "apps/part1/src/store/gameStore.ts",
  "apps/part1/src/engine/eventRunner.ts",
  "apps/part1/src/components/QuestJournal.tsx",
  "apps/part1/src/App.tsx",
  "apps/part1/src/utils/resultReceipt.ts",
  "scripts/audit-part1-quest-lifecycle-ledger.mjs",
  "scripts/test-part1-quest-lifecycle-contract.ts",
  "scripts/audit-part1-quest-state.mjs",
  "scripts/test-part1-quest-state-contract.ts",
  "private/content/data/part1.quest-resolution-authority.json",
  "apps/part1/src/utils/questReceipt.ts",
  "scripts/ops-part1-quest-resolution-receipts.mjs",
  "scripts/ops-part1-quest-resolution-receipts.bat",
  AUDIT_RELATIVE,
  CONTRACT_RELATIVE,
];

for (const arg of process.argv.slice(2)) {
  if (!ALLOWED_ARGS.has(arg)) throw new Error(`unknown_argument:${arg}`);
}
if (SELF_TEST && (APPLY || CONFIRMED)) throw new Error("self_test_must_not_apply");
if (CONFIRMED && !APPLY) throw new Error("confirmation_without_apply");
if (APPLY && !CONFIRMED) throw new Error(`missing_confirmation:${CONFIRMATION}`);

const sha256 = (value) => createHash("sha256").update(value).digest("hex");

function assertInside(parent, child, label) {
  const rel = relative(resolve(parent), resolve(child));
  if (!rel || rel.startsWith("..") || isAbsolute(rel)) throw new Error(`path_boundary:${label}:${child}`);
}

function absoluteTarget(relativePath) {
  const target = resolve(ROOT, ...relativePath.split("/"));
  assertInside(ROOT, target, relativePath);
  return target;
}

function currentRows() {
  return TARGETS.map((relativePath) => {
    const path = absoluteTarget(relativePath);
    if (!existsSync(path)) return { relative_path: relativePath, path, existed: false, bytes: 0, sha256: null };
    const content = readFileSync(path);
    return { relative_path: relativePath, path, existed: true, bytes: content.length, sha256: sha256(content) };
  });
}

function runAudit(applyProjection = false) {
  const auditPath = absoluteTarget(AUDIT_RELATIVE);
  if (!existsSync(auditPath)) return { pass: false, status: null, contract_status: null, stdout: "", stderr: `audit_missing:${AUDIT_RELATIVE}` };
  const contractPath = absoluteTarget(CONTRACT_RELATIVE);
  if (!existsSync(contractPath)) return { pass: false, status: null, contract_status: null, stdout: "", stderr: `contract_missing:${CONTRACT_RELATIVE}` };
  const tsxCliPath = absoluteTarget(TSX_CLI_RELATIVE);
  if (!existsSync(tsxCliPath)) return { pass: false, status: null, contract_status: null, stdout: "", stderr: `tsx_cli_missing:${TSX_CLI_RELATIVE}` };
  const auditArgs = applyProjection ? [auditPath, "--apply", CONFIRMATION] : [auditPath];
  const audit = spawnSync(process.execPath, auditArgs, { cwd: ROOT, encoding: "utf8", windowsHide: true });
  const contract = audit.status === 0
    ? spawnSync(process.execPath, [tsxCliPath, contractPath], { cwd: ROOT, encoding: "utf8", windowsHide: true })
    : { status: null, stdout: "", stderr: "skipped_after_audit_failure" };
  return {
    pass: audit.status === 0 && contract.status === 0,
    status: audit.status,
    contract_status: contract.status,
    stdout: `${audit.stdout ?? ""}${contract.stdout ?? ""}`,
    stderr: `${audit.stderr ?? ""}${contract.stderr ?? ""}`,
  };
}

function currentMatchesAuthority(rows, authority) {
  if (!authority) return null;
  const desiredByPath = new Map(authority.desired.targets.map((row) => [row.relative_path, row]));
  return rows.every((row) => {
    const desired = desiredByPath.get(row.relative_path);
    return Boolean(desired)
      && row.existed === desired.existed
      && row.bytes === desired.bytes
      && row.sha256 === desired.sha256;
  });
}

function changedRows(beforeRows) {
  const beforeByPath = new Map(beforeRows.map((row) => [row.relative_path, row]));
  return currentRows().filter((row) => {
    const before = beforeByPath.get(row.relative_path);
    return !before || row.existed !== before.existed || row.bytes !== before.bytes || row.sha256 !== before.sha256;
  }).map((row) => ({ relative_path: row.relative_path, existed_before: beforeByPath.get(row.relative_path)?.existed === true }));
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

function verifyAuthority(attemptDir, desired) {
  if (JSON.stringify(desired.targets?.map((row) => row.relative_path)) !== JSON.stringify(TARGETS)) return false;
  for (const row of desired.targets) {
    if (!row.existed) continue;
    const source = resolve(attemptDir, ...String(row.authority_relative).split("/"));
    try {
      assertInside(attemptDir, source, row.relative_path);
      const content = readFileSync(source);
      if (content.length !== row.bytes || sha256(content) !== row.sha256) return false;
    } catch {
      return false;
    }
  }
  return true;
}

function findLatestDesiredAuthority() {
  if (!existsSync(BACKUP_PARENT)) return null;
  const candidates = readdirSync(BACKUP_PARENT, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort()
    .reverse();
  for (const attemptId of candidates) {
    const attemptDir = join(BACKUP_PARENT, attemptId);
    const manifestPath = join(attemptDir, "desired-manifest.json");
    const desired = existsSync(manifestPath) ? readJson(manifestPath) : null;
    if (desired?.schema !== "donggrol.p1_quest_resolution_receipts_desired_state.v1" || desired?.verified !== true) continue;
    if (verifyAuthority(attemptDir, desired)) return { attempt_id: attemptId, attempt_dir: attemptDir, manifest_path: manifestPath, desired };
  }
  return null;
}

function makeFreshBackup(rows) {
  mkdirSync(BACKUP_PARENT, { recursive: true });
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const attemptDir = join(BACKUP_PARENT, attemptId);
  assertInside(BACKUP_PARENT, attemptDir, "attempt");
  if (existsSync(attemptDir)) throw new Error(`attempt_exists:${attemptDir}`);
  mkdirSync(attemptDir, { recursive: false });
  const targets = [];
  for (const row of rows) {
    const current = row.existed ? readFileSync(row.path) : null;
    if (row.existed && (current.length !== row.bytes || sha256(current) !== row.sha256)) throw new Error(`prebackup_drift:${row.relative_path}`);
    let backupRelative = null;
    if (row.existed) {
      backupRelative = `prechange-files/${row.relative_path}`;
      const backup = resolve(attemptDir, ...backupRelative.split("/"));
      assertInside(attemptDir, backup, row.relative_path);
      mkdirSync(dirname(backup), { recursive: true });
      copyFileSync(row.path, backup);
      const copied = readFileSync(backup);
      if (copied.length !== row.bytes || sha256(copied) !== row.sha256) throw new Error(`backup_verification_failed:${row.relative_path}`);
    }
    targets.push({
      relative_path: row.relative_path,
      existed: row.existed,
      bytes: row.bytes,
      sha256: row.sha256,
      backup_relative: backupRelative,
      backup_verified: row.existed,
    });
  }
  const manifest = {
    schema: "donggrol.p1_quest_resolution_receipts_backup.v1",
    generated_at: new Date().toISOString(),
    attempt_id: attemptId,
    repo: ROOT,
    frozen_prechange_authority: "20260817T000639363Z-781872c9",
    exact_write_allowlist: TARGETS,
    targets,
  };
  const manifestPath = join(attemptDir, "prechange-manifest.json");
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return { attemptId, attemptDir, manifest, manifestPath, manifestSha256: sha256(readFileSync(manifestPath)) };
}

function writeDesiredAuthority(backup, audit) {
  const targets = [];
  for (const relativePath of TARGETS) {
    const source = absoluteTarget(relativePath);
    if (!existsSync(source)) {
      targets.push({ relative_path: relativePath, existed: false, bytes: 0, sha256: null, authority_relative: null, authority_verified: true });
      continue;
    }
    const content = readFileSync(source);
    const authorityRelative = `desired-files/${relativePath}`;
    const authorityPath = resolve(backup.attemptDir, ...authorityRelative.split("/"));
    assertInside(backup.attemptDir, authorityPath, relativePath);
    mkdirSync(dirname(authorityPath), { recursive: true });
    copyFileSync(source, authorityPath);
    const copied = readFileSync(authorityPath);
    const digest = sha256(content);
    if (copied.length !== content.length || sha256(copied) !== digest) throw new Error(`desired_authority_copy_failed:${relativePath}`);
    targets.push({ relative_path: relativePath, existed: true, bytes: content.length, sha256: digest, authority_relative: authorityRelative, authority_verified: true });
  }
  const desired = {
    schema: "donggrol.p1_quest_resolution_receipts_desired_state.v1",
    generated_at: new Date().toISOString(),
    verified: true,
    audit_status: audit.status,
    contract_status: audit.contract_status,
    targets,
  };
  const path = join(backup.attemptDir, "desired-manifest.json");
  writeFileSync(path, `${JSON.stringify(desired, null, 2)}\n`, "utf8");
  return { path, sha256: sha256(readFileSync(path)) };
}

function restoreFromAuthority(authority, beforeRows) {
  const beforeByPath = new Map(beforeRows.map((row) => [row.relative_path, row]));
  const written = [];
  for (const desiredRow of authority.desired.targets) {
    const before = beforeByPath.get(desiredRow.relative_path);
    if (!desiredRow.existed) {
      if (before?.existed) throw new Error(`desired_absence_requires_delete:${desiredRow.relative_path}`);
      continue;
    }
    if (before?.existed && before.sha256 === desiredRow.sha256 && before.bytes === desiredRow.bytes) continue;
    const source = resolve(authority.attempt_dir, ...String(desiredRow.authority_relative).split("/"));
    assertInside(authority.attempt_dir, source, desiredRow.relative_path);
    const content = readFileSync(source);
    if (content.length !== desiredRow.bytes || sha256(content) !== desiredRow.sha256) throw new Error(`desired_authority_drift:${desiredRow.relative_path}`);
    const target = absoluteTarget(desiredRow.relative_path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
    const verified = readFileSync(target);
    if (verified.length !== desiredRow.bytes || sha256(verified) !== desiredRow.sha256) throw new Error(`postwrite_drift:${desiredRow.relative_path}`);
    written.push({ relative_path: desiredRow.relative_path, existed_before: before?.existed === true });
  }
  return written;
}

function rollbackExisting(backup, written) {
  const rows = new Map(backup.manifest.targets.map((row) => [row.relative_path, row]));
  const restored = [];
  const preservedNew = [];
  for (const writtenRow of [...written].reverse()) {
    const before = rows.get(writtenRow.relative_path);
    if (!before?.existed) {
      preservedNew.push(writtenRow.relative_path);
      continue;
    }
    const source = resolve(backup.attemptDir, ...String(before.backup_relative).split("/"));
    const target = absoluteTarget(writtenRow.relative_path);
    const content = readFileSync(source);
    writeFileSync(target, content);
    const verified = readFileSync(target);
    if (verified.length !== before.bytes || sha256(verified) !== before.sha256) throw new Error(`rollback_verification_failed:${writtenRow.relative_path}`);
    restored.push(writtenRow.relative_path);
  }
  return { restored, preserved_new_paths: preservedNew };
}

if (SELF_TEST) {
  if (new Set(TARGETS).size !== TARGETS.length) throw new Error("duplicate_target");
  for (const relativePath of TARGETS) absoluteTarget(relativePath);
  console.log(JSON.stringify({
    schema: "donggrol.p1_quest_resolution_receipts_operation_self_test.v1",
    pass: true,
    mutation: false,
    plan_default: true,
    confirmation_required: CONFIRMATION,
    exact_write_allowlist: TARGETS,
    target_count: TARGETS.length,
    frozen_boundary: { existing: 18, absent: 6, attempt_id: "20260817T000639363Z-781872c9", approved_final_additions: 2 },
    rollback_policy: "restore-existing-preserve-new-no-delete",
  }, null, 2));
  process.exit(0);
}

const beforeRows = currentRows();
const currentAudit = runAudit();
const latestAuthority = findLatestDesiredAuthority();
const authorityMatch = currentMatchesAuthority(beforeRows, latestAuthority);
const currentDesired = currentAudit.pass && (authorityMatch === null || authorityMatch === true);
const authority = currentDesired ? null : latestAuthority;
const report = {
  schema: "donggrol.p1_quest_resolution_receipts_operation.v1",
  mode: APPLY ? "apply" : "plan",
  status: currentDesired ? (APPLY ? "ready-noop" : "planned-noop") : authority ? (APPLY ? "ready-repair" : "planned-repair") : "failed-closed-no-authority",
  generated_at: new Date().toISOString(),
  plan_default: true,
  exact_confirmation: CONFIRMATION,
  exact_write_allowlist: TARGETS,
  current_targets: beforeRows.map(({ path, ...row }) => row),
  current_audit: currentAudit,
  current_matches_latest_authority: authorityMatch,
  desired_authority: authority ? { attempt_id: authority.attempt_id, manifest_path: authority.manifest_path } : null,
  backup_dir: null,
  manifest_sha256: null,
  desired_manifest_sha256: null,
  writes_performed: false,
  repaired_paths: [],
  rollback_performed: false,
  rollback_restored_paths: [],
  preserved_new_paths: [],
  pass: currentDesired || Boolean(authority),
};

if (!APPLY) {
  console.log(JSON.stringify(report, null, 2));
  if (!report.pass) process.exitCode = 1;
} else {
  const backup = makeFreshBackup(beforeRows);
  report.backup_dir = backup.attemptDir;
  report.manifest_sha256 = backup.manifestSha256;
  let written = [];
  try {
    if (!currentAudit.pass) {
      if (!authority) throw new Error("desired_state_audit_failed:no_verified_authority");
      written = restoreFromAuthority(authority, beforeRows);
    } else if (!currentDesired && authority) {
      written = restoreFromAuthority(authority, beforeRows);
    }
    // The bounded audit owns the deterministic JSON projection. Running its
    // doubly-confirmed apply here makes this CMD-supervised operation the
    // reproducible writer while remaining idempotent on already-final bytes.
    const postAudit = runAudit(true);
    written = changedRows(beforeRows);
    report.writes_performed = written.length > 0;
    report.repaired_paths = written.map((row) => row.relative_path);
    report.post_audit = postAudit;
    if (!postAudit.pass) throw new Error(`postwrite_audit_failed:${postAudit.status}:${postAudit.stderr || postAudit.stdout}`);
    const desiredManifest = writeDesiredAuthority(backup, postAudit);
    report.desired_manifest_sha256 = desiredManifest.sha256;
    report.status = written.length > 0 ? "committed-preverification" : "desired-state-verified-noop";
    report.pass = true;
    writeFileSync(join(backup.attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    let rollback = { restored: [], preserved_new_paths: [] };
    try {
      rollback = rollbackExisting(backup, written);
      report.rollback_performed = written.length > 0;
      report.rollback_restored_paths = rollback.restored;
      report.preserved_new_paths = rollback.preserved_new_paths;
    } catch (rollbackError) {
      report.rollback_error = rollbackError instanceof Error ? rollbackError.message : String(rollbackError);
    }
    report.status = report.preserved_new_paths.length > 0 ? "failed-closed-preserved" : report.rollback_performed ? "rolled-back" : "failed-closed";
    report.pass = false;
    report.error = error instanceof Error ? error.message : String(error);
    writeFileSync(join(backup.attemptDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`, "utf8");
    console.error(JSON.stringify(report, null, 2));
    process.exitCode = 1;
  }
}
