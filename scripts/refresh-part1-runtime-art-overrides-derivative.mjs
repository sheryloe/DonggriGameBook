#!/usr/bin/env node
// packages/app-runtime/src/assets/part1RuntimeArtOverrides.json 재동기화 (APR-DGB-QUEST-005, WI-132).
//
// 1부 런타임(part1RuntimeAssetUrls.ts)은 2026-09-01 retry-007 이후 runtimeArtOverrides.json 이 아니라 이 파생본을 import 한다.
// 파생 규칙(retry-007 그대로): { schema: "donggrol.p1_runtime_art_overrides.v1", generated_from: "runtimeArtOverrides.json",
// mappings: 원본.mappings 중 chapter_id CH01~CH05 }. 2026-09-06 아트 lane 이 원본만 고쳐 파생본이 9/1 상태로 남았고,
// 그 결과 새 배경 19장이 런타임에 반영되지 않았으며 옛 예고편 경로가 폐쇄 밖을 가리켜 게이트 4개가 깨졌다.
//
//   node scripts/refresh-part1-runtime-art-overrides-derivative.mjs --plan
//   node scripts/refresh-part1-runtime-art-overrides-derivative.mjs --apply --confirm-part1-runtime-art-overrides-derivative \
//        --plan-digest=<sha256> --attempt-id=<id>
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-QUEST-005";
const CONFIRM = "--confirm-part1-runtime-art-overrides-derivative";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-08\p1-runtime-art-overrides-derivative`;
const SOURCE = "packages/app-runtime/src/assets/runtimeArtOverrides.json";
const TARGET = "packages/app-runtime/src/assets/part1RuntimeArtOverrides.json";
const INDEX = "packages/app-runtime/src/assets/part1ImmutableMediaIndex.json";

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
const failures = [];
const sourceBytes = fs.readFileSync(path.join(ROOT, SOURCE));
const full = JSON.parse(sourceBytes.toString("utf8"));
const target = path.join(ROOT, TARGET);
const before = fs.readFileSync(target);
const current = JSON.parse(before.toString("utf8"));
if (current.schema !== "donggrol.p1_runtime_art_overrides.v1" || current.generated_from !== "runtimeArtOverrides.json") failures.push("derivative_identity");

const p1 = { schema: "donggrol.p1_runtime_art_overrides.v1", generated_from: "runtimeArtOverrides.json", mappings: full.mappings.filter((row) => /^CH0[1-5]$/u.test(row.chapter_id)) };
if (!p1.mappings.length) failures.push("no_p1_rows");
for (const row of p1.mappings) {
  if (!Array.isArray(row.runtime_art_keys) || typeof row.src !== "string") failures.push(`row_shape:${JSON.stringify(row).slice(0, 80)}`);
  if (JSON.stringify(Object.keys(row).sort()) !== JSON.stringify(["chapter_id", "runtime_art_keys", "src"])) failures.push(`row_keys:${row.chapter_id}`);
}
// 모든 src 는 immutable 폐쇄 안에 있어야 한다 (런타임 assertPart1ImmutableMediaPath 가 throw 한다)
const index = JSON.parse(fs.readFileSync(path.join(ROOT, INDEX), "utf8"));
const inClosure = new Set(index.rows.map((r) => r.runtime_path));
for (const row of p1.mappings) if (!inClosure.has(row.src)) failures.push(`src_not_in_closure:${row.src}`);
// 같은 chapter:key 가 두 src 로 갈리지 않아야 한다
const seen = new Map();
for (const row of p1.mappings) for (const k of row.runtime_art_keys) { const id = `${row.chapter_id}:${k}`; if (seen.has(id) && seen.get(id) !== row.src) failures.push(`key_conflict:${id}`); seen.set(id, row.src); }

const afterBytes = prettyJson(p1);
const keysBefore = new Map(); for (const row of current.mappings) for (const k of row.runtime_art_keys) keysBefore.set(`${row.chapter_id}:${k}`, row.src);
const changed = [...seen].filter(([id, src]) => keysBefore.get(id) !== src).map(([id, src]) => ({ key: id, before: keysBefore.get(id) ?? null, after: src }));
const dropped = [...keysBefore.keys()].filter((id) => !seen.has(id));
if (before.equals(afterBytes)) failures.push("nothing_changed");

const planContract = { approval: APPROVAL, source: { relative: SOURCE, sha256: sha256(sourceBytes) }, target: TARGET, before_sha256: sha256(before), after_sha256: sha256(afterBytes), rows: { before: current.mappings.length, after: p1.mappings.length }, keys_changed: changed.length, keys_dropped: dropped };
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_runtime_art_overrides_derivative_refresh.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, changed, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.slice(0, 5).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files", path.dirname(TARGET)), { recursive: true });
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.copyFileSync(target, backupPath);
  if (!fs.readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
  const prechange = prettyJson({ schema: "donggrol.p1_runtime_art_overrides_derivative_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: TARGET, backup: backupPath, bytes: before.length, sha256: sha256(before) }] });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechange);
  if (!fs.readFileSync(prechangePath).equals(prechange)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(target).equals(before)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${target}.derivative-${attemptId}.tmp`;
  fs.writeFileSync(temporary, afterBytes);
  if (!fs.readFileSync(temporary).equals(afterBytes)) throw new Error("temporary_readback_mismatch");
  fs.renameSync(temporary, target);
  if (!fs.readFileSync(target).equals(afterBytes)) throw new Error(`target_readback_mismatch:recover_from=${backupDir}`);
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
