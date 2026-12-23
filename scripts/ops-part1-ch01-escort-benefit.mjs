#!/usr/bin/env node
// 4단계 보정 — 정노아 동행 선택지에 같은 장 즉시 이득을 준다 (APR-DGB-QUEST-004).
//
// 3자 검토(Antigravity·Codex, evidence/…/three-way-review)의 이의: 유료 `ch01_exit_escort`의 이득이 「위협 위치 확인」이라는
// 정보뿐이고, 소음으로는 무료 `ch01_exit_skip`(−1)보다 불리하다 — 원칙 1(물자는 결과를 산다)·2(정보는 무료)·3(즉시성) 위반.
// 반영: 정노아가 앞장서 조용한 길을 고른다 → `sub_stat noise 2`. 무료 −1보다 낫고, 신뢰 +1(다음 장 큰 가방)은 그대로.
// 같은 선택지에 noise 효과가 하나뿐이므로 수치 감사 합산 문제 없음. preview·gain_label 에 「소음 2」를 공개한다.
//
//   node scripts/ops-part1-ch01-escort-benefit.mjs --plan
//   node scripts/ops-part1-ch01-escort-benefit.mjs --apply --confirm-part1-ch01-escort-benefit --plan-digest=<sha256> --attempt-id=<id>

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-QUEST-004";
const CONFIRM = "--confirm-part1-ch01-escort-benefit";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-08\p1-ch01-escort-benefit`;
const TARGET = "private/content/data/chapters/ch01.json";
const PROTECTED = "docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json";
const NL = String.fromCharCode(10);

const EDIT = {
  event_id: "EV_CH01_EXIT_CHECK",
  choice_id: "ch01_exit_escort",
  effects_before: [
    { op: "remove_item", target: "item:itm_ration_bar", value: 1 },
    { op: "set_flag", target: "flag:ch01_noah_escort", value: true },
    { op: "add_trust", target: "trust.npc_jung_noah", value: 1 },
  ],
  effects_after: [
    { op: "remove_item", target: "item:itm_ration_bar", value: 1 },
    { op: "set_flag", target: "flag:ch01_noah_escort", value: true },
    { op: "sub_stat", target: "noise", value: 2 },
    { op: "add_trust", target: "trust.npc_jung_noah", value: 1 },
  ],
  fields: {
    preview: [
      "압축 식량바 1개를 건네면 정노아가 계단까지 앞장선다. 위협 위치를 소리 없이 확인하고 정노아 신뢰가 1 오른다.",
      "압축 식량바 1개를 건네면 정노아가 계단까지 앞장서 조용한 길을 고른다. 소음을 2 낮추고 위협 위치를 확인하며 정노아 신뢰가 1 오른다.",
    ],
    gain_label: ["위협 위치 확인·정노아 신뢰 1", "소음 2 감소·정노아 신뢰 1"],
  },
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
const stable = (v) => JSON.stringify(v);
const target = path.join(ROOT, TARGET);
const before = fs.readFileSync(target);
const beforeText = before.toString("utf8");
const beforeJson = JSON.parse(beforeText);
const protectedManifest = JSON.parse(fs.readFileSync(path.join(ROOT, PROTECTED), "utf8"));
const failures = [];
let text = beforeText;

function matchClose(source, openAt, open, close) {
  let depth = 0;
  for (let i = openAt; i < source.length; i += 1) {
    const c = source[i];
    if (c === '"') { i += 1; while (i < source.length && !(source[i] === '"' && source[i - 1] !== "\\")) i += 1; continue; }
    if (c === open) depth += 1;
    else if (c === close) { depth -= 1; if (depth === 0) return i; }
  }
  return -1;
}
function objectByAnchor(source, anchor) {
  const at = source.indexOf(anchor);
  if (at < 0) return { error: "anchor_missing" };
  if (source.indexOf(anchor, at + anchor.length) >= 0) return { error: "anchor_not_unique" };
  const start = source.lastIndexOf("{", at);
  const end = matchClose(source, start, "{", "}");
  return end < 0 ? { error: "object_unbalanced" } : { start, end };
}
function arrayInRange(source, range, key) {
  const needle = `"${key}": [`;
  const keyAt = source.indexOf(needle, range.start);
  if (keyAt < 0 || keyAt > range.end) return { error: `${key}_missing_in_range` };
  const openAt = keyAt + needle.length - 1;
  const closeAt = matchClose(source, openAt, "[", "]");
  return closeAt < 0 || closeAt > range.end ? { error: `${key}_unbalanced` } : { keyAt, openAt, closeAt };
}
const lineIndent = (source, at) => { const s = source.lastIndexOf(NL, at) + 1; return source.slice(s, at).replace(/[^ \t]/gu, ""); };
const render = (value, indent) => JSON.stringify(value, null, 2).split(NL).map((l, i) => (i === 0 ? l : `${indent}${l}`)).join(NL);

// 기대 모델
const expected = structuredClone(beforeJson);
const ev = expected.events.find((e) => e.event_id === EDIT.event_id);
const ch = ev?.choices?.find((c) => c.choice_id === EDIT.choice_id);
if (!ch) failures.push("choice_not_in_model");
else {
  if (stable(ch.effects) !== stable(EDIT.effects_before)) failures.push("effects_before_mismatch");
  ch.effects = structuredClone(EDIT.effects_after);
  for (const [field, [b, a]] of Object.entries(EDIT.fields)) { if (ch[field] !== b) failures.push(`${field}_before_mismatch`); ch[field] = a; }
  if (protectedManifest.choices.some((r) => r.choice_id === EDIT.choice_id)) failures.push("choice_is_protected");
  const noiseEffects = ch.effects.filter((e) => e.target === "noise" && typeof e.value === "number");
  if (noiseEffects.length !== 1) failures.push("noise_effect_not_single");
}

if (!failures.length) {
  const obj = objectByAnchor(text, `"choice_id": ${JSON.stringify(EDIT.choice_id)}`);
  if (obj.error) failures.push(obj.error);
  else {
    const arr = arrayInRange(text, obj, "effects");
    if (arr.error) failures.push(arr.error);
    else {
      const current = JSON.parse(text.slice(arr.openAt, arr.closeAt + 1));
      if (stable(current) !== stable(EDIT.effects_before)) failures.push("effects_text_mismatch");
      else {
        const outer = lineIndent(text, arr.keyAt), inner = `${outer}  `;
        const body = EDIT.effects_after.map((e) => `${inner}${render(e, inner)}`).join(`,${NL}`);
        text = text.slice(0, arr.openAt) + `[${NL}${body}${NL}${outer}]` + text.slice(arr.closeAt + 1);
        for (const [field, [b, a]] of Object.entries(EDIT.fields)) {
          const scope = objectByAnchor(text, `"choice_id": ${JSON.stringify(EDIT.choice_id)}`);
          const needle = `"${field}": ${JSON.stringify(b)}`;
          const at = text.indexOf(needle, scope.start);
          if (at < 0 || at > scope.end) { failures.push(`${field}_needle_missing`); continue; }
          text = text.slice(0, at) + `"${field}": ${JSON.stringify(a)}` + text.slice(at + needle.length);
        }
      }
    }
  }
}

const afterBytes = Buffer.from(text, "utf8");
let afterJson = null;
try { afterJson = JSON.parse(text); } catch { failures.push("after_not_json"); }
if (afterJson && !failures.length) {
  if (stable(afterJson) !== stable(expected)) failures.push("splice_differs_from_model");
  if (afterJson.events.length !== beforeJson.events.length) failures.push("event_count_changed");
  const count = (j) => j.events.reduce((n, e) => n + (e.choices ?? []).length, 0);
  if (count(afterJson) !== count(beforeJson)) failures.push("choice_count_changed");
  const beforeById = new Map(beforeJson.events.map((e) => [e.event_id, stable(e)]));
  for (const e of afterJson.events) if (e.event_id !== EDIT.event_id && beforeById.get(e.event_id) !== stable(e)) failures.push(`untouched_event_changed:${e.event_id}`);
  for (const row of protectedManifest.choices) {
    if (row.chapter_id !== beforeJson.chapter_id) continue;
    const c = afterJson.events.find((e) => e.event_id === row.event_id)?.choices?.find((x) => x.choice_id === row.choice_id);
    if (!c || sha256(Buffer.from(String(c.preview ?? ""), "utf8")) !== row.accepted_preview_sha256) failures.push(`protected_preview_changed:${row.choice_id}`);
  }
}

const planContract = { approval: APPROVAL, target: TARGET, before_sha256: sha256(before), after_sha256: sha256(afterBytes), edit: { event_id: EDIT.event_id, choice_id: EDIT.choice_id, effects: `${EDIT.effects_before.length}->${EDIT.effects_after.length}`, fields: Object.keys(EDIT.fields) } };
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_ch01_escort_benefit.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files", path.dirname(TARGET)), { recursive: true });
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.copyFileSync(target, backupPath);
  if (!fs.readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
  const prechange = prettyJson({ schema: "donggrol.p1_ch01_escort_benefit_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: TARGET, backup: backupPath, bytes: before.length, sha256: sha256(before) }] });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechange);
  if (!fs.readFileSync(prechangePath).equals(prechange)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(target).equals(before)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${target}.escort-${attemptId}.tmp`;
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
