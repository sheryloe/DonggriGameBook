#!/usr/bin/env node
// P1 immutable 미디어 폐쇄 v3 재동결 (APR-DGB-QUEST-013, 승인 음성 cue 69-B 추가 후 폐쇄 재도출). v2의 후계이며 산식은 동일하다.
//
// 2026-08-22 업로드 매니페스트(195개, p1/7ec930d2119b3268)는 아트 재바인딩 이전의 폐쇄다. 현재 1부가 실제로 참조하는 폐쇄는
// scripts/ops-part1-cloudflare-handoff.mjs 가 describeP1RuntimeAssetClosure 로 다시 도출해 새 보고서 폴더에 쓴
// storage/codex-control/reports/DonggrolGameBook/2026-09-08/p1-cloudflare-staging-handoff/upload-manifest.json 이다.
// 이 헬퍼는 그 매니페스트에서 세 파일을 같은 attempt 로 재도출한다:
//   packages/app-runtime/src/assets/part1ImmutableMediaIndex.json  (rows·metadata, 산식은 기존 index 와 동일)
//   public/media-rights.json                                       (closure_sha256·files·counts 만; 선언문 불변)
//   apps/part1/src/content/runtimeClosure.json                     (media 블록 + content_version 접미사; content 지문은 불변)
// 업로드는 하지 않는다. status 는 그대로 "provisional-local-not-uploaded".
//
//   node scripts/refresh-part1-media-closure-v3.mjs --plan
//   node scripts/refresh-part1-media-closure-v3.mjs --apply --confirm-part1-media-closure-v3 --plan-digest=<sha256> --attempt-id=<id>

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-QUEST-013";
const CONFIRM = "--confirm-part1-media-closure-v3";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-11\p1-media-closure-v3`;
const MANIFEST_ABS = path.resolve(ROOT, "..", "..", "storage", "codex-control", "reports", "DonggrolGameBook", "2026-09-11", "p1-cloudflare-staging-handoff", "upload-manifest.json");
const MANIFEST_REL = "../../storage/codex-control/reports/DonggrolGameBook/2026-09-11/p1-cloudflare-staging-handoff/upload-manifest.json";
const TARGETS = {
  index: "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json",
  rights: "public/media-rights.json",
  closure: "apps/part1/src/content/runtimeClosure.json",
};

const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan");
const applyMode = args.has("--apply");
const valueArg = (p) => argv.find((a) => a.startsWith(p))?.slice(p.length) ?? null;
const suppliedDigest = valueArg("--plan-digest=");
const suppliedAttempt = valueArg("--attempt-id=");
for (const a of argv) if (!["--plan", "--apply", CONFIRM].includes(a) && !["--plan-digest=", "--attempt-id="].some((p) => a.startsWith(p))) throw new Error(`unknown_argument:${a}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required");
if (applyMode && (!args.has(CONFIRM) || !suppliedDigest || !suppliedAttempt)) throw new Error(`apply_requires:${CONFIRM},--plan-digest,--attempt-id`);
const attemptId = suppliedAttempt ?? "00000000T000000000Z-00000000";
if (applyMode && !/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);

const sha256 = (v) => createHash("sha256").update(v).digest("hex");
const prettyJson = (v) => Buffer.from(`${JSON.stringify(v, null, 2)}\n`);
const mimeFor = (file) => ({ ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".webp": "image/webp", ".mp3": "audio/mpeg" })[path.extname(file).toLowerCase()] ?? null;
const failures = [];

const manifestBytes = fs.readFileSync(MANIFEST_ABS);
const manifest = JSON.parse(manifestBytes.toString("utf8"));
if (manifest.schema !== "donggrol.p1_cloudflare_upload_manifest.v1") failures.push("manifest_schema");
if (manifest.deploy_status !== "not_uploaded") failures.push("manifest_deploy_status");
if (manifest.object_prefix !== `p1/${manifest.closure_sha256.slice(0, 16)}`) failures.push("manifest_prefix_formula");
if (manifest.files !== manifest.rows.length) failures.push("manifest_files_count");

