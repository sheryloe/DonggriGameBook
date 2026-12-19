#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET_RELATIVE = "scripts/ops-part1-c12-current-authority.mjs";
const TARGET = path.join(ROOT, TARGET_RELATIVE);
const CONFIRM = "--confirm-part1-c12-current-authority-refresh-002";
const NESTED_CONFIRM = "--confirm-part1-c12-current-authority";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-18\\p1-c12-current-authority-refresh-002";
const EXPECTED_BEFORE_SHA = "6669fc762d18eb491041c848784cb4ac0c88a5064545146851daa21a9c6edd4c";
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply"), confirmed = args.has(CONFIRM), selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const sha = (value) => createHash("sha256").update(value).digest("hex");
const before = readFileSync(TARGET);
if (sha(before) !== EXPECTED_BEFORE_SHA) throw new Error(`generator_drift:${sha(before)}`);
let desired = before.toString("utf8");
const replacements = [
  ["const PRIMARY_OVERRIDES={\n  ch01_signal_keep_broadcast:\"social\"", "const PRIMARY_OVERRIDES={\n  ch01_writer_safe_loot:\"social\",ch01_signal_keep_broadcast:\"social\"", "primary_override"],
  ["const SECONDARY_OVERRIDES={\n  ch01_signal_keep_broadcast:[\"resource\"]", "const SECONDARY_OVERRIDES={\n  ch01_writer_safe_loot:[],ch01_signal_keep_broadcast:[\"resource\"]", "secondary_override"],
  ["driftKeys.length!==68", "driftKeys.length!==69", "drift_count_guard"],
  ["{information:84,social:25,stealth:52,resource:114,force:54}", "{information:84,social:26,stealth:52,resource:113,force:54}", "primary_counts"],
  ["generated_at_utc:\"2026-08-17T16:00:00.000Z\"", "generated_at_utc:\"2026-08-18T05:30:00.000Z\"", "generated_at"],
  ["current_choice_resource_projection_sha256:\"fd61f77359425fa2c18ee3802520d82aa07f285e0bae505b388f7a5871cb5e28\"", "current_choice_resource_projection_sha256:\"f7f6f7c69f02b7b1778b43a38269581e89460d1e0173862406593775a767c7bb\"", "choice_projection"],
  ["evidence_unchanged_rows:260,current_drift_rows:68", "evidence_unchanged_rows:259,current_drift_rows:69", "reconciliation_rows"],
  ["primary_reclassifications:23,reviewed_row_count:69", "primary_reclassifications:24,reviewed_row_count:70", "reconciliation_review"],
  ["population:{actionable:329,outcomes:211,multi_choice_events:145,unchanged:260,drift:68,added:1}", "population:{actionable:329,outcomes:211,multi_choice_events:145,unchanged:259,drift:69,added:1}", "report_population"],
];
for (const [oldValue, newValue, label] of replacements) {
  const first = desired.indexOf(oldValue);
  if (first < 0 || desired.indexOf(oldValue, first + oldValue.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`);
  desired = desired.slice(0, first) + newValue + desired.slice(first + oldValue.length);
}
const after = Buffer.from(desired);
if (before.equals(after)) throw new Error("expected_generator_change_missing");
const report = {
  schema: "donggrol.p1_c12_current_authority_refresh_002_ops.v1",
  approval: "APR-P1-LOCAL-CONTINUATION-002",
  mode: selfTest ? "self-test" : apply ? "apply" : "plan",
  status: selfTest ? "self-test-passed" : apply ? "committed-preverification" : "planned",
  contract: { actionable: 329, outcomes: 211, multi_choice_events: 145, primary_counts: { information: 84, social: 26, stealth: 52, resource: 113, force: 54 }, c12_pass: false, next_gate: "25-cell coverage and paired-control causality" },
  target: { relative: TARGET_RELATIVE, before_sha256: sha(before), after_sha256: sha(after) },
  required_apply_flags: ["--apply", CONFIRM], writes_performed: false, recovery: null, nested_authority: null,
};
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`, dir = path.join(BACKUP_ROOT, id), backup = path.join(dir, "files", TARGET_RELATIVE);
  if (existsSync(dir)) throw new Error(`backup_exists:${dir}`);
  mkdirSync(path.dirname(backup), { recursive: true }); copyFileSync(TARGET, backup);
  if (!readFileSync(backup).equals(before)) throw new Error("backup_readback_mismatch");
  const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.p1_c12_current_authority_refresh_002_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), target: { absolute: TARGET, backup, bytes: before.length, sha256: sha(before) } }, null, 2)}\n`);
  writeFileSync(path.join(dir, "prechange-manifest.json"), manifest);
  if (!readFileSync(path.join(dir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
  writeFileSync(TARGET, after); if (!readFileSync(TARGET).equals(after)) throw new Error("generator_readback_mismatch");
  const plan = spawnSync(process.execPath, [TARGET], { cwd: ROOT, encoding: "utf8", maxBuffer: 40_000_000 });
  if (plan.status !== 0) throw new Error(`nested_plan_failed:${plan.stderr || plan.stdout}`);
  const nested = spawnSync(process.execPath, [TARGET, "--apply", NESTED_CONFIRM], { cwd: ROOT, encoding: "utf8", maxBuffer: 80_000_000 });
  report.writes_performed = true; report.recovery = { backup_dir: dir, manifest_sha256: sha(manifest) }; report.nested_exit_code = nested.status;
  try { report.nested_authority = JSON.parse(nested.stdout); } catch { report.nested_authority = { stdout: nested.stdout, stderr: nested.stderr }; }
  report.status = nested.status === 0 ? "terminal-verified-classification-only" : "failed-closed-committed";
  writeFileSync(path.join(dir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
  if (nested.status !== 0) throw new Error(`nested_apply_failed:${nested.stderr || nested.stdout}`);
}
console.log(JSON.stringify(report, null, 2));
