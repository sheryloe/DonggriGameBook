#!/usr/bin/env node
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const TARGET = "scripts/audit-part1-canon-lock.mjs";
const MANIFEST = "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json";
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-canon-preview-authority-refresh-003";
const CONFIRM = "--confirm-part1-canon-preview-authority-refresh-003";
const args = new Set(process.argv.slice(2));
for (const arg of args) if (!["--apply", CONFIRM, "--self-test"].includes(arg)) throw new Error(`unknown_argument:${arg}`);
const apply = args.has("--apply");
const confirmed = args.has(CONFIRM);
const selfTest = args.has("--self-test");
if (confirmed && !apply) throw new Error("confirmation_without_apply");
if (selfTest && (apply || confirmed)) throw new Error("self_test_must_be_read_only");

const abs = (relative) => path.join(ROOT, relative);
const read = (relative) => fs.readFileSync(abs(relative));
const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const manifest = JSON.parse(read(MANIFEST).toString("utf8"));
const exceptions = manifest.choices.filter((row) => row.status === "accepted_truth_repair_exception");
const unchanged = manifest.choices.filter((row) => row.status === "historical_hash_unchanged");
if (manifest.historical_count !== 48 || manifest.choices.length !== 48) throw new Error("protected_preview_count_drift");
if (exceptions.length !== 9 || unchanged.length !== 39) throw new Error(`protected_preview_status_drift:${unchanged.length}:${exceptions.length}`);
if (manifest.unchanged_count !== 39 || manifest.accepted_truth_repair_exception_count !== 9) throw new Error("protected_preview_summary_drift");
const expectedIds = [
  "ch01_signal_precise", "ch04_cold_record", "ch04_cold_locals", "ch04_badge_forge",
  "ch05_ara_first", "ch05_data_record", "ch05_data_limited", "ch05_data_broadcast", "ch05_cooling_break"
];
if (JSON.stringify(exceptions.map((row) => row.choice_id)) !== JSON.stringify(expectedIds)) throw new Error("protected_preview_exception_identity_drift");

const before = read(TARGET);
let desired = before.toString("utf8");
function replaceOnce(oldText, newText, label) {
  const count = desired.split(oldText).length - 1;
  if (count === 0 && desired.includes(newText)) return;
  if (count !== 1) throw new Error(`anchor_count:${label}:${count}`);
  desired = desired.replace(oldText, newText);
}
replaceOnce("check(previewExceptions === 4, `authored_preview_exception_count:${previewExceptions}`);", "check(previewExceptions === 9, `authored_preview_exception_count:${previewExceptions}`);", "exception-count");
replaceOnce("authored_previews: { total: 48, unchanged: 44, truth_repair_exceptions: 4 }", "authored_previews: { total: 48, unchanged: 39, truth_repair_exceptions: 9 }", "summary");
const after = Buffer.from(desired);
const changed = !before.equals(after);
const report = {
  schema: "donggrol.p1_canon_preview_authority_refresh_003_ops.v1",
  approval: "APR-P1-CANON-PREVIEW-AUTHORITY-REFRESH-003",
  mode: selfTest ? "self-test" : apply ? "apply" : "plan",
  status: selfTest ? "self-test-passed" : changed ? apply ? "committed-preverification" : "planned" : "already-applied-no-write",
  protected_preview_authority: { total: 48, unchanged: 39, truth_repair_exceptions: 9, exception_choice_ids: expectedIds },
  target: { relative: TARGET, before_bytes: before.length, before_sha256: sha256(before), after_bytes: after.length, after_sha256: sha256(after) },
  required_apply_flags: ["--apply", CONFIRM],
  writes_performed: false,
  recovery: null
};
if (apply) {
  if (!confirmed) throw new Error(`missing_confirmation:${CONFIRM}`);
  if (changed) {
    const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
    const backupDir = path.join(BACKUP_ROOT, attemptId);
    const backupPath = path.join(backupDir, "files", TARGET);
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.copyFileSync(abs(TARGET), backupPath);
    if (!fs.readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
    const backupManifest = json({ schema: "donggrol.p1_canon_preview_authority_refresh_003_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), target: { relative: TARGET, absolute: abs(TARGET), backup: backupPath, bytes: before.length, sha256: sha256(before) } });
    fs.writeFileSync(path.join(backupDir, "prechange-manifest.json"), backupManifest);
    fs.writeFileSync(abs(TARGET), after);
    if (!read(TARGET).equals(after)) throw new Error("target_readback_mismatch");
    report.writes_performed = true;
    report.recovery = { backup_dir: backupDir, manifest_sha256: sha256(backupManifest) };
    fs.writeFileSync(path.join(backupDir, "result.json"), json(report));
  }
}
console.log(JSON.stringify(report, null, 2));
