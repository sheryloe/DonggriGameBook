#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { AUTHORITY_PATH, ROOT, buildCombatRewardAuthority, stableJson } from "./part1-combat-reward-authority-lib.mjs";

const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-combat-reward-runtime-binding-retry-002");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-combat-reward-runtime-binding-retry-002";
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const absolute = path.resolve(ROOT, AUTHORITY_PATH);
const before = readFileSync(absolute);
const current = JSON.parse(before.toString("utf8"));
const expected = buildCombatRewardAuthority();

const scrub = (authority) => {
  const value = structuredClone(authority);
  delete value.authority_projection_sha256;
  if (value.source_bindings) delete value.source_bindings.runtime_pack_sha256;
  return value;
};
if (JSON.stringify(scrub(current)) !== JSON.stringify(scrub(expected))) throw new Error("combat_semantic_projection_changed");
if (current.source_bindings.source_combat_projection_sha256 !== expected.source_bindings.source_combat_projection_sha256) throw new Error("source_combat_projection_changed");
if (current.source_bindings.runtime_combat_projection_sha256 !== expected.source_bindings.runtime_combat_projection_sha256) throw new Error("runtime_combat_projection_changed");
if (current.source_bindings.p2_p4_runtime_fingerprint_sha256 !== expected.source_bindings.p2_p4_runtime_fingerprint_sha256) throw new Error("p2_p4_runtime_fingerprint_changed");
const after = Buffer.from(stableJson(expected));
const report = {
  schema: "donggrol.p1_combat_reward_runtime_binding_retry.v1",
  retry_id: "APR-P1-LOCAL-CONTINUATION-002:D02A-combat-runtime-binding-attributed-retry-002",
  mode: APPLY ? "apply" : "plan",
  status: APPLY ? "committed-preverification" : "planned",
  exact_change: "refresh runtime pack SHA and derived authority SHA only; combat rows remain identical",
  target: { relative: AUTHORITY_PATH, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after) },
  bindings: { old_runtime_pack_sha256: current.source_bindings.runtime_pack_sha256, new_runtime_pack_sha256: expected.source_bindings.runtime_pack_sha256, combat_projection_sha256: expected.source_bindings.runtime_combat_projection_sha256, p2_p4_runtime_fingerprint_sha256: expected.source_bindings.p2_p4_runtime_fingerprint_sha256 },
  required_apply_flags: ["--apply", "--confirm-part1-combat-reward-runtime-binding-retry-002"],
  excluded: ["combat-data", "reward-data", "P2-P4", "TTS", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation");
  mkdirSync(BACKUP_ROOT, { recursive: true });
  const attempt = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attempt);
  if (existsSync(backupDir)) throw new Error("backup_exists");
  const backupFile = path.join(backupDir, "files", AUTHORITY_PATH);
  mkdirSync(path.dirname(backupFile), { recursive: true });
  copyFileSync(absolute, backupFile);
  if (sha256(readFileSync(backupFile)) !== sha256(before)) throw new Error("backup_readback");
  const manifest = `${JSON.stringify({ schema: "donggrol.p1_combat_reward_runtime_binding_retry_backup.v1", attempt_id: attempt, files: [{ relative: AUTHORITY_PATH, bytes: before.length, sha256: sha256(before) }] }, null, 2)}\n`;
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  writeFileSync(absolute, after);
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
}
console.log(JSON.stringify(report, null, 2));
