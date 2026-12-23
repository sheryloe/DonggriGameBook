#!/usr/bin/env node
import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET_RELATIVE = "scripts/audit-part1-choice-resource-repeat-safety.mjs";
const TARGET = path.join(ROOT, TARGET_RELATIVE);
const CONFIRM = "--confirm-part1-choice-resource-authority-retry-006";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-18\\p1-choice-resource-authority-retry-006";
const EXPECTED_BEFORE_SHA = "ce24c75984fbb7ecbd5b7f7fe6e56541c17f172f7b41605f60a6c1bc0b3c42d7";
const OLD = "act.filter(x=>time(x.event,x)===1).length!==265||act.filter(x=>time(x.event,x)===2).length!==64";
const NEW = "act.filter(x=>time(x.event,x)===1).length!==266||act.filter(x=>time(x.event,x)===2).length!==63";
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply"), confirmed = args.has(CONFIRM), selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");
const sha = (value) => createHash("sha256").update(value).digest("hex");
const before = readFileSync(TARGET);
if (sha(before) !== EXPECTED_BEFORE_SHA) throw new Error(`live_authority_drift:${sha(before)}`);
let desired = before.toString("utf8");
const first = desired.indexOf(OLD);
if (first < 0 || desired.indexOf(OLD, first + OLD.length) >= 0) throw new Error("stale_predicate_anchor_not_exactly_once");
desired = desired.slice(0, first) + NEW + desired.slice(first + OLD.length);
const after = Buffer.from(desired), changed = !before.equals(after);
if (!changed || !desired.includes("time1:266,time2:63") || !desired.includes("time1:265,time2:63")) throw new Error("distribution_authority_incomplete");
const report = {
  schema: "donggrol.p1_choice_resource_authority_retry_006_ops.v1",
  approval: "APR-P1-CHOICE-RESOURCE-AUTHORITY-RETRY-006",
  mode: selfTest ? "self-test" : apply ? "apply" : "plan",
  status: selfTest ? "self-test-passed" : apply ? "committed-preverification" : "planned",
  correction: { old_predicate: "time1=265,time2=64", new_predicate: "time1=266,time2=63", product_writes: 0 },
  target: { relative: TARGET_RELATIVE, before_sha256: sha(before), after_sha256: sha(after), changed },
  required_apply_flags: ["--apply", CONFIRM], writes_performed: false, recovery: null,
};
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  const id = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`, dir = path.join(BACKUP_ROOT, id), backup = path.join(dir, "files", TARGET_RELATIVE);
  if (existsSync(dir)) throw new Error(`backup_exists:${dir}`);
  mkdirSync(path.dirname(backup), { recursive: true }); copyFileSync(TARGET, backup);
  if (!readFileSync(backup).equals(before)) throw new Error("backup_readback_mismatch");
  const manifest = Buffer.from(`${JSON.stringify({ schema: "donggrol.p1_choice_resource_authority_retry_006_backup.v1", attempt_id: id, created_at_utc: new Date().toISOString(), previous_attempt: "E:/DonggriPlatform_Asset/backups/DonggrolGameBook/2026-08-18/p1-choice-resource-authority-retry-005/20260818T052203710Z-c2371999", target: { absolute: TARGET, backup, bytes: before.length, sha256: sha(before) } }, null, 2)}\n`);
  writeFileSync(path.join(dir, "prechange-manifest.json"), manifest);
  if (!readFileSync(path.join(dir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
  writeFileSync(TARGET, after); if (!readFileSync(TARGET).equals(after)) throw new Error("target_readback_mismatch");
  const gate = spawnSync("cmd.exe", ["/d", "/c", "npm", "run", "qa:part1:choice-resource-repeat-safety"], { cwd: ROOT, encoding: "utf8", maxBuffer: 20_000_000 });
  report.writes_performed = true; report.recovery = { backup_dir: dir, manifest_sha256: sha(manifest) }; report.focused_gate_exit_code = gate.status;
  report.status = gate.status === 0 ? "terminal-verified" : "failed-closed-committed";
  writeFileSync(path.join(dir, "result.json"), `${JSON.stringify(report, null, 2)}\n`);
  if (gate.status !== 0) throw new Error(`package_gate_failed:${gate.stderr || gate.stdout}`);
}
console.log(JSON.stringify(report, null, 2));
