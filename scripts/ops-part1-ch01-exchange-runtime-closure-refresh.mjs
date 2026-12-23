#!/usr/bin/env node
// Refresh apps/part1/src/content/runtimeClosure.json after the CH01 exchange-wiring export
// (APR-DGB-QUEST-003, 4단계 재봉인 체인). Formula and write contract are the preview-slice helper's, unchanged.
//
//   node scripts/ops-part1-ch01-exchange-runtime-closure-refresh.mjs --plan
//   node scripts/ops-part1-ch01-exchange-runtime-closure-refresh.mjs --apply --confirm-part1-ch01-exchange-runtime-closure \
//        --plan-digest=<sha256 from --plan> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>
//
// Formula is the one scripts/ops-part1-runtime-closure-content-refresh-002.mjs applied on 2026-08-19 and
// apps/part1/src/loaders/runtimeClosure.ts enforces at runtime:
//   source_full_pack_sha256 = sha256(public/runtime-content/game-content-pack.json)
//   content_index.{bytes,sha256} = the live public/runtime-content/part1/content-index.json
//   content_version = `p1-${pack_sha.slice(0,16)}-${media.closure_sha256.slice(0,16)}`
//   media block byte-identical (media authority is not this lane's to move)
// Preconditions (fail-closed): the content index already points at the live pack (private:export wrote both),
// the closure schema/url are the known ones, and the refresh actually changes the file.
// Write contract: plan digest, fresh E backup dir, prechange-manifest readback, CAS re-check, temp+rename,
// apply-result. Focused gates are NOT run from inside this helper; the lane runs them serially afterwards so
// each exit code is recorded on its own.

import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-QUEST-003";
const CONFIRM = "--confirm-part1-ch01-exchange-runtime-closure";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-08\p1-ch01-exchange-runtime-closure-refresh`;
const TARGET = "apps/part1/src/content/runtimeClosure.json";
const FULL_PACK = "public/runtime-content/game-content-pack.json";
const INDEX = "public/runtime-content/part1/content-index.json";

const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan");
const applyMode = args.has("--apply");
const confirmed = args.has(CONFIRM);
const valueArg = (prefix) => argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? null;
const suppliedDigest = valueArg("--plan-digest=");
const suppliedAttempt = valueArg("--attempt-id=");
const allowedArg = (arg) => ["--plan", "--apply", CONFIRM].includes(arg) || ["--plan-digest=", "--attempt-id="].some((prefix) => arg.startsWith(prefix));
for (const arg of argv) if (!allowedArg(arg)) throw new Error(`unknown_argument:${arg}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required:--plan_or_--apply");
if (confirmed && !applyMode) throw new Error("confirmation_without_apply");
if (applyMode && (!confirmed || !suppliedDigest || !suppliedAttempt)) throw new Error(`apply_requires:${CONFIRM},--plan-digest,--attempt-id`);

const sha = (value) => createHash("sha256").update(value).digest("hex");
const prettyJson = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const repoPath = (relative) => path.join(ROOT, relative);
const read = (relative) => fs.readFileSync(repoPath(relative));
const attemptId = suppliedAttempt ?? `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
if (!/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);

const fullPack = read(FULL_PACK);
const index = read(INDEX);
const parsedIndex = JSON.parse(index.toString("utf8"));
if (parsedIndex.source_full_pack?.bytes !== fullPack.length || parsedIndex.source_full_pack?.sha256 !== sha(fullPack)) throw new Error("content_index_full_pack_drift:run_private_export_first");
const before = read(TARGET);
const closure = JSON.parse(before.toString("utf8"));
if (closure.schema !== "donggrol.p1_runtime_closure.v1" || closure.content_index?.url !== "/runtime-content/part1/content-index.json") throw new Error("closure_identity_drift");
if (!/^[0-9a-f]{64}$/u.test(String(closure.media?.closure_sha256 ?? ""))) throw new Error("media_closure_sha_missing");
const mediaBefore = JSON.stringify(closure.media);
const previous = { content_version: closure.content_version, source_full_pack_sha256: closure.source_full_pack_sha256, content_index: { ...closure.content_index } };
closure.source_full_pack_sha256 = sha(fullPack);
closure.content_index.bytes = index.length;
closure.content_index.sha256 = sha(index);
closure.content_version = `p1-${sha(fullPack).slice(0, 16)}-${closure.media.closure_sha256.slice(0, 16)}`;
if (JSON.stringify(closure.media) !== mediaBefore) throw new Error("media_authority_changed");
const after = prettyJson(closure);
if (before.equals(after)) throw new Error("already_current:no_write_needed");
const beforeKeys = JSON.stringify(Object.keys(JSON.parse(before.toString("utf8"))));
if (beforeKeys !== JSON.stringify(Object.keys(closure))) throw new Error("closure_key_set_changed");

const planContract = {
  approval: APPROVAL,
  target: { relative: TARGET, before_bytes: before.length, before_sha256: sha(before), after_bytes: after.length, after_sha256: sha(after) },
  previous,
  next: { content_version: closure.content_version, source_full_pack_sha256: closure.source_full_pack_sha256, content_index: closure.content_index },
  source_full_pack: { bytes: fullPack.length, sha256: sha(fullPack) },
  content_index: { bytes: index.length, sha256: sha(index) },
  media_unchanged: true,
};
const planDigest = sha(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);

const report = {
  schema: "donggrol.p1_preview_slice_runtime_closure_refresh.v1",
  mode: planMode ? "plan" : "apply",
  status: planMode ? "planned" : "prebackup",
  plan_digest: planDigest,
  attempt_id: attemptId,
  ...planContract,
  writes_performed: false,
  recovery: null,
  required_apply_flags: ["--apply", CONFIRM, `--plan-digest=${planDigest}`, `--attempt-id=${attemptId}`],
  focused_gates_to_run_after: ["qa:part1:ending-closing-scenes", "qa:part1:runtime-atomic-closure", "qa:part1:mobile-bootstrap"],
};

if (applyMode) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.mkdirSync(path.dirname(backupPath), { recursive: true });
  fs.copyFileSync(repoPath(TARGET), backupPath);
  const copied = fs.readFileSync(backupPath);
  if (!copied.equals(before)) throw new Error("backup_readback_mismatch");
  const manifestBody = prettyJson({ schema: "donggrol.p1_preview_slice_runtime_closure_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: TARGET, source: repoPath(TARGET), backup: backupPath, bytes: copied.length, sha256: sha(copied), readback_verified: true }] });
  const manifestPath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(manifestPath, manifestBody);
  if (!fs.readFileSync(manifestPath).equals(manifestBody)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(repoPath(TARGET)).equals(before)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${repoPath(TARGET)}.closure-${attemptId}.tmp`;
  fs.writeFileSync(temporary, after);
  if (!fs.readFileSync(temporary).equals(after)) throw new Error("temporary_readback_mismatch");
  fs.renameSync(temporary, repoPath(TARGET));
  if (!fs.readFileSync(repoPath(TARGET)).equals(after)) throw new Error(`target_readback_mismatch:recover_from=${backupDir}`);
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, prechange_manifest: manifestPath, prechange_manifest_sha256: sha(manifestBody), backup_readback_verified: true };
  const receiptBody = prettyJson(report);
  const receiptPath = path.join(backupDir, "apply-result.json");
  fs.writeFileSync(receiptPath, receiptBody);
  if (!fs.readFileSync(receiptPath).equals(receiptBody)) throw new Error("apply_receipt_readback_mismatch");
}

console.log(JSON.stringify(report, null, 2));