const before = Object.fromEntries(Object.entries(TARGETS).map(([k, rel]) => [k, fs.readFileSync(path.join(ROOT, rel))]));
const index = JSON.parse(before.index.toString("utf8"));
const rights = JSON.parse(before.rights.toString("utf8"));
const closure = JSON.parse(before.closure.toString("utf8"));

// index rows — 기존 index 와 같은 형태. 파일은 public 아래 실재하고 bytes/sha 가 매니페스트와 같아야 한다.
const rows = [];
let bytesTotal = 0;
for (const row of manifest.rows) {
  if (!String(row.source_path).startsWith("public/")) { failures.push(`source_path:${row.source_path}`); continue; }
  const runtimePath = String(row.source_path).slice("public".length);
  const abs = path.join(ROOT, row.source_path);
  if (!fs.existsSync(abs)) { failures.push(`missing:${row.source_path}`); continue; }
  const body = fs.readFileSync(abs);
  if (body.length !== row.bytes || sha256(body) !== row.sha256) failures.push(`drift:${row.source_path}`);
  if (row.object_key !== `${manifest.object_prefix}${runtimePath}`) failures.push(`object_key:${row.object_key}`);
  const mime = mimeFor(runtimePath);
  if (!mime) failures.push(`mime:${runtimePath}`);
  rows.push({ runtime_path: runtimePath, object_key: row.object_key, bytes: row.bytes, sha256: row.sha256, mime });
  bytesTotal += row.bytes;
}
if (bytesTotal !== manifest.bytes) failures.push(`bytes_total:${bytesTotal}!=${manifest.bytes}`);
if (new Set(rows.map((r) => r.runtime_path)).size !== rows.length) failures.push("duplicate_runtime_path");

// 모든 P1 아트 오버라이드와 alias 매니페스트 대상이 폐쇄 안에 있어야 한다 (test-part1-immutable-media-index 계약)
const overrides = JSON.parse(fs.readFileSync(path.join(ROOT, "packages/app-runtime/src/assets/runtimeArtOverrides.json"), "utf8"));
const p1Overrides = Object.values(overrides.mappings).filter((m) => /^CH0[1-5]$/u.test(m.chapter_id ?? ""));
const paths = new Set(rows.map((r) => r.runtime_path));
for (const m of p1Overrides) if (!paths.has(m.src)) failures.push(`override_not_in_closure:${m.src}`);
const alias = JSON.parse(fs.readFileSync(path.join(ROOT, "public/runtime-content/runtime-asset-manifest.json"), "utf8"));
const p1Alias = alias.mappings.filter((m) => /^CH0[1-5]$/u.test(m.chapter_id ?? ""));
for (const m of p1Alias) if (!paths.has(`/generated/images/${m.filename_target}`)) failures.push(`alias_not_in_closure:${m.filename_target}`);

const afterIndex = { ...index, generated_from: MANIFEST_REL, source_manifest_sha256: sha256(manifestBytes), source_deploy_status: manifest.deploy_status, object_prefix: manifest.object_prefix, closure_sha256: manifest.closure_sha256, files: rows.length, bytes: bytesTotal, rows };
for (const k of ["schema", "status", "source_manifest_schema"]) if (afterIndex[k] !== index[k]) failures.push(`index_kept_key:${k}`);

