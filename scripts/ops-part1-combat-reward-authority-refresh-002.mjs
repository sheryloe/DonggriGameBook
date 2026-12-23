#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { AUTHORITY_PATH, ROOT, buildCombatRewardAuthority, p2p4Fingerprint, readJson, stableJson, validateCombatRewardAuthority } from "./part1-combat-reward-authority-lib.mjs";

const CONFIRM = "--confirm-part1-combat-reward-authority-refresh-002";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-combat-reward-authority-refresh-002";
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply"), confirmed = args.has(CONFIRM), selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const sha = (value) => crypto.createHash("sha256").update(value).digest("hex");
const target = path.resolve(ROOT, AUTHORITY_PATH);
const before = fs.readFileSync(target);
const current = JSON.parse(before.toString("utf8"));
const expected = buildCombatRewardAuthority();
const after = Buffer.from(stableJson(expected));
const runtime = readJson("public/runtime-content/game-content-pack.json");
const allowedDiff = [
  ["source_bindings.runtime_pack_sha256", current.source_bindings?.runtime_pack_sha256, expected.source_bindings.runtime_pack_sha256],
  ["source_bindings.persist_version", current.source_bindings?.persist_version, expected.source_bindings.persist_version],
  ["authority_projection_sha256", current.authority_projection_sha256, expected.authority_projection_sha256]
];
const scrub = (value) => { const copy = structuredClone(value); delete copy.authority_projection_sha256; if (copy.source_bindings) { delete copy.source_bindings.runtime_pack_sha256; delete copy.source_bindings.persist_version; } return copy; };
if (JSON.stringify(scrub(current)) !== JSON.stringify(scrub(expected))) throw new Error("combat_reward_semantic_projection_drift");
if (expected.inventory.combat_events !== 31 || expected.inventory.reward_battles !== 28 || expected.inventory.authored_reward_rows !== 51 || expected.inventory.immediate_reward_battles !== 5 || expected.inventory.empty_reward_exclusions !== 3) throw new Error("combat_reward_inventory_drift");
if (p2p4Fingerprint(runtime) !== "6e139e1daef713fe842f149ad7170c2981816e375ac9893ceafcf37b466f6acc") throw new Error("p2_p4_runtime_fingerprint_drift");
if (!validateCombatRewardAuthority(expected).pass) throw new Error("rebuilt_authority_invalid");
const changed = !before.equals(after);
const report = { schema: "donggrol.p1_combat_reward_authority_refresh_002_ops.v1", approval: "APR-P1-COMBAT-REWARD-AUTHORITY-REFRESH-002", mode: selfTest ? "self-test" : apply ? "apply" : "plan", status: selfTest ? "self-test-passed" : changed ? apply ? "committed-preverification" : "planned" : "already-applied-no-write", semantic_inventory_unchanged: true, allowed_diff: allowedDiff, p2_p4_runtime_fingerprint_sha256: p2p4Fingerprint(runtime), target: { relative: AUTHORITY_PATH, before_bytes: before.length, before_sha256: sha(before), after_bytes: after.length, after_sha256: sha(after) }, required_apply_flags: ["--apply", CONFIRM], writes_performed: false, recovery: null };
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  if (changed) {
    const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
    const backupDir = path.join(BACKUP_ROOT, attemptId), backupPath = path.join(backupDir, "files", AUTHORITY_PATH);
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.copyFileSync(target, backupPath);
    if (!fs.readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
    const manifest = Buffer.from(stableJson({ schema: "donggrol.p1_combat_reward_authority_refresh_002_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), target: { relative: AUTHORITY_PATH, absolute: target, backup: backupPath, bytes: before.length, sha256: sha(before) } }));
    fs.writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
    fs.writeFileSync(target, after);
    if (!fs.readFileSync(target).equals(after)) throw new Error("target_readback_mismatch");
    report.writes_performed = true;
    report.recovery = { backup_dir: backupDir, manifest_sha256: sha(manifest) };
    fs.writeFileSync(path.join(backupDir, "result.json"), Buffer.from(stableJson(report)));
  }
}
console.log(JSON.stringify(report, null, 2));
