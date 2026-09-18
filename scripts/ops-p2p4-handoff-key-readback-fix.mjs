#!/usr/bin/env node
// Follow-up to scripts/ops-p2p4-handoff-key-readback.mjs (APR-DGB-REM-006, WI-96).
// The chapter schema allows exactly one `flag:<name>` per scene-block condition, so the two OR conditions written
// by the first pass fail validation (and, because CH18/CH19 then drop out of the cross-chapter records, make the
// CH20 ending rules look like they read unwritten flags). This pass adds one aggregate readback flag per group and
// points the two scene blocks at it.
//
//   node scripts/ops-p2p4-handoff-key-readback-fix.mjs --plan
//   node scripts/ops-p2p4-handoff-key-readback-fix.mjs --apply --confirm-p2p4-handoff-key-readback-fix \
//        --plan-digest=<sha256> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-REM-006";
const CONFIRM = "--confirm-p2p4-handoff-key-readback-fix";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-06\p2p4-handoff-key-readback-fix`;

const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan");
const applyMode = args.has("--apply");
const confirmed = args.has(CONFIRM);
const valueArg = (prefix) => argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? null;
const suppliedDigest = valueArg("--plan-digest=");
const suppliedAttempt = valueArg("--attempt-id=");
const allowedArg = (arg) => ["--plan", "--apply", CONFIRM].includes(arg) || ["--plan-digest=", "--attempt-id="].some((p) => arg.startsWith(p));
for (const arg of argv) if (!allowedArg(arg)) throw new Error(`unknown_argument:${arg}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required:--plan_or_--apply");
if (confirmed && !applyMode) throw new Error("confirmation_without_apply");
if (applyMode && (!confirmed || !suppliedDigest || !suppliedAttempt)) throw new Error(`apply_requires:${CONFIRM},--plan-digest,--attempt-id`);
const attemptId = suppliedAttempt ?? "00000000T000000000Z-00000000";
if (applyMode && !/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);

const sha256 = (v) => createHash("sha256").update(v).digest("hex");
const prettyJson = (v) => Buffer.from(`${JSON.stringify(v, null, 2)}\n`);
const repoPath = (rel) => path.join(ROOT, rel);

const GUARDS = [
  {
    chapter: "CH17", event_id: "EV_CH17_ROUTE", list: "on_complete_effects",
    effect: { flag: "flag:p4.gate_closure_policy_readback", if: "p4.gate_closure_policy=capacity_lock|p4.gate_closure_policy=manifest_reconciliation_hold|p4.gate_closure_policy=overflow_bridge" },
  },
  {
    chapter: "CH18", event_id: "EV_CH18_VOTE", list: "on_complete_effects",
    effect: { flag: "flag:p4.hearing_verdict_seed_readback", if: "p4.hearing_verdict_seed=order|p4.hearing_verdict_seed=witness|p4.hearing_verdict_seed=solidarity" },
  },
];
const CONDITION_REWRITES = [
  { chapter: "CH18", from: "flag:p4.gate_closure_policy_readback_lock|flag:p4.gate_closure_policy_readback_hold|flag:p4.gate_closure_policy_readback_bridge", to: "flag:p4.gate_closure_policy_readback" },
  { chapter: "CH19", from: "flag:p4.hearing_verdict_seed_readback_order|flag:p4.hearing_verdict_seed_readback_witness|flag:p4.hearing_verdict_seed_readback_solidarity", to: "flag:p4.hearing_verdict_seed_readback" },
];

const failures = [];
const files = new Map();
for (const chapterId of [...new Set([...GUARDS.map((g) => g.chapter), ...CONDITION_REWRITES.map((r) => r.chapter)])].sort()) {
  const relative = `private/content/data/chapters/${chapterId.toLowerCase()}.json`;
  const before = fs.readFileSync(repoPath(relative));
  files.set(chapterId, { chapter_id: chapterId, relative, before, text: before.toString("utf8"), json: JSON.parse(before.toString("utf8")) });
}

function eventSlice(text, eventId) {
  const anchor = `"event_id": ${JSON.stringify(eventId)}`;
  const start = text.indexOf(anchor);
  if (start < 0) return { error: "event_anchor_missing" };
  if (text.indexOf(anchor, start + anchor.length) >= 0) return { error: "event_anchor_not_unique" };
  const next = text.indexOf('"event_id":', start + anchor.length);
  return { start, end: next < 0 ? text.length : next };
}
function arrayRange(text, slice, key) {
  const at = text.indexOf(`"${key}":`, slice.start);
  if (at < 0 || at >= slice.end) return { error: `${key}_missing` };
  const open = text.indexOf("[", at);
  if (open < 0 || open >= slice.end) return { error: `${key}_not_array` };
  let depth = 0;
  for (let i = open; i < slice.end; i += 1) {
    const ch = text[i];
    if (ch === '"') { i += 1; while (i < slice.end && !(text[i] === '"' && text[i - 1] !== "\\")) i += 1; continue; }
    if (ch === "[") depth += 1;
    else if (ch === "]") { depth -= 1; if (depth === 0) return { open, close: i }; }
  }
  return { error: `${key}_unbalanced` };
}
const indentOf = (text, index) => text.slice(text.lastIndexOf("\n", index) + 1, index).match(/^\s*/u)[0];

