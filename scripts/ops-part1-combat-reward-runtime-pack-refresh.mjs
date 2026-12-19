#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { AUTHORITY_PATH, ROOT, buildCombatRewardAuthority, stableJson } from "./part1-combat-reward-authority-lib.mjs";

const APPLY = process.argv.includes("--apply");
const CONFIRM_FLAG = "--confirm-part1-combat-reward-runtime-pack-refresh";
const CONFIRM = process.argv.includes(CONFIRM_FLAG);
const APPROVAL = "APR-P1-QUEST-STATE-SEMANTIC-FIXTURE-RETRY-002";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-combat-reward-runtime-pack-refresh";
const EXPECTED_DIFF_PATHS = ["source_bindings.runtime_pack_sha256", "authority_projection_sha256"];
const EXPECTED_P2_P4 = "5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;
const diffPaths = (before, after, prefix = "") => {
  if (JSON.stringify(before) === JSON.stringify(after)) return [];
  if (before === null || after === null || typeof before !== "object" || typeof after !== "object") return [prefix];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].flatMap((key) => diffPaths(before[key], after[key], prefix ? `${prefix}.${key}` : key));
};

const before = readFileSync(path.resolve(ROOT, AUTHORITY_PATH));
const current = JSON.parse(before.toString("utf8"));
const expected = buildCombatRewardAuthority();
const differences = diffPaths(current, expected);
const changed = differences.length > 0;
if (changed && JSON.stringify(differences) !== JSON.stringify(EXPECTED_DIFF_PATHS)) {
  throw new Error(`unexpected_authority_diff:${JSON.stringify(differences)}`);
}
if (current.source_bindings.p2_p4_runtime_fingerprint_sha256 !== EXPECTED_P2_P4 || expected.source_bindings.p2_p4_runtime_fingerprint_sha256 !== EXPECTED_P2_P4) {
  throw new Error("p2_p4_fingerprint_drift");
}
for (const field of ["source_combat_projection_sha256", "runtime_combat_projection_sha256"]) {
  if (current.source_bindings[field] !== expected.source_bindings[field]) throw new Error(`${field}_drift`);
}

const after = Buffer.from(stableJson(expected));
const report = {
  schema: "donggrol.p1_combat_reward_runtime_pack_refresh_ops.v1",
  approval: APPROVAL,
  mode: APPLY ? "apply" : "plan",
  status: changed ? (APPLY ? "committed-preverification" : "planned") : "already-applied-no-write",
  required_apply_flags: ["--apply", CONFIRM_FLAG],
  exact_diff_paths: differences,
  p2_p4_runtime_fingerprint_sha256: expected.source_bindings.p2_p4_runtime_fingerprint_sha256,
  before_runtime_pack_sha256: current.source_bindings.runtime_pack_sha256,
  after_runtime_pack_sha256: expected.source_bindings.runtime_pack_sha256,
  target: {
    relative: AUTHORITY_PATH,
    before_bytes: before.length,
    before_sha256: sha256(before),
    after_bytes: after.length,
    after_sha256: sha256(after),
    changed,
  },
  excluded: ["gameplay content", "runtime pack", "P2-P4", "package.json", "SDD", "other authorities", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error(`missing_confirmation:${CONFIRM_FLAG}`);
  if (changed) {
    const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
    const backupDir = path.join(BACKUP_ROOT, attemptId);
    if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
    mkdirSync(path.dirname(backupDir), { recursive: true });
    mkdirSync(backupDir, { recursive: false });
    const backupFile = path.join(backupDir, "files", AUTHORITY_PATH);
    mkdirSync(path.dirname(backupFile), { recursive: true });
    copyFileSync(path.resolve(ROOT, AUTHORITY_PATH), backupFile);
    if (!readFileSync(backupFile).equals(before)) throw new Error("backup_readback_mismatch");
    const manifest = Buffer.from(jsonText({
      schema: "donggrol.p1_combat_reward_runtime_pack_refresh_backup.v1",
      attempt_id: attemptId,
      created_at_utc: new Date().toISOString(),
      approval: APPROVAL,
      files: [{ relative: AUTHORITY_PATH, bytes: before.length, sha256: sha256(before) }],
    }));
    writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
    writeFileSync(path.resolve(ROOT, AUTHORITY_PATH), after);
    if (sha256(readFileSync(path.resolve(ROOT, AUTHORITY_PATH))) !== sha256(after)) throw new Error("write_readback_mismatch");
    report.writes_performed = true;
    report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(manifest) };
    writeFileSync(path.join(backupDir, "result.json"), jsonText(report));
  }
}

console.log(JSON.stringify(report, null, 2));
