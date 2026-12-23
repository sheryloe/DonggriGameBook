#!/usr/bin/env node
// Re-derive docs/ops/PART2_P4_NARRATIVE_INVARIANCE.json from the CURRENT ch06..ch20 bytes.
//
//   node scripts/write-part2-p4-narrative-invariance.mjs --plan
//   node scripts/write-part2-p4-narrative-invariance.mjs --apply --confirm-p2-p4-narrative-invariance \
//        --plan-digest=<sha256 from --plan> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx> --captured-at-utc=<ISO ms Z>
//
// The authority is a SNAPSHOT of the protected P2-P4 baseline. It is not an approval of any P2-P4
// semantic change - the NPC foreshadow lane (APR-DGB-NPC-FORESHADOW-P1-P4-001) already changed those
// bytes with its own approval and left this file at its 2026-09-01 value, so every gate that reads it
// (audit-part2-p4-narrative-invariance, audit-part1-step13-editorial-v2, audit-part1-canon-lock chain,
// c04/c12 fingerprints) fails for a stale reason. This helper moves the snapshot forward and nothing else:
// the key set and key order of the file are preserved exactly, only values change.
//
// Formula is the one the auditor uses (scripts/audit-part2-p4-narrative-invariance.mjs): rows of
// {file, bytes, sha256} for ch06..ch20 in order, projection = sha256(JSON.stringify(rows)).
//
// Contract mirrors scripts/refresh-part1-final-text-authorities.mjs: exactly one of --plan/--apply, a
// plan digest that must be echoed back, a fresh E backup directory that must not pre-exist, readback
// after every write, CAS before the write, temp file + rename, and no automatic retry.