for (const state of files.values()) {
  let text = state.text;
  const edits = [];
  for (const guard of GUARDS.filter((g) => g.chapter === state.chapter_id)) {
    const event = (state.json.events ?? []).find((e) => e.event_id === guard.event_id);
    if (!event) { failures.push(`${guard.chapter}/${guard.event_id}:event_missing`); continue; }
    if ((event[guard.list] ?? []).some((e) => String(e.target) === guard.effect.flag)) { failures.push(`${guard.chapter}/${guard.effect.flag}:flag_already_set`); continue; }
    const slice = eventSlice(text, guard.event_id);
    if (slice.error) { failures.push(`${guard.chapter}/${guard.event_id}:${slice.error}`); continue; }
    const range = arrayRange(text, slice, guard.list);
    if (range.error) { failures.push(`${guard.chapter}/${guard.event_id}:${range.error}`); continue; }
    const empty = text.slice(range.open + 1, range.close).trim() === "";
    const baseIndent = indentOf(text, range.open);
    const itemIndent = `${baseIndent}  `;
    const body = JSON.stringify({ op: "set_flag", target: guard.effect.flag, value: true, meta: { if: guard.effect.if } }, null, 2).split("\n").map((l) => `${itemIndent}${l}`).join("\n");
    edits.push({ kind: "guard", key: `${guard.chapter}/${guard.event_id}/${guard.effect.flag}`, at: range.close, insertion: empty ? `\n${body}\n${baseIndent}` : `,\n${body}` });
  }
  for (const rewrite of CONDITION_REWRITES.filter((r) => r.chapter === state.chapter_id)) {
    const needle = JSON.stringify(rewrite.from);
    const occurrences = text.split(needle).length - 1;
    if (occurrences !== 1) { failures.push(`${rewrite.chapter}:condition_needle_occurrences:${occurrences}`); continue; }
    edits.push({ kind: "rewrite", key: `${rewrite.chapter}:${rewrite.to}`, at: text.indexOf(needle), length: needle.length, insertion: JSON.stringify(rewrite.to) });
  }
  edits.sort((a, b) => b.at - a.at);
  for (const edit of edits) text = text.slice(0, edit.at) + edit.insertion + text.slice(edit.at + (edit.length ?? 0));
  state.after = Buffer.from(text, "utf8");
  state.edits = edits;
  let afterJson;
  try { afterJson = JSON.parse(text); } catch { failures.push(`${state.relative}:after_not_json`); continue; }
  // every scene-block condition in the file must be a single flag reference
  for (const event of afterJson.events ?? []) {
    for (const block of event.text?.scene_blocks ?? []) {
      for (const condition of block.conditions ?? []) {
        if (!/^!?flag:[A-Za-z0-9_.-]+$/u.test(condition)) failures.push(`${state.chapter_id}/${event.event_id}/${block.block_id}:condition_shape:${condition.slice(0, 40)}`);
      }
    }
  }
}

const fileResults = [...files.values()].map((s) => ({ relative: s.relative, chapter_id: s.chapter_id, edits: s.edits?.length ?? 0, before_sha256: sha256(s.before), after_sha256: s.after ? sha256(s.after) : null, after_bytes: s.after?.length ?? null }));
const planContract = { approval: APPROVAL, work_item: "WI-96", files: fileResults, guards: GUARDS.map((g) => `${g.chapter}/${g.event_id}/${g.effect.flag}`), rewrites: CONDITION_REWRITES.map((r) => `${r.chapter}:${r.to}`) };
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p2p4_handoff_key_readback_fix.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.length}:${failures.slice(0, 3).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files"), { recursive: true });
  const backupFiles = [];
  for (const state of files.values()) {
    const backupPath = path.join(backupDir, "files", state.relative);
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.copyFileSync(repoPath(state.relative), backupPath);
    const body = fs.readFileSync(backupPath);
    if (!body.equals(state.before)) throw new Error(`backup_readback_mismatch:${state.relative}`);
    backupFiles.push({ relative: state.relative, backup: backupPath, bytes: body.length, sha256: sha256(body) });
  }
  const prechangeBody = prettyJson({ schema: "donggrol.p2p4_handoff_key_readback_fix_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: backupFiles });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechangeBody);
  if (!fs.readFileSync(prechangePath).equals(prechangeBody)) throw new Error("manifest_readback_mismatch");
  for (const state of files.values()) if (!fs.readFileSync(repoPath(state.relative)).equals(state.before)) throw new Error(`target_cas_drift_after_backup:${state.relative}`);
  const written = [];
  for (const state of files.values()) {
    const temporary = `${repoPath(state.relative)}.handofffix-${attemptId}.tmp`;
    fs.writeFileSync(temporary, state.after);
    if (!fs.readFileSync(temporary).equals(state.after)) throw new Error(`temporary_readback_mismatch:${state.relative}`);
    fs.renameSync(temporary, repoPath(state.relative));
    if (!fs.readFileSync(repoPath(state.relative)).equals(state.after)) throw new Error(`target_readback_mismatch:${state.relative}:written=${written.join(",")}:recover_from=${backupDir}`);
    written.push(state.relative);
  }
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, file_count: backupFiles.length, prechange_manifest: prechangePath, prechange_manifest_sha256: sha256(prechangeBody) };
  const receiptBody = prettyJson(report);
  const receiptPath = path.join(backupDir, "apply-result.json");
  fs.writeFileSync(receiptPath, receiptBody);
  if (!fs.readFileSync(receiptPath).equals(receiptBody)) throw new Error("apply_receipt_readback_mismatch");
}
console.log(JSON.stringify(report, null, 2));
if (failures.length) process.exitCode = 1;
