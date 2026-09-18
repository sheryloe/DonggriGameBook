#!/usr/bin/env node
// P4 handoff-key readback (APR-DGB-REM-006, WI-96): the six gate/hearing keys written by CH17~CH18 are
// write-only — no condition or effect guard reads them. This helper wires each key to a readback flag with an
// `meta.if` guard (the shape CH17 already uses for p4.successor_mandate) and adds the conditional narration
// blocks that pay the value back to the player in a later scene.
//
//   node scripts/ops-p2p4-handoff-key-readback.mjs --plan
//   node scripts/ops-p2p4-handoff-key-readback.mjs --apply --confirm-p2p4-handoff-key-readback \
//        --plan-digest=<sha256> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>
//
// Write contract mirrors scripts/ops-part1-readback-blocks.mjs: plan digest, fresh E backup with prechange
// manifest, CAS re-check, temp+rename, apply-result receipt, no automatic retry. Edits are text splices because
// re-serialising these chapter files is not byte-stable.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-REM-006";
const CONFIRM = "--confirm-p2p4-handoff-key-readback";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-06\p2p4-handoff-key-readback`;

const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan");
const applyMode = args.has("--apply");
const confirmed = args.has(CONFIRM);
const valueArg = (prefix) => argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? null;
const suppliedDigest = valueArg("--plan-digest=");
const suppliedAttempt = valueArg("--attempt-id=");
const allowedArg = (arg) => ["--plan", "--apply", CONFIRM].includes(arg)
  || ["--plan-digest=", "--attempt-id="].some((prefix) => arg.startsWith(prefix));
for (const arg of argv) if (!allowedArg(arg)) throw new Error(`unknown_argument:${arg}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required:--plan_or_--apply");
if (confirmed && !applyMode) throw new Error("confirmation_without_apply");
if (applyMode && (!confirmed || !suppliedDigest || !suppliedAttempt)) throw new Error(`apply_requires:${CONFIRM},--plan-digest,--attempt-id`);
const attemptId = suppliedAttempt ?? "00000000T000000000Z-00000000";
if (applyMode && !/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);

