#!/usr/bin/env node
// WI-122 re-freeze, second half (APR-DGB-REM-007): docs/ops/PART1_9500_QUALITY_CONTRACT.json pins a projection of
// the protected P2~P4 scope (and of the TTS scope) that the 2026-08-24 step-00 freeze enumerated. Approved edits
// to ch06~20 move that projection, so the contract audit stops at p2p4_fingerprint_drift. This helper re-derives
// `authority.p2_p4` (and `authority.tts` when it drifted) with the auditor's own formula and re-seals the payload.
//
//   node scripts/refresh-part1-9500-quality-contract-authority.mjs --plan
//   node scripts/refresh-part1-9500-quality-contract-authority.mjs --apply \
//        --confirm-part1-9500-quality-contract-authority --plan-digest=<sha256> --attempt-id=<id>
//
// The row LIST is never re-derived: it stays exactly the step-00 enumeration, so a file appearing or disappearing
// from the protected scope still fails closed instead of being absorbed silently.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-REM-007";
const CONFIRM = "--confirm-part1-9500-quality-contract-authority";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-06\p1-9500-quality-contract-authority-refreeze`;
const CONTRACT = "docs/ops/PART1_9500_QUALITY_CONTRACT.json";
const AUDITOR = "scripts/audit-part1-9500-quality-contract.mjs";
const STEP00_REPORT = String.raw`G:\Donggri_DevDrive\storage\codex-control\specs\20260824-donggrolgamebook-p1-9500-quality-remediation-v1\evidence\DonggrolGameBook\2026-08-24\step-00-authority-freeze\20260824T093623123Z-4b8d26ae\authority-freeze.json`;

const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan");
const applyMode = args.has("--apply");
const confirmed = args.has(CONFIRM);
const valueArg = (prefix) => argv.find((a) => a.startsWith(prefix))?.slice(prefix.length) ?? null;
const suppliedDigest = valueArg("--plan-digest=");
const suppliedAttempt = valueArg("--attempt-id=");
const allowedArg = (a) => ["--plan", "--apply", CONFIRM].includes(a) || ["--plan-digest=", "--attempt-id="].some((p) => a.startsWith(p));
for (const a of argv) if (!allowedArg(a)) throw new Error(`unknown_argument:${a}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required:--plan_or_--apply");
if (confirmed && !applyMode) throw new Error("confirmation_without_apply");
if (applyMode && (!confirmed || !suppliedDigest || !suppliedAttempt)) throw new Error(`apply_requires:${CONFIRM},--plan-digest,--attempt-id`);
const attemptId = suppliedAttempt ?? "00000000T000000000Z-00000000";
if (applyMode && !/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);

const sha256 = (v) => createHash("sha256").update(v).digest("hex");
const prettyJson = (v) => Buffer.from(`${JSON.stringify(v, null, 2)}\n`);
const repoPath = (rel) => path.join(ROOT, rel);
function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    const out = {};
    for (const key of Object.keys(value).sort((a, b) => a.localeCompare(b))) out[key] = stableValue(value[key]);
    return out;
  }
  return value;
}
const stableStringify = (v) => JSON.stringify(stableValue(v));
const shaStable = (v) => sha256(stableStringify(v));
const fileRow = (relative) => {
  const absolute = repoPath(relative);
  const stat = fs.lstatSync(absolute);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`non_regular_file:${relative}`);
  const bytes = fs.readFileSync(absolute);
  return { path: String(relative).replaceAll("\\", "/"), bytes: bytes.length, sha256: sha256(bytes) };
};

const failures = [];
const contractBytes = fs.readFileSync(repoPath(CONTRACT));
const contract = JSON.parse(contractBytes.toString("utf8"));
const auditorSha = sha256(fs.readFileSync(repoPath(AUDITOR)));
if (auditorSha !== contract.integrity.auditor_source_sha256) failures.push(`auditor_source_drift:${auditorSha}`);
{
  const payload = structuredClone(contract);
  payload.integrity.contract_payload_sha256 = null;
  if (shaStable(payload) !== contract.integrity.contract_payload_sha256) failures.push("contract_payload_hash_mismatch_before");
}
const step00Bytes = fs.readFileSync(STEP00_REPORT);
if (sha256(step00Bytes) !== contract.authority.step00.report_sha256) failures.push("step00_report_hash_mismatch");
const step00 = JSON.parse(step00Bytes.toString("utf8"));
const p2Rows = step00.authority.p2_p4.protected_scope.rows;
if (p2Rows.length !== contract.authority.p2_p4.files) failures.push(`p2p4_row_count:${p2Rows.length}:${contract.authority.p2_p4.files}`);
const currentP2 = p2Rows.map((row) => fileRow(row.path));
const currentTts = contract.authority.tts.rows.map((row) => fileRow(row.path));

