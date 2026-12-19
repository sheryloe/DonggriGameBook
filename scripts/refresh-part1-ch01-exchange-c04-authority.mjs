#!/usr/bin/env node
// docs/ops/PART1_C04_329_CHOICE_TRUTH_AUTHORITY.json 재봉인 — CH01 교환 2건 배선 (APR-DGB-QUEST-003).
// c04 권위는 c12 권위(rows/evidence/review_status)에서 통째로 파생된다(audit-part1-c04-choice-truth-authority.mjs 산식).
// c12 가 339행이 됐으므로 같은 산식으로 rows·해시·계수만 다시 쓴다. contract/dependencies/schema/status 는 불변.
//
//   node scripts/refresh-part1-ch01-exchange-c04-authority.mjs --plan
//   node scripts/refresh-part1-ch01-exchange-c04-authority.mjs --apply --confirm-part1-ch01-exchange-c04 \
//        --plan-digest=<sha256> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { p2p4Fingerprint } from "./part1-combat-reward-authority-lib.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-QUEST-003";
const CONFIRM = "--confirm-part1-ch01-exchange-c04";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-08\p1-ch01-exchange-c04-authority`;
const TARGET = "docs/ops/PART1_C04_329_CHOICE_TRUTH_AUTHORITY.json";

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

const sha = (v) => createHash("sha256").update(v).digest("hex");
const stable = (v) => Array.isArray(v) ? v.map(stable) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable(v[k])])) : v;
const read = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const prettyJson = (v) => Buffer.from(`${JSON.stringify(v, null, 2)}\n`);

const target = path.join(ROOT, TARGET);
const before = fs.readFileSync(target);
const a = JSON.parse(before.toString("utf8"));
const c = read("docs/ops/PART1_C12_CURRENT_APPROACH_AUTHORITY.json");
const runtime = read("public/runtime-content/game-content-pack.json");

// 감사와 동일한 산식
const rows = c.rows.map((r) => ({ row_key: r.row_key, review_status: r.review_status, evidence_sha256: sha(JSON.stringify(stable(r.evidence))) }));
const counts = {};
for (const r of rows) counts[r.review_status] = (counts[r.review_status] ?? 0) + 1;
const failures = [];
if (a.schema !== "donggrol.p1_c04_329_choice_truth_authority.v1" || a.status !== "terminal-verified") failures.push("identity");
if (c.rows.some((r) => !r.evidence.label?.trim() || !r.evidence.preview?.trim() || !(r.evidence.effects ?? []).length)) failures.push("item_level_truth_fields");
if (rows.length !== 339 || c.method.excluded_outcome_choices !== 304) failures.push(`unexpected_denominators:${rows.length}/${c.method.excluded_outcome_choices}`);
const existing = new Map(a.rows.map((r) => [r.row_key, r]));
const touched = new Set(Object.keys(c.rows.reduce((m, r) => { if (r.evidence_refreshed) m[r.row_key] = 1; return m; }, {})));
for (const r of rows) {
  const e = existing.get(r.row_key);
  if (!e) { if (c.rows.find((x) => x.row_key === r.row_key)?.review_status !== "quest-redesign-step4-add") failures.push(`unexpected_new_row:${r.row_key}`); continue; }
  // 3자 검토로 review_status 가 오른 행(c12 행에 three_way_review 표시)은 허용한다
  const reviewed = Boolean(c.rows.find((x) => x.row_key === r.row_key)?.three_way_review);
  if (e.review_status !== r.review_status && !reviewed) failures.push(`review_status_changed:${r.row_key}`);
  if (e.evidence_sha256 !== r.evidence_sha256 && !touched.has(r.row_key)) failures.push(`evidence_changed_outside_lane:${r.row_key}`);
}
for (const k of existing.keys()) if (!rows.some((r) => r.row_key === k)) failures.push(`row_dropped:${k}`);

const after = { ...a, actionable_choices: rows.length, outcomes_excluded: c.method.excluded_outcome_choices, source_semantic_projection_sha256: c.authority.current_semantic_projection_sha256, p2_p4_runtime_fingerprint_sha256: p2p4Fingerprint(runtime), review_status_counts: Object.fromEntries(Object.keys(counts).sort().map((k) => [k, counts[k]])), rows, rows_projection_sha256: sha(JSON.stringify(stable(rows))) };
const keep = ["schema", "status", "contract", "dependencies"];
for (const k of keep) if (JSON.stringify(a[k]) !== JSON.stringify(after[k])) failures.push(`kept_key_changed:${k}`);

const afterBytes = prettyJson(after);
const planContract = { approval: APPROVAL, target: TARGET, before_sha256: sha(before), after_sha256: sha(afterBytes), rows: rows.length, outcomes_excluded: after.outcomes_excluded, review_status_counts: after.review_status_counts, rows_projection_sha256: after.rows_projection_sha256, source_semantic_projection_sha256: after.source_semantic_projection_sha256 };
const planDigest = sha(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_c04_exchange_refresh.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.slice(0, 5).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files", path.dirname(TARGET)), { recursive: true });
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.copyFileSync(target, backupPath);
  if (!fs.readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
  const prechange = prettyJson({ schema: "donggrol.p1_c04_exchange_refresh_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: TARGET, backup: backupPath, bytes: before.length, sha256: sha(before) }] });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechange);
  if (!fs.readFileSync(prechangePath).equals(prechange)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(target).equals(before)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${target}.c04-${attemptId}.tmp`;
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