const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const stable = (value) => JSON.stringify(value);
const prettyJson = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`);
const repoPath = (relative) => path.join(ROOT, relative);

// --- the wiring ------------------------------------------------------------------------------------------
// GUARDS: readback effects appended to an event's on_enter/on_complete list. Each one reads a write-only key.
// BLOCKS: conditional narration appended to a later event, keyed on the readback flags.
const GUARDS = [
  {
    chapter: "CH17", event_id: "EV_CH17_ENTRY", list: "on_enter_effects",
    effects: [
      { flag: "flag:p4.gate_capacity_limit_readback", if: "p4.gate_capacity_limit>=1" },
      { flag: "flag:p4.gate_manifest_headcount_readback", if: "p4.gate_manifest_headcount>=1" },
      { flag: "flag:p4.gate_actual_headcount_readback", if: "p4.gate_actual_headcount>=1" },
      { flag: "flag:p4.gate_over_capacity_readback", if: "p4.gate_over_capacity>=1" },
    ],
  },
  {
    chapter: "CH17", event_id: "EV_CH17_ROUTE", list: "on_complete_effects",
    effects: [
      { flag: "flag:p4.gate_closure_policy_readback_lock", if: "p4.gate_closure_policy=capacity_lock" },
      { flag: "flag:p4.gate_closure_policy_readback_hold", if: "p4.gate_closure_policy=manifest_reconciliation_hold" },
      { flag: "flag:p4.gate_closure_policy_readback_bridge", if: "p4.gate_closure_policy=overflow_bridge" },
    ],
  },
  {
    chapter: "CH18", event_id: "EV_CH18_VOTE", list: "on_complete_effects",
    effects: [
      { flag: "flag:p4.hearing_verdict_seed_readback_order", if: "p4.hearing_verdict_seed=order" },
      { flag: "flag:p4.hearing_verdict_seed_readback_witness", if: "p4.hearing_verdict_seed=witness" },
      { flag: "flag:p4.hearing_verdict_seed_readback_solidarity", if: "p4.hearing_verdict_seed=solidarity" },
    ],
  },
];

const BLOCKS = [
  {
    chapter: "CH17", event_id: "EV_CH17_ROUTE", block_id: "b_ch17_gate_count_readback",
    conditions: ["flag:p4.gate_over_capacity_readback"],
    lines: ["명단에 적힌 수와 문 앞에 선 수가 어긋난 만큼, 남는 사람 몫을 누가 쓰는지가 먼저 정해진다."],
  },
  {
    chapter: "CH18", event_id: "EV_CH18_ENTRY", block_id: "b_ch18_closure_policy_readback",
    conditions: ["flag:p4.gate_closure_policy_readback_lock|flag:p4.gate_closure_policy_readback_hold|flag:p4.gate_closure_policy_readback_bridge"],
    lines: ["수문을 어떻게 닫았는지가 이 방의 첫 줄에 이미 적혀 있어, 아무도 그 선택을 다시 묻지 않는다."],
  },
  {
    chapter: "CH19", event_id: "EV_CH19_ENTRY", block_id: "b_ch19_verdict_seed_readback",
    conditions: ["flag:p4.hearing_verdict_seed_readback_order|flag:p4.hearing_verdict_seed_readback_witness|flag:p4.hearing_verdict_seed_readback_solidarity"],
    lines: ["청문에서 세운 기준이 그대로 초안 첫 줄에 남아, 오늘의 판단은 어제의 표결에서 이어진다."],
  },
];

// --- load and validate ------------------------------------------------------------------------------------
const failures = [];
const files = new Map();
for (const chapterId of [...new Set([...GUARDS, ...BLOCKS].map((row) => row.chapter))].sort()) {
  const relative = `private/content/data/chapters/${chapterId.toLowerCase()}.json`;
  const before = fs.readFileSync(repoPath(relative));
  const text = before.toString("utf8");
  if (text.charCodeAt(0) === 0xfeff) throw new Error(`bom_present:${relative}`);
  files.set(chapterId, { chapter_id: chapterId, relative, before, text, json: JSON.parse(text), edits: [] });
}

// Korean voice contract for narration: 20~60 code points per line, at most two lines, no digits, no identifiers.
const INTERNAL_ID = /\broute\.[a-z_]+|\bEV_[A-Z0-9_]+\b|\bflag[:.][a-z0-9_]+|widget_state\.|\bp[1-4]\./u;
for (const block of BLOCKS) {
  const key = `${block.chapter}/${block.event_id}/${block.block_id}`;
  if (block.lines.length < 1 || block.lines.length > 2) failures.push(`${key}:line_count:${block.lines.length}`);
  for (const line of block.lines) {
    const length = [...line].length;
    if (length < 20 || length > 60) failures.push(`${key}:line_length:${length}`);
    if (/\d/u.test(line)) failures.push(`${key}:digits`);
    if (INTERNAL_ID.test(line)) failures.push(`${key}:internal_id`);
    if (!/[.!?]$/u.test(line)) failures.push(`${key}:no_terminal_punctuation`);
  }
}

// Every guard must read a key that some effect in the same chapter set, and must not duplicate an existing flag.
const writtenKeys = new Set();
for (const state of files.values()) {
  for (const event of state.json.events ?? []) {
    const effects = [...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? []), ...(event.choices ?? []).flatMap((c) => c.effects ?? [])];
    for (const effect of effects) if (/^p[1-4]\./u.test(String(effect.target ?? ""))) writtenKeys.add(String(effect.target));
  }
}
for (const guard of GUARDS) {
  const state = files.get(guard.chapter);
  const event = (state.json.events ?? []).find((e) => e.event_id === guard.event_id);
  if (!event) { failures.push(`${guard.chapter}/${guard.event_id}:event_missing`); continue; }
  for (const effect of guard.effects) {
    const readKey = effect.if.split(/[<>=]/u)[0].trim();
    if (!writtenKeys.has(readKey)) failures.push(`${guard.chapter}/${effect.flag}:key_not_written:${readKey}`);
    const existing = [...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? [])];
    if (existing.some((e) => String(e.target) === effect.flag)) failures.push(`${guard.chapter}/${effect.flag}:flag_already_set`);
  }
}
for (const block of BLOCKS) {
  const state = files.get(block.chapter);
  const event = (state.json.events ?? []).find((e) => e.event_id === block.event_id);
  if (!event) { failures.push(`${block.chapter}/${block.event_id}:event_missing`); continue; }
  const blocks = event.text?.scene_blocks ?? [];
  if (!blocks.length) failures.push(`${block.chapter}/${block.event_id}:no_scene_blocks`);
  if (blocks.some((b) => b.block_id === block.block_id)) failures.push(`${block.chapter}/${block.block_id}:block_id_exists`);
}

// --- splice -------------------------------------------------------------------------------------------------
// Anchor on the unique `"event_id": "<id>"` and edit only inside that event's slice.
function eventSlice(text, eventId) {
  const anchor = `"event_id": ${JSON.stringify(eventId)}`;
  const start = text.indexOf(anchor);
  if (start < 0) return { error: "event_anchor_missing" };
  if (text.indexOf(anchor, start + anchor.length) >= 0) return { error: "event_anchor_not_unique" };
  const next = text.indexOf('"event_id":', start + anchor.length);
  return { start, end: next < 0 ? text.length : next };
}
// Find the JSON array that follows `"<key>":` inside [start,end) and return its bracket range.
function arrayRange(text, slice, key) {
  const anchor = `"${key}":`;
  const at = text.indexOf(anchor, slice.start);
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
const indentOf = (text, index) => {
  const lineStart = text.lastIndexOf("\n", index) + 1;
  return text.slice(lineStart, index).match(/^\s*/u)[0];
};

for (const state of files.values()) {
  let text = state.text;
  const rows = [];
  for (const guard of GUARDS.filter((g) => g.chapter === state.chapter_id)) {
    const slice = eventSlice(text, guard.event_id);
    if (slice.error) { failures.push(`${guard.chapter}/${guard.event_id}:${slice.error}`); continue; }
    const range = arrayRange(text, slice, guard.list);
    if (range.error) { failures.push(`${guard.chapter}/${guard.event_id}:${range.error}`); continue; }
    const empty = text.slice(range.open + 1, range.close).trim() === "";
    const baseIndent = indentOf(text, range.open);
    const itemIndent = `${baseIndent}  `;
    const body = guard.effects.map((effect) => {
      const object = { op: "set_flag", target: effect.flag, value: true, meta: { if: effect.if } };
      return JSON.stringify(object, null, 2).split("\n").map((line, i) => (i === 0 ? `${itemIndent}${line}` : `${itemIndent}${line}`)).join("\n");
    }).join(",\n");
    const insertion = empty ? `\n${body}\n${baseIndent}` : `,\n${body}`;
    rows.push({ kind: "guard", key: `${guard.chapter}/${guard.event_id}/${guard.list}`, at: range.close, insertion, count: guard.effects.length });
  }
  for (const block of BLOCKS.filter((b) => b.chapter === state.chapter_id)) {
    const slice = eventSlice(text, block.event_id);
    if (slice.error) { failures.push(`${block.chapter}/${block.event_id}:${slice.error}`); continue; }
    const range = arrayRange(text, slice, "scene_blocks");
    if (range.error) { failures.push(`${block.chapter}/${block.event_id}:${range.error}`); continue; }
    const baseIndent = indentOf(text, range.open);
    const itemIndent = `${baseIndent}  `;
    const object = { block_id: block.block_id, kind: "narration", conditions: block.conditions, lines: block.lines };
    const body = JSON.stringify(object, null, 2).split("\n").map((line) => `${itemIndent}${line}`).join("\n");
    rows.push({ kind: "block", key: `${block.chapter}/${block.event_id}/${block.block_id}`, at: range.close, insertion: `,\n${body}`, count: 1 });
  }
  // splice from the end so earlier offsets stay valid
  rows.sort((a, b) => b.at - a.at);
  for (const row of rows) text = text.slice(0, row.at) + row.insertion + text.slice(row.at);
  state.after = Buffer.from(text, "utf8");
  state.rows = rows.sort((a, b) => a.at - b.at);
  let afterJson;
  try { afterJson = JSON.parse(text); } catch { failures.push(`${state.relative}:after_not_json`); continue; }
  state.afterJson = afterJson;

  // deep diff: only the touched arrays may change, and only by appended entries
  const diffs = [];
  const walk = (a, b, p) => {
    if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) { diffs.push(p); return; }
    if (Array.isArray(a)) { if (a.length !== b.length) { diffs.push(`${p}#len`); return; } a.forEach((v, i) => walk(v, b[i], `${p}/${i}`)); return; }
    if (a && typeof a === "object") { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], `${p}/${k}`); return; }
    if (a !== b) diffs.push(p);
  };
  walk(state.json, afterJson, "");
  const allowed = new Set();
  for (const guard of GUARDS.filter((g) => g.chapter === state.chapter_id)) {
    const index = state.json.events.findIndex((e) => e.event_id === guard.event_id);
    allowed.add(`/events/${index}/${guard.list}#len`);
  }
  for (const block of BLOCKS.filter((b) => b.chapter === state.chapter_id)) {
    const index = state.json.events.findIndex((e) => e.event_id === block.event_id);
    allowed.add(`/events/${index}/text/scene_blocks#len`);
  }
  const unexpected = diffs.filter((d) => !allowed.has(d));
  if (unexpected.length) failures.push(`${state.relative}:unexpected_diff:${unexpected.slice(0, 4).join(",")}`);
  for (const guard of GUARDS.filter((g) => g.chapter === state.chapter_id)) {
    const before = (state.json.events.find((e) => e.event_id === guard.event_id)[guard.list] ?? []).length;
    const after = (afterJson.events.find((e) => e.event_id === guard.event_id)[guard.list] ?? []).length;
    if (after !== before + guard.effects.length) failures.push(`${guard.chapter}/${guard.event_id}:${guard.list}_count:${before}->${after}`);
  }
  for (const block of BLOCKS.filter((b) => b.chapter === state.chapter_id)) {
    const after = afterJson.events.find((e) => e.event_id === block.event_id).text.scene_blocks;
    const added = after[after.length - 1];
    if (added.block_id !== block.block_id) failures.push(`${block.chapter}/${block.block_id}:not_appended_last`);
  }
}

