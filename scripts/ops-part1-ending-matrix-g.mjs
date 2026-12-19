#!/usr/bin/env node
// P1 ending matrix variant G (APR-DGB-P1-DEC-003, USER-20260906-P1-DECISIONS-001).
// Rewrites only the `conditions` arrays of four rules inside ch05.json `ending_matrix` by text splice
// (ch0x.json JSON round-trips are not byte-stable, so no re-serialization), with the repo's fail-closed
// write contract: plan digest, pinned attempt/frozen, fresh E backup, prechange manifest readback, CAS,
// temp+rename, apply-result, no automatic retry.
//
//   node scripts/ops-part1-ending-matrix-g.mjs --plan  --attempt-id=<id> --frozen-at-utc=<iso>
//   node scripts/ops-part1-ending-matrix-g.mjs --apply --attempt-id=<id> --frozen-at-utc=<iso> \
//        --confirm-part1-ending-matrix-g --plan-digest=<sha256>
//
// Decision G (from DECISION_PROPOSALS_P1_260905.md §3, verified with the engine evaluator on 2026-09-06):
//   잿빛 탈출  = route.strain>=7 AND !flag:ch05_kim_ara_alive          (was: strain>=7 OR kim dead OR evidence incomplete)
//   밀수 조류  = forge AND bypass AND route.truth=silence               (adds the silence condition)
//   거울 증인  = truth·rescue·bypass AND (evidence bundle OR hidden evidence OR campaign record>=3) AND kim alive
//   신호 지킴이 = truth·rescue·lock AND kim alive                       (drops route.strain<=6)
//   통제된 통행 = unchanged
// ending ids, priorities, titles, summaries, closing scenes: unchanged. Engine AND = separate array entries.

import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const CONFIRM = "--confirm-part1-ending-matrix-g";
const TARGET = "private/content/data/chapters/ch05.json";

const MATRIX_A = {
  P1_END_MIRROR_WITNESS: ["route.truth=truth", "route.compassion=rescue", "route.control=bypass", "flag:part1_evidence_bundle_complete", "flag:part1_hidden_evidence_ch05|campaign.P1.axis.record>=3", "flag:ch05_kim_ara_alive"],
  P1_END_SIGNAL_KEEPERS: ["route.truth=truth", "route.compassion=rescue", "route.control=lock", "flag:ch05_kim_ara_alive", "route.strain<=6"],
  P1_END_SMUGGLER_TIDE: ["route.underworld=forge", "route.control=bypass"],
  P1_END_CONTROLLED_PASSAGE: ["route.control=lock", "flag:ch05_data_first|campaign.P1.axis.order>=2", "route.truth=silence"],
  P1_END_ASHEN_ESCAPE: ["route.strain>=7|!flag:ch05_kim_ara_alive|!flag:part1_evidence_bundle_complete"],
};
const MATRIX_G = {
  P1_END_MIRROR_WITNESS: ["route.truth=truth", "route.compassion=rescue", "route.control=bypass", "flag:part1_evidence_bundle_complete|flag:part1_hidden_evidence_ch05|campaign.P1.axis.record>=3", "flag:ch05_kim_ara_alive"],
  P1_END_SIGNAL_KEEPERS: ["route.truth=truth", "route.compassion=rescue", "route.control=lock", "flag:ch05_kim_ara_alive"],
  P1_END_SMUGGLER_TIDE: ["route.underworld=forge", "route.control=bypass", "route.truth=silence"],
  P1_END_CONTROLLED_PASSAGE: MATRIX_A.P1_END_CONTROLLED_PASSAGE,
  P1_END_ASHEN_ESCAPE: ["route.strain>=7", "!flag:ch05_kim_ara_alive"],
};
// 2026-09-06 variant H6 (APR-DGB-REM-002, USER-20260906-P1-REMAINDER-001): reduce the no-match fallback.
//   통제된 통행 = route.control=lock AND route.truth=silence (drops the ch05_data_first gate)
//   신호 지킴이 = truth AND lock AND companion alive (drops route.compassion=rescue)
//   거울·밀수·잿빛 unchanged. Engine-evaluated 512-population: 잿빛 54.7% · 거울 4.7% · 신호 12.5% · 밀수 9.4% · 통제 18.8%.
const MATRIX_H6 = {
  ...MATRIX_G,
  P1_END_SIGNAL_KEEPERS: ["route.truth=truth", "route.control=lock", "flag:ch05_kim_ara_alive"],
  P1_END_CONTROLLED_PASSAGE: ["route.control=lock", "route.truth=silence"],
};
const VARIANTS = { g: { before: MATRIX_A, after: MATRIX_G, changed: 4, approval: "APR-DGB-P1-DEC-003" }, h6: { before: MATRIX_G, after: MATRIX_H6, changed: 2, approval: "APR-DGB-REM-002" } };
const variantArg = process.argv.find((arg) => arg.startsWith("--variant="))?.slice("--variant=".length) ?? "g";
if (!VARIANTS[variantArg]) throw new Error(`unknown_variant:${variantArg}`);
const VARIANT = VARIANTS[variantArg];
const EXPECTED_BEFORE = VARIANT.before;
const AFTER = VARIANT.after;