const runtime = JSON.parse(fs.readFileSync(repoPath("public/runtime-content/game-content-pack.json"), "utf8"));
const p2p4Ids = Object.keys(runtime.chapters ?? {}).filter((id) => !["CH01", "CH02", "CH03", "CH04", "CH05"].includes(id)).sort();
const runtimeFingerprint = sha256(JSON.stringify(p2p4Ids.map((id) => [id, runtime.chapters[id]])));

const next = structuredClone(contract);
next.authority.p2_p4.projection_sha256 = shaStable(currentP2);
next.authority.p2_p4.bytes = currentP2.reduce((sum, row) => sum + row.bytes, 0);
next.authority.p2_p4.runtime_fingerprint_sha256 = runtimeFingerprint;
next.authority.tts.projection_sha256 = shaStable(currentTts);
next.authority.tts.rows = currentTts;
{
  const payload = structuredClone(next);
  payload.integrity.contract_payload_sha256 = null;
  next.integrity.contract_payload_sha256 = shaStable(payload);
}
const nextBytes = prettyJson(next);

const diffs = [];
const walk = (a, b, p) => {
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) { diffs.push(p); return; }
  if (Array.isArray(a)) { if (a.length !== b.length) { diffs.push(`${p}#len`); return; } a.forEach((v, i) => walk(v, b[i], `${p}/${i}`)); return; }
  if (a && typeof a === "object") { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], `${p}/${k}`); return; }
  if (a !== b) diffs.push(p);
};
walk(contract, next, "");
const allowed = (d) => d === "/integrity/contract_payload_sha256"
  || ["/authority/p2_p4/projection_sha256", "/authority/p2_p4/bytes", "/authority/p2_p4/runtime_fingerprint_sha256", "/authority/tts/projection_sha256"].includes(d)
  || /^\/authority\/tts\/rows\/\d+\/(bytes|sha256)$/u.test(d);
const unexpected = diffs.filter((d) => !allowed(d));
if (unexpected.length) failures.push(`unexpected_diff:${unexpected.slice(0, 6).join(",")}`);
if (!diffs.length) failures.push("no_drift_to_refreeze");

const planContract = {
  approval: APPROVAL, work_item: "WI-122", contract: CONTRACT,
  before_sha256: sha256(contractBytes), after_sha256: sha256(nextBytes),
  p2_p4: { files: currentP2.length, before_projection: contract.authority.p2_p4.projection_sha256, after_projection: next.authority.p2_p4.projection_sha256, before_bytes: contract.authority.p2_p4.bytes, after_bytes: next.authority.p2_p4.bytes, changed_rows: currentP2.filter((row, i) => row.sha256 !== p2Rows[i].sha256).length },
  tts: { files: currentTts.length, before_projection: contract.authority.tts.projection_sha256, after_projection: next.authority.tts.projection_sha256 },
  runtime_fingerprint: { before: contract.authority.p2_p4.runtime_fingerprint_sha256, after: runtimeFingerprint },
  changed_paths: diffs.filter((d) => d !== "/integrity/contract_payload_sha256").slice(0, 12),
};
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_9500_quality_contract_authority_refreeze.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.length}:${failures.slice(0, 3).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files", path.dirname(CONTRACT)), { recursive: true });
  const backupPath = path.join(backupDir, "files", CONTRACT);
  fs.copyFileSync(repoPath(CONTRACT), backupPath);
  const backupBody = fs.readFileSync(backupPath);
  if (!backupBody.equals(contractBytes)) throw new Error("backup_readback_mismatch");
  const prechangeBody = prettyJson({ schema: "donggrol.p1_9500_quality_contract_authority_refreeze_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: CONTRACT, backup: backupPath, bytes: backupBody.length, sha256: sha256(backupBody) }] });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechangeBody);
  if (!fs.readFileSync(prechangePath).equals(prechangeBody)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(repoPath(CONTRACT)).equals(contractBytes)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${repoPath(CONTRACT)}.authority-${attemptId}.tmp`;
  fs.writeFileSync(temporary, nextBytes);
  if (!fs.readFileSync(temporary).equals(nextBytes)) throw new Error("temporary_readback_mismatch");
  fs.renameSync(temporary, repoPath(CONTRACT));
  if (!fs.readFileSync(repoPath(CONTRACT)).equals(nextBytes)) throw new Error(`target_readback_mismatch:recover_from=${backupDir}`);
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, prechange_manifest: prechangePath, prechange_manifest_sha256: sha256(prechangeBody) };
  const receiptBody = prettyJson(report);
  const receiptPath = path.join(backupDir, "apply-result.json");
  fs.writeFileSync(receiptPath, receiptBody);
  if (!fs.readFileSync(receiptPath).equals(receiptBody)) throw new Error("apply_receipt_readback_mismatch");
}
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