// after the edit no orphan key may remain among the six this lane targets
const TARGET_KEYS = ["p4.gate_capacity_limit", "p4.gate_manifest_headcount", "p4.gate_actual_headcount", "p4.gate_over_capacity", "p4.gate_closure_policy", "p4.hearing_verdict_seed"];
const metadataReads = new Set();
for (const state of files.values()) {
  for (const event of (state.afterJson ?? state.json).events ?? []) {
    for (const effect of [...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? [])]) {
      const guard = effect.meta?.if;
      if (typeof guard !== "string") continue;
      for (const m of guard.matchAll(/(p[1-4]\.[a-z0-9_.]+)/gu)) metadataReads.add(m[1]);
    }
  }
}
for (const key of TARGET_KEYS) if (!metadataReads.has(key)) failures.push(`key_still_orphan:${key}`);

const fileResults = [...files.values()].map((state) => ({
  relative: state.relative, chapter_id: state.chapter_id,
  before_bytes: state.before.length, before_sha256: sha256(state.before),
  after_bytes: state.after?.length ?? null, after_sha256: state.after ? sha256(state.after) : null,
  guards: state.rows?.filter((r) => r.kind === "guard").reduce((n, r) => n + r.count, 0) ?? 0,
  blocks: state.rows?.filter((r) => r.kind === "block").length ?? 0,
}));
const planContract = { approval: APPROVAL, work_item: "WI-96", keys: TARGET_KEYS, files: fileResults, guards: GUARDS.flatMap((g) => g.effects.map((e) => `${g.chapter}/${g.event_id}/${e.flag}<-${e.if}`)), blocks: BLOCKS.map((b) => `${b.chapter}/${b.event_id}/${b.block_id}`) };
const planDigest = sha256(Buffer.from(stable(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p2p4_handoff_key_readback.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null, required_apply_flags: ["--apply", CONFIRM, `--plan-digest=${planDigest}`, "--attempt-id=<id>"] };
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
  const prechangeBody = prettyJson({ schema: "donggrol.p2p4_handoff_key_readback_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: backupFiles });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechangeBody);
  if (!fs.readFileSync(prechangePath).equals(prechangeBody)) throw new Error("manifest_readback_mismatch");
  for (const state of files.values()) if (!fs.readFileSync(repoPath(state.relative)).equals(state.before)) throw new Error(`target_cas_drift_after_backup:${state.relative}`);
  const written = [];
  for (const state of files.values()) {
    const temporary = `${repoPath(state.relative)}.handoff-${attemptId}.tmp`;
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
