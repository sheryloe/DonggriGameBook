#!/usr/bin/env node
// P1 immutable 미디어 폐쇄 v6 재동결 (USER-20261003-APPLY-ALL-NON-TTS lane 11: 줄 단위 승인 음성 cue 일괄 승격). v5의 후계이며 산식은 동일하다.
// 2026-10-03 (USER-20261003-APPLY-ALL-NON-TTS): v10 successor for the art batch2 lane (45 repainted/new images + 5 route maps); same formula, new handoff manifest.
//
//   node scripts/refresh-part1-media-closure-v12.mjs --plan
//   node scripts/refresh-part1-media-closure-v12.mjs --apply --confirm-part1-media-closure-v12 --plan-digest=<sha256> --attempt-id=<id>
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "USER-20261003-APPLY-ALL-NON-TTS";
const CONFIRM = "--confirm-part1-media-closure-v12";
// 2026-10-03 voice v2: approved_tts defaults to the number of distinct cue files in the approved voice manifest (env overrides).
const VOICE_MANIFEST_FILES = new Set(JSON.parse(fs.readFileSync(path.join(path.resolve(import.meta.dirname, ".."), "apps/part1/src/content/approvedVoiceManifest.json"), "utf8")).cues.map((cue) => cue.runtimePath)).size;
const EXPECTED_TTS = Number(process.env.P1_EXPECTED_TTS ?? VOICE_MANIFEST_FILES);
if (!(EXPECTED_TTS > 2)) throw new Error("P1_EXPECTED_TTS_unresolved");
// Handoff report day (KST) the closure is built from; defaults to today.
const HANDOFF_DAY = process.env.P1_HANDOFF_DAY ?? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const BACKUP_ROOT = `E:/DonggriPlatform_Asset/backups/DonggrolGameBook/${HANDOFF_DAY}/p1-media-closure-v12`;
const MANIFEST_ABS = path.resolve(ROOT, "..", "..", "storage", "codex-control", "reports", "DonggrolGameBook", HANDOFF_DAY, "p1-cloudflare-staging-handoff", "upload-manifest.json");
const MANIFEST_REL = `../../storage/codex-control/reports/DonggrolGameBook/${HANDOFF_DAY}/p1-cloudflare-staging-handoff/upload-manifest.json`;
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
if (counts.video !== 0 || counts.approved_tts !== EXPECTED_TTS || counts.bgm !== 13 || counts.sfx !== 6 || counts.other_audio !== 1) failures.push(`audio_category_drift:${JSON.stringify(counts)}`);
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
const report = { schema: "donggrol.p1_media_closure_v12_refresh.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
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
  const prechange = prettyJson({ schema: "donggrol.p1_media_closure_v12_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechange);
  if (!fs.readFileSync(prechangePath).equals(prechange)) throw new Error("manifest_readback_mismatch");
  for (const [k, rel] of Object.entries(TARGETS)) if (!fs.readFileSync(path.join(ROOT, rel)).equals(before[k])) throw new Error(`target_cas_drift_after_backup:${rel}`);
  for (const [k, rel] of Object.entries(TARGETS)) {
    const target = path.join(ROOT, rel);
    const temporary = `${target}.media-v12-${attemptId}.tmp`;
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
