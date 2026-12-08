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
const BACKUP_PARENT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-17\p1-quest-lifecycle-ledger`;
const AUDIT_RELATIVE = "scripts/audit-part1-quest-lifecycle-ledger.mjs";
const CONTRACT_RELATIVE = "scripts/test-part1-quest-lifecycle-contract.ts";
const QUEST_STATE_CONTRACT_RELATIVE = "scripts/test-part1-quest-state-contract.ts";
const TSX_CLI_RELATIVE = "node_modules/tsx/dist/cli.mjs";
const CONFIRMATION = "--confirm-part1-quest-lifecycle-ledger";
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes(CONFIRMATION);
const SELF_TEST = process.argv.includes("--self-test");
const ALLOWED_ARGS = new Set(["--apply", CONFIRMATION, "--self-test"]);

// These are the complete repo mutation boundary for the lifecycle/ledger stage.
// Existing files can be restored from a previously verified desired-state
// authority. A path that was absent before a failed repair is preserved rather
// than deleted; deletion is intentionally outside this operation's authority.
const TARGETS = [
  "package.json",
  "private/content/data/part1.quest-arc-ledger.json",
  "apps/part1/src/types/game.ts",
  "apps/part1/src/utils/questLifecycle.ts",
  "apps/part1/src/utils/questState.ts",
  "apps/part1/src/store/gameStore.ts",
  "apps/part1/src/engine/eventRunner.ts",
  "apps/part1/src/components/QuestJournal.tsx",
  "apps/part1/src/components/StatsModal.tsx",
  "apps/part1/src/screens/ResultScreen.tsx",
  "apps/part1/src/screens/FailureScreen.tsx",
  AUDIT_RELATIVE,
  "scripts/test-part1-quest-lifecycle-contract.ts",
  QUEST_STATE_CONTRACT_RELATIVE,
  "scripts/audit-part1-relation-gates.mjs",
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

function runAudit() {
  const auditPath = absoluteTarget(AUDIT_RELATIVE);
  if (!existsSync(auditPath)) return { pass: false, status: null, stdout: "", stderr: `audit_missing:${AUDIT_RELATIVE}` };
  const contractPath = absoluteTarget(CONTRACT_RELATIVE);
  if (!existsSync(contractPath)) return { pass: false, status: null, stdout: "", stderr: `contract_missing:${CONTRACT_RELATIVE}` };
  const questStateContractPath = absoluteTarget(QUEST_STATE_CONTRACT_RELATIVE);
  if (!existsSync(questStateContractPath)) return { pass: false, status: null, stdout: "", stderr: `contract_missing:${QUEST_STATE_CONTRACT_RELATIVE}` };
  const tsxCliPath = absoluteTarget(TSX_CLI_RELATIVE);
  if (!existsSync(tsxCliPath)) return { pass: false, status: null, stdout: "", stderr: `tsx_cli_missing:${TSX_CLI_RELATIVE}` };
  const run = spawnSync(process.execPath, [auditPath], { cwd: ROOT, encoding: "utf8", windowsHide: true });
  const contract = run.status === 0
    ? spawnSync(process.execPath, [tsxCliPath, contractPath], { cwd: ROOT, encoding: "utf8", windowsHide: true })
    : { status: null, stdout: "", stderr: "skipped_after_audit_failure" };
  const questStateContract = run.status === 0 && contract.status === 0
    ? spawnSync(process.execPath, [tsxCliPath, questStateContractPath], { cwd: ROOT, encoding: "utf8", windowsHide: true })
    : { status: null, stdout: "", stderr: "skipped_after_lifecycle_contract_failure" };
  return {
    pass: run.status === 0 && contract.status === 0 && questStateContract.status === 0,
    status: run.status,
    contract_status: contract.status,
    quest_state_contract_status: questStateContract.status,
    stdout: `${run.stdout ?? ""}${contract.stdout ?? ""}${questStateContract.stdout ?? ""}`,
    stderr: `${run.stderr ?? ""}${contract.stderr ?? ""}${questStateContract.stderr ?? ""}`,
  };
}

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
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
    const desiredPath = join(attemptDir, "desired-manifest.json");
    const desired = existsSync(desiredPath) ? readJson(desiredPath) : null;
    if (desired?.schema !== "donggrol.p1_quest_lifecycle_desired_state.v1" || desired?.verified !== true) continue;
    if (JSON.stringify(desired.targets?.map((row) => row.relative_path)) !== JSON.stringify(TARGETS)) continue;
    let valid = true;
    for (const row of desired.targets) {
      if (!row.existed) continue;
      const source = resolve(attemptDir, ...String(row.backup_relative).split("/"));
      try {
        assertInside(attemptDir, source, row.relative_path);
        const content = readFileSync(source);
        if (content.length !== row.bytes || sha256(content) !== row.sha256) valid = false;
      } catch {
        valid = false;
      }
    }
    if (valid) return { attempt_id: attemptId, attempt_dir: attemptDir, manifest_path: desiredPath, desired };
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
      backupRelative = `files/${row.relative_path}`;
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
    schema: "donggrol.p1_quest_lifecycle_backup.v1",
    generated_at: new Date().toISOString(),
    attempt_id: attemptId,
    repo: ROOT,
    exact_write_allowlist: TARGETS,
    targets,
  };
  const manifestPath = join(attemptDir, "prechange-manifest.json");
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  return { attemptId, attemptDir, manifest, manifestPath, manifestSha256: sha256(readFileSync(manifestPath)) };
}

function writeDesiredManifest(backup, audit) {
  const desired = {
    schema: "donggrol.p1_quest_lifecycle_desired_state.v1",
    generated_at: new Date().toISOString(),
    verified: true,
    audit_status: audit.status,
    targets: backup.manifest.targets,
  };
  const path = join(backup.attemptDir, "desired-manifest.json");
  writeFileSync(path, `${JSON.stringify(desired, null, 2)}\n`, "utf8");
  return { path, sha256: sha256(readFileSync(path)) };
}

function restoreFromAuthority(authority, beforeRows) {
  const beforeByPath = new Map(beforeRows.map((row) => [row.relative_path, row]));
  const written = [];
  for (const desiredRow of authority.desired.targets) {
    const target = absoluteTarget(desiredRow.relative_path);
    const before = beforeByPath.get(desiredRow.relative_path);
    if (!desiredRow.existed) {
      if (before?.existed) throw new Error(`desired_absence_requires_delete:${desiredRow.relative_path}`);
      continue;
    }
    const source = resolve(authority.attempt_dir, ...String(desiredRow.backup_relative).split("/"));
    assertInside(authority.attempt_dir, source, desiredRow.relative_path);
    const content = readFileSync(source);
    if (content.length !== desiredRow.bytes || sha256(content) !== desiredRow.sha256) throw new Error(`desired_authority_drift:${desiredRow.relative_path}`);
    if (before?.existed && before.sha256 === desiredRow.sha256 && before.bytes === desiredRow.bytes) continue;
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
    const verified = readFileSync(target);
    if (verified.length !== desiredRow.bytes || sha256(verified) !== desiredRow.sha256) throw new Error(`postwrite_drift:${desiredRow.relative_path}`);
    written.push({ relative_path: desiredRow.relative_path, existed_before: before?.existed === true });
  }
  return written;
}

function rollbackExisting(backup, written) {
  const restored = [];
  const preservedNew = [];
  const rows = new Map(backup.manifest.targets.map((row) => [row.relative_path, row]));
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
    schema: "donggrol.p1_quest_lifecycle_operation_self_test.v1",
    pass: true,
    mutation: false,
    plan_default: true,
    confirmation_required: CONFIRMATION,
    exact_write_allowlist: TARGETS,
    rollback_policy: "restore-existing-preserve-new",
  }, null, 2));
  process.exit(0);
}

const beforeRows = currentRows();
const currentAudit = runAudit();
const authority = currentAudit.pass ? null : findLatestDesiredAuthority();
const report = {
  schema: "donggrol.p1_quest_lifecycle_operation.v1",
  mode: APPLY ? "apply" : "plan",
  status: currentAudit.pass ? (APPLY ? "ready-noop" : "planned-noop") : authority ? (APPLY ? "ready-repair" : "planned-repair") : "failed-closed-no-authority",
  generated_at: new Date().toISOString(),
  plan_default: true,
  exact_confirmation: CONFIRMATION,
  exact_write_allowlist: TARGETS,
  current_targets: beforeRows.map(({ path, ...row }) => row),
  current_audit: currentAudit,
  desired_authority: authority ? { attempt_id: authority.attempt_id, manifest_path: authority.manifest_path } : null,
  backup_dir: null,
  manifest_sha256: null,
  desired_manifest_sha256: null,
  writes_performed: false,
  repaired_paths: [],
  rollback_performed: false,
  rollback_restored_paths: [],
  preserved_new_paths: [],
  pass: currentAudit.pass || Boolean(authority),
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
      report.writes_performed = written.length > 0;
      report.repaired_paths = written.map((row) => row.relative_path);
    }
    const postAudit = runAudit();
    report.post_audit = postAudit;
    if (!postAudit.pass) throw new Error(`postwrite_audit_failed:${postAudit.status}:${postAudit.stderr || postAudit.stdout}`);
    const desiredManifest = writeDesiredManifest(backup, postAudit);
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