const counts = {
  video: rows.filter((r) => /\.(?:mp4|webm|mov|mkv|gif)$/iu.test(r.runtime_path)).length,
  approved_tts: rows.filter((r) => r.runtime_path.includes("/audio/tts/")).length,
  bgm: rows.filter((r) => r.runtime_path.includes("/audio/bgm/")).length,
  sfx: rows.filter((r) => r.runtime_path.includes("/audio/sfx/")).length,
  other_audio: rows.filter((r) => r.mime.startsWith("audio/") && !/\/audio\/(?:tts|bgm|sfx)\//u.test(r.runtime_path)).length,
  images: rows.filter((r) => r.mime.startsWith("image/")).length,
};
if (Object.values(counts).reduce((a, b) => a + b, 0) !== rows.length) failures.push("counts_do_not_partition");
if (counts.video !== 0 || counts.approved_tts !== 2 || counts.bgm !== 8 || counts.sfx !== 6 || counts.other_audio !== 1) failures.push(`audio_category_drift:${JSON.stringify(counts)}`);
const afterRights = { ...rights, closure_sha256: manifest.closure_sha256, files: rows.length, counts };
for (const k of ["schema", "scope", "declarations", "release_boundary"]) if (JSON.stringify(afterRights[k]) !== JSON.stringify(rights[k])) failures.push(`rights_kept_key:${k}`);

const afterClosure = structuredClone(closure);
afterClosure.media = { ...closure.media, source_manifest_sha256: afterIndex.source_manifest_sha256, object_prefix: manifest.object_prefix, closure_sha256: manifest.closure_sha256, files: rows.length, bytes: bytesTotal };
afterClosure.content_version = `p1-${closure.source_full_pack_sha256.slice(0, 16)}-${manifest.closure_sha256.slice(0, 16)}`;
if (closure.content_version !== `p1-${closure.source_full_pack_sha256.slice(0, 16)}-${closure.media.closure_sha256.slice(0, 16)}`) failures.push("closure_version_formula_precondition");
for (const k of Object.keys(closure)) if (!["media", "content_version"].includes(k) && JSON.stringify(afterClosure[k]) !== JSON.stringify(closure[k])) failures.push(`closure_kept_key:${k}`);
if (closure.media.schema !== afterClosure.media.schema) failures.push("media_schema_changed");

const afterBytes = { index: prettyJson(afterIndex), rights: prettyJson(afterRights), closure: prettyJson(afterClosure) };
const planContract = { approval: APPROVAL, manifest: { path: MANIFEST_REL, sha256: sha256(manifestBytes), files: manifest.files, bytes: manifest.bytes, object_prefix: manifest.object_prefix, closure_sha256: manifest.closure_sha256 }, before: Object.fromEntries(Object.entries(before).map(([k, b]) => [k, sha256(b)])), after: Object.fromEntries(Object.entries(afterBytes).map(([k, b]) => [k, sha256(b)])), counts, content_version: afterClosure.content_version, previous: { files: index.files, closure_sha256: index.closure_sha256, object_prefix: index.object_prefix } };
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_media_closure_v3_refresh.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.slice(0, 6).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  const files = [];
  for (const [k, rel] of Object.entries(TARGETS)) {
    const backupPath = path.join(backupDir, "files", rel);
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.copyFileSync(path.join(ROOT, rel), backupPath);
    if (!fs.readFileSync(backupPath).equals(before[k])) throw new Error(`backup_readback_mismatch:${rel}`);
    files.push({ relative: rel, backup: backupPath, bytes: before[k].length, sha256: sha256(before[k]) });
  }
  const prechange = prettyJson({ schema: "donggrol.p1_media_closure_v3_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechange);
  if (!fs.readFileSync(prechangePath).equals(prechange)) throw new Error("manifest_readback_mismatch");
  for (const [k, rel] of Object.entries(TARGETS)) if (!fs.readFileSync(path.join(ROOT, rel)).equals(before[k])) throw new Error(`target_cas_drift_after_backup:${rel}`);
  for (const [k, rel] of Object.entries(TARGETS)) {
    const target = path.join(ROOT, rel);
    const temporary = `${target}.media-v3-${attemptId}.tmp`;
    fs.writeFileSync(temporary, afterBytes[k]);
    if (!fs.readFileSync(temporary).equals(afterBytes[k])) throw new Error(`temporary_readback_mismatch:${rel}`);
    fs.renameSync(temporary, target);
    if (!fs.readFileSync(target).equals(afterBytes[k])) throw new Error(`target_readback_mismatch:${rel}:recover_from=${backupDir}`);
  }
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, prechange_manifest: prechangePath };
  const receipt = prettyJson(report);
  const receiptPath = path.join(backupDir, "apply-result.json");
  fs.writeFileSync(receiptPath, receipt);
  if (!fs.readFileSync(receiptPath).equals(receipt)) throw new Error("apply_receipt_readback_mismatch");
}
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