const APPROVAL = VARIANT.approval;
const BACKUP_ROOT = variantArg === "g"
  ? String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-06\p1-decisions-ending-g`
  : String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-06\p1-remainder-ending-h6`;
const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan");
const applyMode = args.has("--apply");
const confirmed = args.has(CONFIRM);
const valueArg = (prefix) => argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? null;
const suppliedDigest = valueArg("--plan-digest=");
const suppliedAttempt = valueArg("--attempt-id=");
const suppliedFrozen = valueArg("--frozen-at-utc=");
const allowedArg = (arg) => ["--plan", "--apply", CONFIRM].includes(arg) || ["--plan-digest=", "--attempt-id=", "--frozen-at-utc=", "--variant="].some((prefix) => arg.startsWith(prefix));
for (const arg of argv) if (!allowedArg(arg)) throw new Error(`unknown_argument:${arg}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required:--plan_or_--apply");
if (confirmed && !applyMode) throw new Error("confirmation_without_apply");
if (!suppliedAttempt || !suppliedFrozen) throw new Error("attempt_id_and_frozen_at_required_in_both_modes");
if (applyMode && (!confirmed || !suppliedDigest)) throw new Error(`apply_requires:${CONFIRM},--plan-digest`);
if (!/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(suppliedAttempt)) throw new Error(`invalid_attempt_id:${suppliedAttempt}`);
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(suppliedFrozen) || Date.parse(suppliedFrozen) >= Date.now()) throw new Error(`invalid_frozen_at_utc:${suppliedFrozen}`);

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const prettyJson = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const absolute = path.join(ROOT, TARGET);
const before = fs.readFileSync(absolute);
const beforeText = before.toString("utf8");
if (beforeText.charCodeAt(0) === 0xfeff) throw new Error("bom_present");
if (beforeText.includes("\r\n")) throw new Error("crlf_present");
const beforeJson = JSON.parse(beforeText);

// ---- locate and splice --------------------------------------------------------------------------------
const matrixAnchor = '"ending_matrix": [';
const matrixStart = beforeText.indexOf(matrixAnchor);
if (matrixStart < 0 || beforeText.indexOf(matrixAnchor, matrixStart + 1) >= 0) throw new Error("ending_matrix_anchor_not_unique");
const rows = [];
let text = beforeText;
for (const rule of beforeJson.ending_matrix) {
  const id = rule.ending_id;
  if (!EXPECTED_BEFORE[id]) throw new Error(`unexpected_rule:${id}`);
  if (JSON.stringify(rule.conditions) !== JSON.stringify(EXPECTED_BEFORE[id])) throw new Error(`before_conditions_drift:${id}:${JSON.stringify(rule.conditions)}`);
  const idAnchor = `"ending_id": ${JSON.stringify(id)}`;
  const idAt = text.indexOf(idAnchor, matrixStart);
  if (idAt < 0 || text.indexOf(idAnchor, idAt + idAnchor.length) >= 0) throw new Error(`ending_id_anchor_not_unique:${id}`);
  const nextId = text.indexOf('"ending_id":', idAt + idAnchor.length);
  const scopeEnd = nextId < 0 ? text.length : nextId;
  const condAnchor = '"conditions": [';
  const condAt = text.indexOf(condAnchor, idAt);
  if (condAt < 0 || condAt >= scopeEnd) throw new Error(`conditions_anchor_missing:${id}`);
  if (text.indexOf(condAnchor, condAt + condAnchor.length) >= 0 && text.indexOf(condAnchor, condAt + condAnchor.length) < scopeEnd) throw new Error(`conditions_anchor_duplicate:${id}`);
  const innerStart = condAt + condAnchor.length;
  const close = text.indexOf("]", innerStart);
  if (close < 0 || close >= scopeEnd) throw new Error(`conditions_close_missing:${id}`);
  const inner = text.slice(innerStart, close);
  if (inner.includes("[") || inner.includes("{")) throw new Error(`conditions_not_flat:${id}`);
  const currentInner = JSON.parse(`[${inner}]`);
  if (JSON.stringify(currentInner) !== JSON.stringify(EXPECTED_BEFORE[id])) throw new Error(`inner_text_drift:${id}`);
  const nextConditions = AFTER[id];
  let replacementInner;
  if (JSON.stringify(nextConditions) === JSON.stringify(currentInner)) replacementInner = inner;
  else {
    const indentMatch = inner.match(/\n([ \t]+)"/u);
    const closeIndentMatch = inner.match(/\n([ \t]*)$/u);
    if (!indentMatch || !closeIndentMatch) throw new Error(`conditions_format_unknown:${id}`);
    replacementInner = `\n${nextConditions.map((c) => `${indentMatch[1]}${JSON.stringify(c)}`).join(",\n")}\n${closeIndentMatch[1]}`;
  }
  rows.push({ ending_id: id, priority: rule.priority, before: currentInner, after: nextConditions, changed: replacementInner !== inner });
  text = text.slice(0, innerStart) + replacementInner + text.slice(close);
}
const afterText = text;
const afterJson = JSON.parse(afterText);
// deep-diff guard: only ending_matrix[*].conditions may differ
const stripConditions = (doc) => ({ ...doc, ending_matrix: doc.ending_matrix.map(({ conditions, ...rest }) => rest) });
if (JSON.stringify(stripConditions(beforeJson)) !== JSON.stringify(stripConditions(afterJson))) throw new Error("deep_diff_outside_conditions");
for (const rule of afterJson.ending_matrix) if (JSON.stringify(rule.conditions) !== JSON.stringify(AFTER[rule.ending_id])) throw new Error(`after_conditions_mismatch:${rule.ending_id}`);
if (afterJson.ending_matrix.length !== 5 || rows.filter((r) => r.changed).length !== VARIANT.changed) throw new Error(`changed_rule_count:${rows.filter((r) => r.changed).length}`);

const after = Buffer.from(afterText, "utf8");
const plan = {
  schema: "donggrol.p1_ending_matrix_g_plan.v1", variant: variantArg, approval: APPROVAL, attempt_id: suppliedAttempt, frozen_at_utc: suppliedFrozen,
  target: TARGET, before_sha256: sha256(before), before_bytes: before.length, after_sha256: sha256(after), after_bytes: after.length,
  rows, projection_after_sha256: sha256(JSON.stringify(afterJson.ending_matrix.map((r) => ({ ending_id: r.ending_id, priority: r.priority, conditions: r.conditions })))),
};
const planDigest = sha256(JSON.stringify(plan));
const attemptDir = path.join(BACKUP_ROOT, suppliedAttempt);
const out = (name, value) => { fs.mkdirSync(attemptDir, { recursive: true }); fs.writeFileSync(path.join(attemptDir, name), prettyJson(value)); };

if (planMode) {
  console.log(JSON.stringify({ ...plan, plan_digest: planDigest, status: "planned", writes: 0 }, null, 2));
  process.exit(0);
}
if (suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}`);
if (fs.existsSync(attemptDir)) throw new Error(`attempt_dir_exists:${attemptDir}`);
// fresh E backup + prechange manifest + readback
const backupFile = path.join(attemptDir, "files", TARGET.replaceAll("/", path.sep));
fs.mkdirSync(path.dirname(backupFile), { recursive: true });
fs.copyFileSync(absolute, backupFile);
if (sha256(fs.readFileSync(backupFile)) !== plan.before_sha256) throw new Error("backup_readback_mismatch");
out("prechange-manifest.json", { schema: "donggrol.prechange_manifest.v1", approval: APPROVAL, attempt_id: suppliedAttempt, files: [{ relative: TARGET, bytes: before.length, sha256: plan.before_sha256, backup: backupFile }] });
// CAS
if (sha256(fs.readFileSync(absolute)) !== plan.before_sha256) throw new Error("cas_mismatch_before_write");
const tmp = `${absolute}.${suppliedAttempt}.tmp`;
fs.writeFileSync(tmp, after);
if (sha256(fs.readFileSync(tmp)) !== plan.after_sha256) { fs.rmSync(tmp); throw new Error("tmp_readback_mismatch"); }
fs.renameSync(tmp, absolute);
const finalSha = sha256(fs.readFileSync(absolute));
const result = { schema: "donggrol.p1_ending_matrix_g_apply_result.v1", approval: APPROVAL, attempt_id: suppliedAttempt, plan_digest: planDigest, status: finalSha === plan.after_sha256 ? "committed-preverification" : "failed-closed", target: TARGET, before_sha256: plan.before_sha256, after_sha256: finalSha, rows, backup_dir: attemptDir, applied_at_utc: new Date().toISOString() };
out("apply-result.json", result);
console.log(JSON.stringify(result, null, 2));
if (result.status !== "committed-preverification") process.exit(1);
