#!/usr/bin/env node
// docs/ops/PART1_C12_25_CELL_COVERAGE.json 재도출 — CH01 교환 2건 배선 (APR-DGB-QUEST-003).
// audit-part1-c12-25-cell-coverage.mjs 의 산식을 그대로 써서 `cells` 와 `cells_projection_sha256` 만 갱신한다.
// 다른 키(status, 임계값, 생성 정보)는 불변. 25칸 전부 임계값(선택지 3·노드 2·결과 1)을 넘어야 한다.
//
//   node scripts/refresh-part1-ch01-exchange-c12-cells.mjs --plan
//   node scripts/refresh-part1-ch01-exchange-c12-cells.mjs --apply --confirm-part1-ch01-exchange-c12-cells \
//        --plan-digest=<sha256> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-QUEST-003";
const CONFIRM = "--confirm-part1-ch01-exchange-c12-cells";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-08\p1-ch01-exchange-c12-cells`;
const TARGET = "docs/ops/PART1_C12_25_CELL_COVERAGE.json";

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

// 감사와 동일한 산식
const A = ["information", "social", "stealth", "resource", "force"];
const C = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const cells = [];
for (const chapter_id of C) for (const approach of A) {
  const rows = c.rows.filter((r) => r.chapter_id === chapter_id && (r.primary_approach === approach || r.secondary_approaches.includes(approach)));
  const nodes = [...new Set(rows.map((r) => r.node_id))].sort();
  const consequence = rows.filter((r) => (r.evidence.effects ?? []).length > 0);
  cells.push({ cell_id: `${chapter_id}:${approach}`, chapter_id, approach, choice_witnesses: rows.length, node_witnesses: nodes.length, consequence_witnesses: consequence.length, node_ids: nodes, row_keys: rows.map((r) => r.row_key), pass: rows.length >= 3 && nodes.length >= 2 && consequence.length >= 1 });
}

const failures = [];
if (cells.length !== 25) failures.push("cell_count");
if (cells.some((x) => !x.pass)) failures.push("cell_threshold");
if (a.status !== "terminal-verified") failures.push("status_not_terminal");
if (c.c12_pass !== true || c.remaining_gates.length !== 0) failures.push("c12_not_closed");
const after = { ...a, cells, cells_projection_sha256: sha(JSON.stringify(stable(cells))) };
const changedCells = cells.filter((x, i) => JSON.stringify(x) !== JSON.stringify(a.cells[i] ?? null)).map((x) => x.cell_id);
if (!changedCells.length) failures.push("nothing_changed");
const { cells: _b1, cells_projection_sha256: _b2, ...restBefore } = a;
const { cells: _a1, cells_projection_sha256: _a2, ...restAfter } = after;
if (JSON.stringify(restBefore) !== JSON.stringify(restAfter)) failures.push("other_keys_changed");

const afterBytes = prettyJson(after);
const planContract = { approval: APPROVAL, target: TARGET, before_sha256: sha(before), after_sha256: sha(afterBytes), changed_cells: changedCells, projection_sha256: after.cells_projection_sha256 };
const planDigest = sha(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_c12_cells_exchange_refresh.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files", path.dirname(TARGET)), { recursive: true });
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.copyFileSync(target, backupPath);
  if (!fs.readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
  const prechange = prettyJson({ schema: "donggrol.p1_c12_cells_exchange_refresh_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: TARGET, backup: backupPath, bytes: before.length, sha256: sha(before) }] });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechange);
  if (!fs.readFileSync(prechangePath).equals(prechange)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(target).equals(before)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${target}.cells-${attemptId}.tmp`;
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
