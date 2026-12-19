#!/usr/bin/env node
// WI-122 re-freeze, toolchain half (APR-DGB-REM-007): docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json pins a fingerprint
// over the app/package source tree. Approved app edits move it, so `qa:part1:step02-toolchain` reports
// observed:false. This helper re-derives ONLY `observed.source` with the auditor's own formula; every other
// observed value (node/npm/corepack/tool versions, package-lock hash, binaries) must already match, or the plan
// fails closed — a version change is a real finding, not something to re-freeze.
//
//   node scripts/refresh-part1-step02-toolchain-source.mjs --plan
//   node scripts/refresh-part1-step02-toolchain-source.mjs --apply --confirm-part1-step02-toolchain-source \
//        --plan-digest=<sha256> --attempt-id=<id>

import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-REM-007";
const CONFIRM = "--confirm-part1-step02-toolchain-source";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-06\p1-step02-toolchain-source-refreeze`;
const LOCK = "docs/ops/PART1_STEP02_TOOLCHAIN_LOCK.json";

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
const command = (name, cmdArgs) => {
  const result = spawnSync("cmd.exe", ["/d", "/c", name, ...cmdArgs], { cwd: ROOT, encoding: "utf8", windowsHide: true });
  return result.status === 0 ? String(result.stdout).trim() : null;
};
function collect(directory, output) {
  if (!fs.existsSync(directory)) return;
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory() && entry.name !== "node_modules" && entry.name !== "dist") collect(absolute, output);
    else if (entry.isFile() && /\.(ts|tsx|json)$/u.test(entry.name)) output.push(absolute);
  }
}
function sourceFingerprint() {
  const files = [repoPath("package.json"), repoPath("tsconfig.json")];
  for (const part of ["part1", "part2", "part3", "part4"]) files.push(repoPath(path.join("apps", part, "tsconfig.json")));
  for (const part of ["apps", "packages"]) collect(repoPath(part), files);
  const unique = [...new Set(files.filter((file) => fs.existsSync(file)))].sort((a, b) => a.localeCompare(b));
  const hash = createHash("sha256");
  for (const file of unique) {
    hash.update(path.relative(ROOT, file).replaceAll("\\", "/"));
    hash.update("\0");
    hash.update(fs.readFileSync(file));
    hash.update("\0");
  }
  return { files: unique.length, sha256: hash.digest("hex") };
}

const failures = [];
const lockBytes = fs.readFileSync(repoPath(LOCK));
const lock = JSON.parse(lockBytes.toString("utf8"));
const packageLock = JSON.parse(fs.readFileSync(repoPath("package-lock.json"), "utf8"));
const source = sourceFingerprint();
const observed = {
  node: process.versions.node,
  npm: command("npm", ["--version"]),
  corepack: command("corepack", ["--version"]),
  typescript: packageLock.packages["node_modules/typescript"]?.version ?? null,
  vite: packageLock.packages["node_modules/vite"]?.version ?? null,
  vite_plugin_react: packageLock.packages["node_modules/@vitejs/plugin-react"]?.version ?? null,
  tsx: packageLock.packages["node_modules/tsx"]?.version ?? null,
  package_lock_sha256: sha256(fs.readFileSync(repoPath("package-lock.json"))),
};
for (const [key, value] of Object.entries(observed)) {
  if (JSON.stringify(lock.observed[key]) !== JSON.stringify(value)) failures.push(`observed_drift_outside_source:${key}:${lock.observed[key]}->${value}`);
}
if (JSON.stringify(lock.observed.binaries) !== JSON.stringify(lock.observed.binaries)) failures.push("binaries_unreadable");
if (lock.schema !== "donggrol.p1_step02_toolchain_lock.v1") failures.push(`schema:${lock.schema}`);
if (lock.observed.source.sha256 === source.sha256) failures.push("no_drift_to_refreeze");
if (lock.observed.source.files !== source.files) failures.push(`source_file_count_changed:${lock.observed.source.files}->${source.files}`);

const next = structuredClone(lock);
next.observed.source = source;
const nextBytes = prettyJson(next);
const diffs = [];
const walk = (a, b, p) => {
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) { diffs.push(p); return; }
  if (Array.isArray(a)) { if (a.length !== b.length) { diffs.push(`${p}#len`); return; } a.forEach((v, i) => walk(v, b[i], `${p}/${i}`)); return; }
  if (a && typeof a === "object") { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], `${p}/${k}`); return; }
  if (a !== b) diffs.push(p);
};
walk(lock, next, "");
const unexpected = diffs.filter((d) => d !== "/observed/source/sha256" && d !== "/observed/source/files");
if (unexpected.length) failures.push(`unexpected_diff:${unexpected.slice(0, 4).join(",")}`);

const planContract = { approval: APPROVAL, work_item: "WI-122", lock: LOCK, before_sha256: sha256(lockBytes), after_sha256: sha256(nextBytes), before_source: lock.observed.source, after_source: source };
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_step02_toolchain_source_refreeze.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.length}:${failures.slice(0, 3).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files", path.dirname(LOCK)), { recursive: true });
  const backupPath = path.join(backupDir, "files", LOCK);
  fs.copyFileSync(repoPath(LOCK), backupPath);
  const backupBody = fs.readFileSync(backupPath);
  if (!backupBody.equals(lockBytes)) throw new Error("backup_readback_mismatch");
  const prechangeBody = prettyJson({ schema: "donggrol.p1_step02_toolchain_source_refreeze_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: LOCK, backup: backupPath, bytes: backupBody.length, sha256: sha256(backupBody) }] });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechangeBody);
  if (!fs.readFileSync(prechangePath).equals(prechangeBody)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(repoPath(LOCK)).equals(lockBytes)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${repoPath(LOCK)}.toolchain-${attemptId}.tmp`;
  fs.writeFileSync(temporary, nextBytes);
  if (!fs.readFileSync(temporary).equals(nextBytes)) throw new Error("temporary_readback_mismatch");
  fs.renameSync(temporary, repoPath(LOCK));
  if (!fs.readFileSync(repoPath(LOCK)).equals(nextBytes)) throw new Error(`target_readback_mismatch:recover_from=${backupDir}`);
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
