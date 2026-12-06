#!/usr/bin/env node
// WI-122 re-freeze (APR-DGB-REM-007): docs/ops/PART1_9500_QUALITY_CONTRACT.json declares the exact composition of
// `qa:part1:content-guard`. A guard script gained a self-test after the contract was frozen, so the audit stops at
// content_guard_full_composition_drift. This helper re-derives ONLY
// `content_guard_output_closure.full_guard_composition` from package.json and re-seals the payload hash.
//
//   node scripts/refresh-part1-9500-quality-contract-guard-composition.mjs --plan
//   node scripts/refresh-part1-9500-quality-contract-guard-composition.mjs --apply \
//        --confirm-part1-9500-quality-contract-guard-composition --plan-digest=<sha256> --attempt-id=<id>
//
// Nothing else in the contract may move: the plan fails closed if any other key changes, if package.json is not
// byte-identical to what the plan read, or if the audit's own source hash drifts from the declared one.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-REM-007";
const CONFIRM = "--confirm-part1-9500-quality-contract-guard-composition";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-06\p1-9500-quality-contract-refreeze`;
const CONTRACT = "docs/ops/PART1_9500_QUALITY_CONTRACT.json";
const AUDITOR = "scripts/audit-part1-9500-quality-contract.mjs";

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

// canonicalisation copied from the auditor: recursive key-sorted compact JSON
function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === "object") {
    const out = {};
    for (const key of Object.keys(value).sort((a, b) => a.localeCompare(b))) out[key] = stableValue(value[key]);
    return out;
  }
  return value;
}
const stableStringify = (value) => JSON.stringify(stableValue(value));
const shaStable = (value) => sha256(stableStringify(value));
const npmRunReferences = (command) => [...String(command).matchAll(/npm run ([A-Za-z0-9:_-]+)/gu)].map((m) => m[1]);

function fullContentGuardComposition(packageJson) {
  const scripts = packageJson.scripts;
  const guard = scripts["qa:part1:content-guard"];
  const orderedTokens = guard.split(" && ");
  if (orderedTokens.some((token) => !/^npm run [A-Za-z0-9:_-]+$/u.test(token))) throw new Error("content_guard_composition_token_invalid");
  const directNames = orderedTokens.map((token) => token.slice("npm run ".length));
  if (new Set(directNames).size !== directNames.length) throw new Error("content_guard_composition_duplicate_direct_script");
  const directCommandRows = directNames.map((name) => {
    const command = scripts[name];
    if (typeof command !== "string" || command.length === 0) throw new Error(`content_guard_direct_script_missing:${name}`);
    return { package_script: name, command };
  });
  const visited = new Set();
  const queue = ["qa:part1:content-guard"];
  while (queue.length) {
    const name = queue.shift();
    if (visited.has(name)) continue;
    const command = scripts[name];
    if (typeof command !== "string" || command.length === 0) throw new Error(`content_guard_transitive_script_missing:${name}`);
    visited.add(name);
    for (const referenced of npmRunReferences(command)) if (!visited.has(referenced)) queue.push(referenced);
  }
  const transitiveCommandRows = [...visited].sort((a, b) => a.localeCompare(b)).map((name) => ({ package_script: name, command: scripts[name], npm_run_references: npmRunReferences(scripts[name]) }));
  const projection = { guard_command: guard, ordered_tokens: orderedTokens, direct_command_rows: directCommandRows, transitive_command_rows: transitiveCommandRows };
  return { ...projection, projection_sha256: shaStable(projection) };
}

const failures = [];
const contractBytes = fs.readFileSync(repoPath(CONTRACT));
const contract = JSON.parse(contractBytes.toString("utf8"));
const packageJson = JSON.parse(fs.readFileSync(repoPath("package.json"), "utf8"));
const auditorSha = sha256(fs.readFileSync(repoPath(AUDITOR)));
if (auditorSha !== contract.integrity.auditor_source_sha256) failures.push(`auditor_source_drift:${auditorSha}`);
{
  const payload = structuredClone(contract);
  payload.integrity.contract_payload_sha256 = null;
  if (shaStable(payload) !== contract.integrity.contract_payload_sha256) failures.push("contract_payload_hash_mismatch_before");
}
const current = fullContentGuardComposition(packageJson);
const declared = contract.content_guard_output_closure.full_guard_composition;
if (stableStringify(current) === stableStringify(declared)) failures.push("no_drift_to_refreeze");

const next = structuredClone(contract);
next.content_guard_output_closure.full_guard_composition = current;
{
  const payload = structuredClone(next);
  payload.integrity.contract_payload_sha256 = null;
  next.integrity.contract_payload_sha256 = shaStable(payload);
}
const nextBytes = prettyJson(next);

// only the composition block and the payload hash may differ
const diffs = [];
const walk = (a, b, p) => {
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) { diffs.push(p); return; }
  if (Array.isArray(a)) { if (a.length !== b.length) { diffs.push(`${p}#len`); return; } a.forEach((v, i) => walk(v, b[i], `${p}/${i}`)); return; }
  if (a && typeof a === "object") { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], `${p}/${k}`); return; }
  if (a !== b) diffs.push(p);
};
walk(contract, next, "");
const allowedPrefix = "/content_guard_output_closure/full_guard_composition";
const unexpected = diffs.filter((d) => !d.startsWith(allowedPrefix) && d !== "/integrity/contract_payload_sha256");
if (unexpected.length) failures.push(`unexpected_diff:${unexpected.slice(0, 4).join(",")}`);
const changedScripts = (declared.transitive_command_rows ?? []).filter((row) => {
  const now = (current.transitive_command_rows ?? []).find((r) => r.package_script === row.package_script);
  return !now || now.command !== row.command;
}).map((row) => row.package_script);

const planContract = {
  approval: APPROVAL, work_item: "WI-122", contract: CONTRACT,
  before_sha256: sha256(contractBytes), after_sha256: sha256(nextBytes),
  before_projection: declared.projection_sha256, after_projection: current.projection_sha256,
  before_payload_sha256: contract.integrity.contract_payload_sha256, after_payload_sha256: next.integrity.contract_payload_sha256,
  changed_scripts: changedScripts, tokens: current.ordered_tokens.length, transitive_scripts: current.transitive_command_rows.length,
};
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_9500_quality_contract_guard_refreeze.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.length}:${failures.slice(0, 3).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files", path.dirname(CONTRACT)), { recursive: true });
  const backupPath = path.join(backupDir, "files", CONTRACT);
  fs.copyFileSync(repoPath(CONTRACT), backupPath);
  const backupBody = fs.readFileSync(backupPath);
  if (!backupBody.equals(contractBytes)) throw new Error("backup_readback_mismatch");
  const prechangeBody = prettyJson({ schema: "donggrol.p1_9500_quality_contract_refreeze_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: CONTRACT, backup: backupPath, bytes: backupBody.length, sha256: sha256(backupBody) }] });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechangeBody);
  if (!fs.readFileSync(prechangePath).equals(prechangeBody)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(repoPath(CONTRACT)).equals(contractBytes)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${repoPath(CONTRACT)}.refreeze-${attemptId}.tmp`;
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
