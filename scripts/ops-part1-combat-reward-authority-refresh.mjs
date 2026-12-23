#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { AUTHORITY_PATH, ROOT, buildCombatRewardAuthority, stableJson } from "./part1-combat-reward-authority-lib.mjs";

const APPLY = process.argv.includes("--apply");
const CONFIRM = process.argv.includes("--confirm-part1-combat-reward-authority-refresh");
const APPROVAL = "APR-P1-COMBAT-REWARD-AUTHORITY-RETRY-001";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-combat-reward-authority-refresh";
const EXPECTED_INVENTORY = { combat_events: 31, reward_battles: 28, authored_reward_rows: 51, immediate_reward_battles: 5, empty_reward_exclusions: 3 };
const EXPECTED_P2_P4 = "5849e5e4322afaec9463801a05acfd24c9272f33aed82212a7a28459111c621c";
const EXPECTED_DIFF_PATHS = [
  "source_bindings.runtime_pack_sha256",
  "battles[27].reachability.incoming_event_edges[1]",
  "battles[27].battle_payload_sha256",
  "authority_projection_sha256",
];
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const readBuffer = (relative) => readFileSync(path.resolve(ROOT, relative));
const jsonText = (value) => `${JSON.stringify(value, null, 2)}\n`;
const diffPaths = (before, after, prefix = "") => {
  if (JSON.stringify(before) === JSON.stringify(after)) return [];
  if (before === null || after === null || typeof before !== "object" || typeof after !== "object") return [prefix];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys].flatMap((key) => diffPaths(before[key], after[key], prefix ? (Array.isArray(before) || Array.isArray(after) ? `${prefix}[${key}]` : `${prefix}.${key}`) : key));
};
const rewardProjection = (authority) => authority.battles.map((row) => ({
  chapter_id: row.chapter_id,
  event_id: row.event_id,
  node_id: row.node_id,
  encounter_table_id: row.encounter_table_id,
  boss_id: row.boss_id,
  eligible_enemy_ids: row.eligible_enemy_ids,
  choice_mode: row.choice_mode,
  repeatable: row.repeatable,
  once_per_run: row.once_per_run,
  reward_effects: row.reward_effects,
  excluded_empty_reward: row.excluded_empty_reward,
}));

const before = readBuffer(AUTHORITY_PATH);
const current = JSON.parse(before.toString("utf8"));
const expected = buildCombatRewardAuthority();
const actualDiffPaths = diffPaths(current, expected);
const alreadyApplied = actualDiffPaths.length === 0;
if (JSON.stringify(expected.inventory) !== JSON.stringify(EXPECTED_INVENTORY)) throw new Error(`inventory_drift:${JSON.stringify(expected.inventory)}`);
if (current.source_bindings.p2_p4_runtime_fingerprint_sha256 !== EXPECTED_P2_P4 || expected.source_bindings.p2_p4_runtime_fingerprint_sha256 !== EXPECTED_P2_P4) throw new Error("p2_p4_fingerprint_drift");
if (current.source_bindings.source_combat_projection_sha256 !== expected.source_bindings.source_combat_projection_sha256) throw new Error("source_combat_projection_drift");
if (current.source_bindings.runtime_combat_projection_sha256 !== expected.source_bindings.runtime_combat_projection_sha256) throw new Error("runtime_combat_projection_drift");
const beforeRewardProjectionSha = sha256(Buffer.from(JSON.stringify(rewardProjection(current))));
const afterRewardProjectionSha = sha256(Buffer.from(JSON.stringify(rewardProjection(expected))));
if (beforeRewardProjectionSha !== afterRewardProjectionSha) throw new Error(`reward_effect_projection_drift:${beforeRewardProjectionSha}:${afterRewardProjectionSha}`);
if (!alreadyApplied && JSON.stringify(actualDiffPaths) !== JSON.stringify(EXPECTED_DIFF_PATHS)) throw new Error(`unexpected_authority_diff:${JSON.stringify(actualDiffPaths)}`);
const rampRow = expected.battles.find((row) => row.chapter_id === "CH05" && row.event_id === "EV_CH05_RAMP_SWARM");
const addedIncoming = rampRow?.reachability?.incoming_event_edges?.filter((edge) => edge.choice_id === "ch05_contingency_entry") ?? [];
if (addedIncoming.length !== 1 || addedIncoming[0].event_id !== "EV_CH05_ENTRY") throw new Error(`contingency_incoming_edge_drift:${JSON.stringify(addedIncoming)}`);

const after = Buffer.from(stableJson(expected));
const changed = !before.equals(after);
const report = {
  schema: "donggrol.p1_combat_reward_authority_refresh_ops.v1",
  approval: APPROVAL,
  mode: APPLY ? "apply" : "plan",
  status: changed ? (APPLY ? "committed-preverification" : "planned") : "already-applied-no-write",
  required_apply_flags: ["--apply", "--confirm-part1-combat-reward-authority-refresh"],
  proof: {
    inventory: expected.inventory,
    source_combat_projection_sha256: expected.source_bindings.source_combat_projection_sha256,
    runtime_combat_projection_sha256: expected.source_bindings.runtime_combat_projection_sha256,
    reward_effect_projection_before_sha256: beforeRewardProjectionSha,
    reward_effect_projection_after_sha256: afterRewardProjectionSha,
    p2_p4_runtime_fingerprint_sha256: expected.source_bindings.p2_p4_runtime_fingerprint_sha256,
    exact_diff_paths: actualDiffPaths,
    exact_new_incoming_edge: addedIncoming[0],
    before_authority_projection_sha256: current.authority_projection_sha256,
    after_authority_projection_sha256: expected.authority_projection_sha256,
    before_runtime_pack_sha256: current.source_bindings.runtime_pack_sha256,
    after_runtime_pack_sha256: expected.source_bindings.runtime_pack_sha256,
  },
  target: { relative: AUTHORITY_PATH, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after), changed },
  excluded: ["app runtime", "gameplay content", "package.json", "P2-P4", "SDD", "tests", "other authorities", "git", "delete", "deploy"],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRM) throw new Error("missing_confirmation:--confirm-part1-combat-reward-authority-refresh");
  if (!changed) { console.log(JSON.stringify(report, null, 2)); process.exit(0); }
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, id);
  if (existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  mkdirSync(BACKUP_ROOT, { recursive: true });
  mkdirSync(backupDir, { recursive: false });
  const destination = path.join(backupDir, "files", AUTHORITY_PATH);
  mkdirSync(path.dirname(destination), { recursive: true });
  copyFileSync(path.resolve(ROOT, AUTHORITY_PATH), destination);
  const copied = readFileSync(destination);
  if (!copied.equals(before)) throw new Error("backup_readback_mismatch");
  const manifest = jsonText({ schema: "donggrol.p1_combat_reward_authority_refresh_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), approval: APPROVAL, files: [{ relative: AUTHORITY_PATH, bytes: before.length, sha256: sha256(before) }] });
  writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  writeFileSync(path.resolve(ROOT, AUTHORITY_PATH), after);
  if (sha256(readBuffer(AUTHORITY_PATH)) !== sha256(after)) throw new Error("write_readback_mismatch");
  report.writes_performed = true;
  report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(Buffer.from(manifest)) };
  writeFileSync(path.join(backupDir, "result.json"), jsonText(report));
}

console.log(JSON.stringify(report, null, 2));
