#!/usr/bin/env node
// P1 Cloudflare R2 staging manifest (APR-DGB-CF-001). The 2026-08-13 handoff manifest names 125 objects
// under a closure that has since moved (195 objects, prefix p1/7ec930d2119b3268), so a staging upload
// driven by it would push a stale set. This helper re-derives the manifest from the current immutable
// media index, verifies every object on disk, and writes it as a NEW report folder — it never rewrites
// the historical August artifact, and it uploads nothing.
//
//   node scripts/write-part1-cloudflare-staging-manifest.mjs --plan
//   node scripts/write-part1-cloudflare-staging-manifest.mjs --apply --confirm-part1-cloudflare-staging-manifest \
//        --plan-digest=<sha256> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>
//
// The plan fails closed if any object is missing, if bytes/sha256 drift from the index, if the media
// rights closure disagrees, or if the destination report folder already exists.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-CF-001";
const CONFIRM = "--confirm-part1-cloudflare-staging-manifest";
const REPORT_ROOT = String.raw`G:\Donggri_DevDrive\storage\codex-control\reports\DonggrolGameBook\2026-09-08\p1-cloudflare-staging-manifest-v3`; // v3: 157개 폐쇄(WI-131·132 뒤), 09-06 v2(195개)를 대체
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-08\p1-cloudflare-staging-manifest`;
const INDEX = "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json";
const RIGHTS = "public/media-rights.json";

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
const index = JSON.parse(fs.readFileSync(repoPath(INDEX), "utf8"));
const rights = JSON.parse(fs.readFileSync(repoPath(RIGHTS), "utf8"));
if (index.schema !== "donggrol.part1.immutable_media_index.v1" && !String(index.schema).includes("immutable_media")) failures.push(`index_schema:${index.schema}`);
if (rights.closure_sha256 !== index.closure_sha256) failures.push("media_rights_closure_mismatch");
if (rights.files !== index.files) failures.push(`media_rights_file_count:${rights.files}:${index.files}`);
if (!Array.isArray(index.rows) || index.rows.length !== index.files) failures.push("index_row_count");

const rows = [];
let bytes = 0;
for (const row of index.rows ?? []) {
  const relative = `public${row.runtime_path}`;
  const absolute = repoPath(relative);
  if (!fs.existsSync(absolute)) { failures.push(`object_missing:${relative}`); continue; }
  const body = fs.readFileSync(absolute);
  if (body.length !== row.bytes) failures.push(`object_bytes:${relative}:${body.length}:${row.bytes}`);
  const digest = sha256(body);
  if (digest !== row.sha256) failures.push(`object_sha256:${relative}`);
  if (!String(row.object_key).startsWith(`${index.object_prefix}/`)) failures.push(`object_key_prefix:${row.object_key}`);
  bytes += body.length;
  rows.push({ source_path: relative, object_key: row.object_key, bytes: body.length, sha256: digest, mime: row.mime });
}
if (bytes !== index.bytes) failures.push(`total_bytes:${bytes}:${index.bytes}`);
const duplicateKeys = rows.length - new Set(rows.map((r) => r.object_key)).size;
if (duplicateKeys) failures.push(`duplicate_object_keys:${duplicateKeys}`);

const byType = {};
for (const row of rows) { const ext = path.extname(row.source_path).toLowerCase(); byType[ext] = byType[ext] || { files: 0, bytes: 0 }; byType[ext].files += 1; byType[ext].bytes += row.bytes; }
const manifest = {
  schema: "donggrol.part1.cloudflare_upload_manifest.v2",
  approval: APPROVAL,
  generated_at_utc: new Date().toISOString(),
  supersedes: { path: String.raw`G:\Donggri_DevDrive\storage\codex-control\reports\DonggrolGameBook\2026-09-06\p1-cloudflare-staging-handoff\upload-manifest.json`, files: 195, closure_sha256: "7ec930d2119b3268ea2002a28cc91f9a1ed648cb08db5cf8f77485288cf6e98a" },
  deploy_status: "not-uploaded",
  bucket_default: "donggrolgamebook-p1-media",
  object_prefix: index.object_prefix,
  closure_sha256: index.closure_sha256,
  files: rows.length,
  bytes,
  by_type: byType,
  upload_rules: [
    "기존 object 덮어쓰기 금지: 접두사가 폐쇄 해시라 같은 키는 같은 바이트여야 한다",
    "manifest 밖 업로드 금지, 삭제·purge 금지",
    "업로드 후 원격 bytes/SHA-256을 이 표와 대조한다",
    "텍스트 자산(html/js/css/json/svg)은 압축 전송이 켜져 있는지 확인한다 — 무압축이면 저속망 첫 화면 예산을 넘긴다(WI-129)",
  ],
  rows,
};
const manifestBytes = prettyJson(manifest);
const manifestPath = path.join(REPORT_ROOT, "upload-manifest.json");
if (fs.existsSync(manifestPath)) failures.push(`report_already_exists:${manifestPath}`);

// The digest covers the content, never the timestamp: generated_at_utc changes on every run and would
// make a plan digest impossible to carry into apply.
const planContract = { approval: APPROVAL, report: manifestPath, object_prefix: manifest.object_prefix, closure_sha256: manifest.closure_sha256, files: manifest.files, bytes: manifest.bytes, by_type: byType, rows_sha256: sha256(Buffer.from(JSON.stringify(rows))) };
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_cloudflare_staging_manifest_write.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, uploads_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.length}:${failures.slice(0, 3).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(backupDir, { recursive: true });
  fs.mkdirSync(REPORT_ROOT, { recursive: true });
  if (fs.existsSync(manifestPath)) throw new Error("report_appeared_after_plan");
  const temporary = `${manifestPath}.tmp-${attemptId}`;
  fs.writeFileSync(temporary, manifestBytes);
  if (!fs.readFileSync(temporary).equals(manifestBytes)) throw new Error("temporary_readback_mismatch");
  fs.renameSync(temporary, manifestPath);
  if (!fs.readFileSync(manifestPath).equals(manifestBytes)) throw new Error("target_readback_mismatch");
  const copyPath = path.join(backupDir, "upload-manifest.json");
  fs.copyFileSync(manifestPath, copyPath);
  if (!fs.readFileSync(copyPath).equals(manifestBytes)) throw new Error("backup_readback_mismatch");
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, manifest_copy: copyPath, manifest_sha256: sha256(manifestBytes) };
  const receiptBody = prettyJson(report);
  const receiptPath = path.join(backupDir, "apply-result.json");
  fs.writeFileSync(receiptPath, receiptBody);
  if (!fs.readFileSync(receiptPath).equals(receiptBody)) throw new Error("apply_receipt_readback_mismatch");
}
console.log(JSON.stringify({ ...report, rows: undefined }, null, 2));
if (failures.length) process.exitCode = 1;