import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-SIDEQUEST-BUDGET-AUTHORITY-001";
const CONFIRM = "--confirm-p2-p4-narrative-invariance";
const TARGET = "docs/ops/PART2_P4_NARRATIVE_INVARIANCE.json";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-05\p2-p4-narrative-invariance-reseal`;
const EXPECTED_SCHEMA = "donggrol.p2_p4_narrative_invariance.v1";
const EXPECTED_SCOPE = "private/content/data/chapters/ch06.json..ch20.json";
const EXPECTED_KEYS = ["schema", "captured_at", "scope", "files", "bytes", "projection_sha256", "file_sha256", "authority"];

const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan");
const applyMode = args.has("--apply");
const confirmed = args.has(CONFIRM);
const valueArg = (prefix) => argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? null;
const suppliedDigest = valueArg("--plan-digest=");
const suppliedAttempt = valueArg("--attempt-id=");
const suppliedCapturedAt = valueArg("--captured-at-utc=");
const allowedArg = (arg) => ["--plan", "--apply", CONFIRM].includes(arg)
  || ["--plan-digest=", "--attempt-id=", "--captured-at-utc="].some((prefix) => arg.startsWith(prefix));
for (const arg of argv) if (!allowedArg(arg)) throw new Error(`unknown_argument:${arg}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required:--plan_or_--apply");
if (confirmed && !applyMode) throw new Error("confirmation_without_apply");
if (applyMode && (!confirmed || !suppliedDigest || !suppliedAttempt || !suppliedCapturedAt)) {
  throw new Error(`apply_requires:${CONFIRM},--plan-digest,--attempt-id,--captured-at-utc`);
}

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const stable = (value) => JSON.stringify(value);
const prettyJson = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const repoPath = (relative) => path.join(ROOT, relative);
const attemptId = suppliedAttempt ?? `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
const capturedAt = suppliedCapturedAt ?? new Date().toISOString();
if (!/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(capturedAt) || !Number.isFinite(Date.parse(capturedAt))) {
  throw new Error(`invalid_captured_at_utc:${capturedAt}`);
}
if (Date.parse(capturedAt) > Date.now()) throw new Error(`captured_at_in_future:${capturedAt}`);

// --- current authority -------------------------------------------------------------------------
const before = fs.readFileSync(repoPath(TARGET));
const oldAuthority = JSON.parse(before.toString("utf8"));
if (oldAuthority.schema !== EXPECTED_SCHEMA) throw new Error(`schema_drift:${oldAuthority.schema}`);
if (oldAuthority.scope !== EXPECTED_SCOPE) throw new Error(`scope_drift:${oldAuthority.scope}`);
if (stable(Object.keys(oldAuthority)) !== stable(EXPECTED_KEYS)) throw new Error(`key_set_drift:${Object.keys(oldAuthority).join(",")}`);
if (oldAuthority.files !== 15) throw new Error(`files_drift:${oldAuthority.files}`);

// --- live rows, exactly as the auditor computes them --------------------------------------------
const rows = [];
const fileSha = {};
for (let number = 6; number <= 20; number += 1) {
  const chapterId = `CH${String(number).padStart(2, "0")}`;
  const relative = `private/content/data/chapters/${chapterId.toLowerCase()}.json`;
  const raw = fs.readFileSync(repoPath(relative));
  const parsed = JSON.parse(raw.toString("utf8"));
  if (parsed.chapter_id !== chapterId) throw new Error(`chapter_id_drift:${relative}:${parsed.chapter_id}`);
  const digest = sha256(raw);
  rows.push({ file: relative, bytes: fs.statSync(repoPath(relative)).size, sha256: digest });
  fileSha[chapterId] = digest;
}
const projection = sha256(stable(rows));
const bytes = rows.reduce((sum, row) => sum + row.bytes, 0);
const alreadyCurrent = projection === oldAuthority.projection_sha256
  && stable(fileSha) === stable(oldAuthority.file_sha256)
  && bytes === oldAuthority.bytes;

const refreshed = {
  ...oldAuthority,
  captured_at: capturedAt,
  files: rows.length,
  bytes,
  projection_sha256: projection,
  file_sha256: fileSha,
};
if (stable(Object.keys(refreshed)) !== stable(EXPECTED_KEYS)) throw new Error("refreshed_key_set_drift");
const after = prettyJson(refreshed);

const changedChapters = Object.keys(fileSha).filter((id) => fileSha[id] !== oldAuthority.file_sha256[id]);
const planContract = {
  approval: APPROVAL,
  target: TARGET,
  before_sha256: sha256(before),
  before_bytes: before.length,
  before_projection_sha256: oldAuthority.projection_sha256,
  before_captured_at: oldAuthority.captured_at,
  after_sha256: sha256(after),
  after_bytes: after.length,
  after_projection_sha256: projection,
  after_captured_at: capturedAt,
  chapter_bytes_total: bytes,
  changed_chapters: changedChapters,
  rows,
  preserved: { schema: oldAuthority.schema, scope: oldAuthority.scope, authority: oldAuthority.authority, key_order: EXPECTED_KEYS },
  already_current: alreadyCurrent,
};
const planDigest = sha256(Buffer.from(stable(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);

const report = {
  schema: "donggrol.p2_p4_narrative_invariance_reseal.v1",
  mode: planMode ? "plan" : "apply",
  status: planMode ? "planned" : "prebackup",
  plan_digest: planDigest,
  attempt_id: attemptId,
  ...planContract,
  writes_performed: false,
  recovery: null,
  required_apply_flags: [
    "--apply",
    CONFIRM,
    `--plan-digest=${planDigest}`,
    `--attempt-id=${attemptId}`,
    `--captured-at-utc=${capturedAt}`,
  ],
};

if (applyMode) {
  if (alreadyCurrent) throw new Error("already_current:no_write_needed");
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.mkdirSync(path.dirname(backupPath), { recursive: true });
  fs.copyFileSync(repoPath(TARGET), backupPath);
  const backupBody = fs.readFileSync(backupPath);
  if (!backupBody.equals(before)) throw new Error("backup_readback_mismatch");
  const manifest = {
    schema: "donggrol.p2_p4_narrative_invariance_backup.v1",
    approval: APPROVAL,
    attempt_id: attemptId,
    created_at_utc: new Date().toISOString(),
    plan_digest: planDigest,
    files: [{ relative: TARGET, source: repoPath(TARGET), backup: backupPath, bytes: backupBody.length, sha256: sha256(backupBody), readback_verified: true }],
  };
  const manifestBody = prettyJson(manifest);
  const manifestPath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(manifestPath, manifestBody);
  if (!fs.readFileSync(manifestPath).equals(manifestBody)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(repoPath(TARGET)).equals(before)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${repoPath(TARGET)}.p2p4inv-${attemptId}.tmp`;
  fs.writeFileSync(temporary, after);
  if (!fs.readFileSync(temporary).equals(after)) throw new Error("temporary_readback_mismatch");
  fs.renameSync(temporary, repoPath(TARGET));
  if (!fs.readFileSync(repoPath(TARGET)).equals(after)) throw new Error("target_readback_mismatch");
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = {
    attempt_id: attemptId,
    backup_dir: backupDir,
    prechange_manifest: manifestPath,
    prechange_manifest_sha256: sha256(manifestBody),
    backup_readback_verified: true,
  };
  const receiptBody = prettyJson(report);
  const receiptPath = path.join(backupDir, "apply-result.json");
  fs.writeFileSync(receiptPath, receiptBody);
  if (!fs.readFileSync(receiptPath).equals(receiptBody)) throw new Error("apply_receipt_readback_mismatch");
}

console.log(JSON.stringify(report, null, 2));
