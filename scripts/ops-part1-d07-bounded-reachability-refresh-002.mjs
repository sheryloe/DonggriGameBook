#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CONFIRM = "--confirm-part1-d07-bounded-reachability-refresh-002";
const NESTED_CONFIRM = "--confirm-part1-d07-bounded-reachability";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-19\\p1-d07-bounded-reachability-refresh-002";
const TARGETS = [
  { relative: "scripts/audit-part1-bounded-state-reachability.mjs", sha256: "0d84c44a03f51f7dfedf99eca4f4105284d6df2b932c788e29d732488dac5686" },
  { relative: "scripts/ops-part1-d07-bounded-reachability.mjs", sha256: "4f99f8af90273482f87b2413ee86d9c0b1df76f3ff62ee9711535127b410a812" },
];
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply"), confirmed = args.has(CONFIRM), selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const sha = (value) => createHash("sha256").update(value).digest("hex"), abs = (relative) => path.join(ROOT, relative);
const before = new Map(); for (const target of TARGETS) { const bytes = readFileSync(abs(target.relative)); if (sha(bytes) !== target.sha256) throw new Error(`preimage_drift:${target.relative}:${sha(bytes)}`); before.set(target.relative, bytes); }
const desired = new Map(before);
const replaceOnce = (source, oldValue, newValue, label) => { const first = source.indexOf(oldValue); if (first < 0 || source.indexOf(oldValue, first + oldValue.length) >= 0) throw new Error(`anchor_not_exactly_once:${label}`); return source.slice(0, first) + newValue + source.slice(first + oldValue.length); };
let audit = before.get(TARGETS[0].relative).toString("utf8");
for (const [oldValue, newValue, label] of [["condition_entries: 123", "condition_entries: 124", "condition_entries"], ["expressions: 48", "expressions: 49", "expressions"], ["atoms: 60", "atoms: 61", "atoms"], ["keys: 56", "keys: 57", "keys"], ["representative_assignments: 751", "representative_assignments: 753", "representative_assignments"], ["event_representative_assignments: 725", "event_representative_assignments: 727", "event_assignments"]]) audit = replaceOnce(audit, oldValue, newValue, label);
desired.set(TARGETS[0].relative, Buffer.from(audit));
let ops = before.get(TARGETS[1].relative).toString("utf8"); ops = replaceOnce(ops, '"representative_assignments:750:751"', '"representative_assignments:752:753"', "truth_cube_fixture"); desired.set(TARGETS[1].relative, Buffer.from(ops));
const changes = [...desired].map(([relative, after]) => ({ relative, before: before.get(relative), after, before_sha256: sha(before.get(relative)), after_sha256: sha(after), changed: !before.get(relative).equals(after) }));
if (changes.some((item) => !item.changed)) throw new Error("expected_change_missing");
const report = { schema: "donggrol.p1_d07_bounded_reachability_refresh_002_ops.v1", approval: "APR-P1-LOCAL-AUTONOMOUS-CLOSEOUT-001", mode: selfTest ? "self-test" : apply ? "apply" : "plan", status: selfTest ? "self-test-passed" : apply ? "committed-preverification" : "planned", expected: { nodes: 37, events: 370, choices: 540, condition_entries: 124, expressions: 49, atoms: 61, keys: 57, representative_assignments: 753, event_representative_assignments: 727, node_representative_assignments: 26 }, targets: changes.map(({ before: _before, after: _after, ...item }) => item), required_apply_flags: ["--apply", CONFIRM], writes_performed: false, recovery: null, nested: null };
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`, dir = path.join(BACKUP_ROOT, id), rows = [];
  if (existsSync(dir)) throw new Error(`backup_exists:${dir}`);
  for (const item of changes) { const backup = path.join(dir, "files", item.relative); mkdirSync(path.dirname(backup), { recursive: true }); copyFileSync(abs(item.relative), backup); if (!readFileSync(backup).equals(item.before)) throw new Error(`backup_readback:${item.relative}`); rows.push({ relative: item.relative, bytes: item.before.length, sha256: item.before_sha256 }); }
  const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.p1_d07_bounded_reachability_refresh_002_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), files: rows }, null, 2)}\n`); writeFileSync(path.join(dir, "prechange-manifest.json"), manifest); if (!readFileSync(path.join(dir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
  for (const item of changes) { writeFileSync(abs(item.relative), item.after); if (!readFileSync(abs(item.relative)).equals(item.after)) throw new Error(`target_readback:${item.relative}`); }
  const nestedScript = abs(TARGETS[1].relative); const plan = spawnSync(process.execPath, [nestedScript], { cwd: ROOT, encoding: "utf8", maxBuffer: 60_000_000 }); if (plan.status !== 0) throw new Error(`nested_plan_failed:${plan.stderr || plan.stdout}`);
  const nested = spawnSync(process.execPath, [nestedScript, "--apply", NESTED_CONFIRM], { cwd: ROOT, encoding: "utf8", maxBuffer: 80_000_000 }); report.writes_performed = true; report.recovery = { backup_dir: dir, manifest_sha256: sha(manifest) }; report.nested_exit_code = nested.status; try { report.nested = JSON.parse(nested.stdout); } catch { report.nested = { stdout: nested.stdout, stderr: nested.stderr }; } report.status = nested.status === 0 ? "terminal-verified" : "failed-closed-committed"; writeFileSync(path.join(dir, "result.json"), `${JSON.stringify(report, null, 2)}\n`); if (nested.status !== 0) throw new Error(`nested_apply_failed:${nested.stderr || nested.stdout}`);
}
console.log(JSON.stringify(report, null, 2));
