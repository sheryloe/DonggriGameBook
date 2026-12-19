#!/usr/bin/env node
// P1 Cloudflare R2 plan refresh (APR-DGB-CF-001). docs/ops/PART1_CLOUDFLARE_R2_PLAN.json still points at the
// 2026-08-13 handoff manifest (125 objects, closure d7beea9f…). The media closure has since moved to 195
// objects under p1/7ec930d2119b3268, so this helper repoints `manifest` at the freshly written 2026-09-06
// manifest and adds the compression check WI-129 showed the audit stages were missing.
//
//   node scripts/refresh-part1-cloudflare-r2-plan.mjs --plan
//   node scripts/refresh-part1-cloudflare-r2-plan.mjs --apply --confirm-part1-cloudflare-r2-plan \
//        --plan-digest=<sha256> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>
//
// `state` stays local-tooling-only and every safety flag stays as it is: this changes what a future staging
// run would read, never whether one may run.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-CF-001";
const CONFIRM = "--confirm-part1-cloudflare-r2-plan";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-08\p1-cloudflare-r2-plan-refresh`;
const PLAN = "docs/ops/PART1_CLOUDFLARE_R2_PLAN.json";
const MANIFEST = String.raw`G:\Donggri_DevDrive\storage\codex-control\reports\DonggrolGameBook\2026-09-08\p1-cloudflare-staging-manifest-v3\upload-manifest.json`; // v3 (157개, WI-131·132 뒤); 09-06 v2(195개)는 superseded 로
const INDEX = "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json";
const COMPRESSION_CHECK = "text asset compression (br/gzip) audit";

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

const failures = [];
const planBytes = fs.readFileSync(repoPath(PLAN));
const current = JSON.parse(planBytes.toString("utf8"));
if (current.state !== "local-tooling-only") failures.push(`state:${current.state}`);
if (!fs.existsSync(MANIFEST)) failures.push("new_manifest_missing");
const manifest = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, "utf8")) : null;
const index = JSON.parse(fs.readFileSync(repoPath(INDEX), "utf8"));
if (manifest) {
  if (manifest.schema !== "donggrol.part1.cloudflare_upload_manifest.v2") failures.push(`manifest_schema:${manifest.schema}`);
  if (manifest.deploy_status !== "not-uploaded") failures.push(`manifest_deploy_status:${manifest.deploy_status}`);
  if (manifest.object_prefix !== index.object_prefix) failures.push("manifest_prefix_vs_index");
  if (manifest.closure_sha256 !== index.closure_sha256) failures.push("manifest_closure_vs_index");
  if (manifest.files !== index.files || manifest.bytes !== index.bytes) failures.push("manifest_counts_vs_index");
}
if (current.manifest?.closure_sha256 === index.closure_sha256) failures.push("no_drift_to_refresh");

const next = structuredClone(current);
next.approval = APPROVAL;
next.manifest = { path: MANIFEST, prefix: index.object_prefix, files: index.files, bytes: index.bytes, closure_sha256: index.closure_sha256 };
next.superseded_manifests = [...(current.superseded_manifests ?? []), { path: current.manifest.path, prefix: current.manifest.prefix, files: current.manifest.files, bytes: current.manifest.bytes, closure_sha256: current.manifest.closure_sha256, retired_at_utc: new Date().toISOString().slice(0, 10) }];
for (const stage of ["staging", "production"]) {
  const steps = next.stages?.[stage];
  if (!Array.isArray(steps)) { failures.push(`stage_missing:${stage}`); continue; }
  if (!steps.includes(COMPRESSION_CHECK)) steps.push(COMPRESSION_CHECK);
}
const nextBytes = prettyJson(next);

const diffs = [];
const walk = (a, b, p) => {
  if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) { diffs.push(p); return; }
  if (Array.isArray(a)) { if (a.length !== b.length) { diffs.push(`${p}#len`); return; } a.forEach((v, i) => walk(v, b[i], `${p}/${i}`)); return; }
  if (a && typeof a === "object") { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], `${p}/${k}`); return; }
  if (a !== b) diffs.push(p);
};
walk(current, next, "");
const allowed = (d) => d === "/approval" || d.startsWith("/manifest/") || d.startsWith("/superseded_manifests") || /^\/stages\/(staging|production)(#len|\/\d+)$/u.test(d);
const unexpected = diffs.filter((d) => !allowed(d));
if (unexpected.length) failures.push(`unexpected_diff:${unexpected.slice(0, 6).join(",")}`);
if (next.state !== "local-tooling-only") failures.push("state_must_not_change");
if (JSON.stringify(next.safety) !== JSON.stringify(current.safety)) failures.push("safety_must_not_change");

const planContract = { approval: APPROVAL, target: PLAN, before_sha256: sha256(planBytes), after_sha256: sha256(nextBytes), manifest: next.manifest, added_stage_check: COMPRESSION_CHECK, changed_paths: diffs.slice(0, 12) };
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_cloudflare_r2_plan_refresh.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, uploads_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.length}:${failures.slice(0, 3).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files", path.dirname(PLAN)), { recursive: true });
  const backupPath = path.join(backupDir, "files", PLAN);
  fs.copyFileSync(repoPath(PLAN), backupPath);
  if (!fs.readFileSync(backupPath).equals(planBytes)) throw new Error("backup_readback_mismatch");
  const prechangeBody = prettyJson({ schema: "donggrol.p1_cloudflare_r2_plan_refresh_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: PLAN, backup: backupPath, bytes: planBytes.length, sha256: sha256(planBytes) }] });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechangeBody);
  if (!fs.readFileSync(prechangePath).equals(prechangeBody)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(repoPath(PLAN)).equals(planBytes)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${repoPath(PLAN)}.cfplan-${attemptId}.tmp`;
  fs.writeFileSync(temporary, nextBytes);
  if (!fs.readFileSync(temporary).equals(nextBytes)) throw new Error("temporary_readback_mismatch");
  fs.renameSync(temporary, repoPath(PLAN));
  if (!fs.readFileSync(repoPath(PLAN)).equals(nextBytes)) throw new Error(`target_readback_mismatch:recover_from=${backupDir}`);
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
