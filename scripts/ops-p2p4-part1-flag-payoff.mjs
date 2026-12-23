#!/usr/bin/env node
// Part 1 → Part 2~4 flag payoff (APR-DGB-REM-006). 52 CH01~CH05 flags are written and never read again. This
// helper groups them by subject and wires each group into a later chapter: an `on_enter` guard whose `meta.if`
// reads the Part 1 flags sets one readback flag, and one conditional narration block pays it back on screen.
// The scene-block schema allows a single `flag:<name>` per condition, which is why the OR lives in the guard.
//
//   node scripts/ops-p2p4-part1-flag-payoff.mjs --plan
//   node scripts/ops-p2p4-part1-flag-payoff.mjs --apply --confirm-p2p4-part1-flag-payoff \
//        --plan-digest=<sha256> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-REM-006";
const CONFIRM = "--confirm-p2p4-part1-flag-payoff";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-06\p2p4-part1-flag-payoff`;
const CLASSIFICATION = "docs/ops/PART1_FLAG_LEDGER_CLASSIFICATION.json";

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

// --- the wiring --------------------------------------------------------------------------------------------
// readback flag id -> { chapter, event, part 1 flags it reads, the narration line it unlocks }
const GROUPS = [
  { chapter: "CH06", flag: "p2.ch06_p1_record_access_readback", flags: ["ch01_access_card", "ch01_keycard_obtained", "ch01_archive_key", "ch01_security_to_archive"],
    line: "여의도에서 챙긴 출입 수단이 이 층의 장부와 맞물려, 도재윤은 공식 근거를 먼저 확인한다." },
  { chapter: "CH06", flag: "p2.ch06_p1_record_skipped_readback", flags: ["ch01_archive_skipped_initial", "ch01_security_locker_skipped", "ch01_rooftop_skip"],
    line: "열지 않고 지나친 칸들이 여기서 빈 줄로 남아, 손목띠 없는 사람 쪽부터 설명을 요구받는다." },
  { chapter: "CH07", flag: "p2.ch07_p1_power_readback", flags: ["ch01_power_restored", "ch01_control_restored", "ch01_control_bypassed", "ch01_lobby_lockdown"],
    line: "기록국에서 전원과 잠금을 어떻게 다뤘는지가 이 구역 배전 도면에 그대로 겹쳐 보인다." },
  { chapter: "CH07", flag: "p2.ch07_p1_salvage_readback", flags: ["ch01_escape_loot", "ch01_escape_skip", "ch01_scavenge_desperate", "ch01_scavenge_filtered", "ch01_scavenge_skipped"],
    line: "첫날 무엇을 들고 나왔는지가 배낭 무게로 남아, 나눌 몫과 남길 몫이 먼저 갈린다." },
  { chapter: "CH08", flag: "p2.ch08_p1_waterway_readback", flags: ["ch02_gate_key", "ch02_channel_bypassed", "ch02_market_lockdown"],
    line: "수문을 어떻게 통과했는지가 이 물길 사람들 사이에 먼저 도착해 있다." },
  { chapter: "CH08", flag: "p2.ch08_p1_boat_readback", flags: ["ch02_barge_repair", "ch02_engine_skip"],
    line: "선착장에서 배를 고쳤는지 그냥 두었는지가 지금 건널 수 있는 폭을 정한다." },
  { chapter: "CH09", flag: "p2.ch09_p1_ledger_readback", flags: ["ch02_ledger_taken", "ch02_ledger_skip", "ch02_market_signal_trace"],
    line: "수몰시장 장부를 어떻게 처리했는지가 이 방의 첫 질문으로 되돌아온다." },
  { chapter: "CH09", flag: "p2.ch09_p1_backalley_readback", flags: ["ch02_market_backalley", "ch02_market_backalley_skip"],
    line: "뒷골목을 밟았는지 아닌지가 안내를 자처하는 사람의 말투에서 먼저 드러난다." },
  { chapter: "CH10", flag: "p2.ch10_p1_writer_readback", flags: ["ch01_security_to_writer", "ch01_writer_safehouse_skip", "ch01_writer_testimony_shared"],
    line: "기록자를 어떻게 대했는지가 증언대 앞에서 이름 순서로 남아 있다." },
  { chapter: "CH11", flag: "p3.ch11_p1_blackout_readback", flags: ["ch03_blackout_bypass", "ch03_blackout_skipped", "ch03_elevator_forced"],
    line: "정전 구간을 복구했는지 우회했는지가 이 건물 배선도의 붉은 표시로 이어진다." },
  { chapter: "CH12", flag: "p3.ch12_p1_route_readback", flags: ["ch03_outer_route", "ch03_silent_bridge", "ch03_showroom_route_open", "ch03_overrun_skip"],
    line: "유리정원에서 고른 길이 지금 이 층의 통행 표식과 같은 색으로 남아 있다." },
  { chapter: "CH14", flag: "p3.ch14_p1_support_readback", flags: ["ch03_lower_support", "ch03_upper_supply_skip"],
    line: "아래층 몫을 지켰는지가 안보경의 배급표 맨 윗줄에 먼저 적혀 있다." },
  { chapter: "CH13", flag: "p3.ch13_p1_badge_readback", flags: ["ch04_badges_original", "ch04_badges_forged"],
    line: "문정에서 쓴 배지가 원본인지 위조인지가 이 창고 판독기 앞에서 다시 갈린다." },
  { chapter: "CH13", flag: "p3.ch13_p1_line_readback", flags: ["ch04_line_repair_bypass", "ch04_vendor_skip"],
    line: "분류 라인과 중개상을 어떻게 다뤘는지가 한소명의 인계 순번에 남아 있다." },
  { chapter: "CH16", flag: "p4.ch16_p1_entry_readback", flags: ["ch05_lobby_access", "ch05_hub_scan_skipped", "ch05_contingency_entry"],
    line: "판교에 어떻게 들어갔는지가 이 구역 출입 기록의 첫 줄로 남아 있다." },
  { chapter: "CH17", flag: "p4.ch17_p1_route_readback", flags: ["ch05_route_upper", "ch05_route_lower", "ch05_upper_route"],
    line: "미러센터에서 위층과 아래층 중 어느 쪽을 골랐는지가 수문 앞 줄에서 갈린다." },
  { chapter: "CH18", flag: "p4.ch18_p1_data_readback", flags: ["ch05_data_sanitized", "ch05_relay_bypass", "ch05_cooling_bypass"],
    line: "코어에서 무엇을 남기고 무엇을 지웠는지가 증거대 위에 그대로 올라온다." },
  { chapter: "CH19", flag: "p4.ch19_p1_rescue_readback", flags: ["ch05_scan_rescue_trace"],
    line: "판교에서 구조 신호를 다시 확인했던 흔적이 방청석 맨 뒷줄에 남아 있다." },
];

const failures = [];
const covered = new Set(GROUPS.flatMap((g) => g.flags));
const classification = JSON.parse(fs.readFileSync(repoPath(CLASSIFICATION), "utf8"));
const payoff = classification.rows.filter((row) => row.class === "payoff").map((row) => row.flag);
for (const flag of payoff) if (!covered.has(flag)) failures.push(`payoff_flag_uncovered:${flag}`);
for (const flag of covered) if (!payoff.includes(flag)) failures.push(`flag_not_in_payoff_class:${flag}`);

// Part 1 chapters must actually set every flag we claim to read.
const setInPart1 = new Set();
for (const n of [1, 2, 3, 4, 5]) {
  const chapter = JSON.parse(fs.readFileSync(repoPath(`private/content/data/chapters/ch0${n}.json`), "utf8"));
  for (const event of chapter.events ?? []) {
    const effects = [...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? []), ...(event.choices ?? []).flatMap((c) => c.effects ?? []), ...(event.combat?.victory_effects ?? [])];
    for (const effect of effects) if (effect.op === "set_flag") setInPart1.add(String(effect.target).replace(/^flag:/u, ""));
  }
}
for (const flag of covered) if (!setInPart1.has(flag)) failures.push(`flag_never_set_in_part1:${flag}`);

const INTERNAL_ID = /\broute\.[a-z_]+|\bEV_[A-Z0-9_]+\b|\bflag[:.][a-z0-9_]+|widget_state\.|\bp[1-4]\./u;
const seenLine = new Set();
for (const group of GROUPS) {
  const length = [...group.line].length;
  if (length < 20 || length > 60) failures.push(`${group.flag}:line_length:${length}`);
  if (/\d/u.test(group.line)) failures.push(`${group.flag}:digits`);
  if (INTERNAL_ID.test(group.line)) failures.push(`${group.flag}:internal_id`);
  if (!/[.!?]$/u.test(group.line)) failures.push(`${group.flag}:no_terminal_punctuation`);
  if (seenLine.has(group.line)) failures.push(`${group.flag}:duplicate_line`);
  seenLine.add(group.line);
  if (!/^p[2-4]\.[a-z0-9_]+_readback$/u.test(group.flag)) failures.push(`${group.flag}:flag_shape`);
}

const files = new Map();
for (const chapterId of [...new Set(GROUPS.map((g) => g.chapter))].sort()) {
  const relative = `private/content/data/chapters/${chapterId.toLowerCase()}.json`;
  const before = fs.readFileSync(repoPath(relative));
  const text = before.toString("utf8");
  files.set(chapterId, { chapter_id: chapterId, relative, before, text, json: JSON.parse(text) });
}
for (const group of GROUPS) {
  const state = files.get(group.chapter);
  const eventId = `EV_${group.chapter}_ENTRY`;
  const event = (state.json.events ?? []).find((e) => e.event_id === eventId);
  if (!event) { failures.push(`${group.chapter}:${eventId}:event_missing`); continue; }
  if ((event.on_enter_effects ?? []).some((e) => String(e.target) === `flag:${group.flag}`)) failures.push(`${group.flag}:already_set`);
  if ((event.text?.scene_blocks ?? []).some((b) => b.block_id === `b_${group.flag.replace(/\./gu, "_")}`)) failures.push(`${group.flag}:block_exists`);
}

// --- splice ---------------------------------------------------------------------------------------------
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
  for (const group of GROUPS.filter((g) => g.chapter === state.chapter_id)) {
    const eventId = `EV_${group.chapter}_ENTRY`;
    const slice = eventSlice(text, eventId);
    if (slice.error) { failures.push(`${group.chapter}:${slice.error}`); continue; }
    const guardRange = arrayRange(text, slice, "on_enter_effects");
    if (guardRange.error) { failures.push(`${group.chapter}:${guardRange.error}`); continue; }
    const guardIndent = indentOf(text, guardRange.open);
    const guardBody = JSON.stringify({ op: "set_flag", target: `flag:${group.flag}`, value: true, meta: { if: group.flags.map((f) => `flag:${f}`).join("|") } }, null, 2)
      .split("\n").map((l) => `${guardIndent}  ${l}`).join("\n");
    const guardEmpty = text.slice(guardRange.open + 1, guardRange.close).trim() === "";
    edits.push({ kind: "guard", key: `${group.chapter}/${group.flag}`, at: guardRange.close, insertion: guardEmpty ? `\n${guardBody}\n${guardIndent}` : `,\n${guardBody}` });

    const blockRange = arrayRange(text, slice, "scene_blocks");
    if (blockRange.error) { failures.push(`${group.chapter}:${blockRange.error}`); continue; }
    const blockIndent = indentOf(text, blockRange.open);
    const blockBody = JSON.stringify({ block_id: `b_${group.flag.replace(/\./gu, "_")}`, kind: "narration", conditions: [`flag:${group.flag}`], lines: [group.line] }, null, 2)
      .split("\n").map((l) => `${blockIndent}  ${l}`).join("\n");
    edits.push({ kind: "block", key: `${group.chapter}/b_${group.flag}`, at: blockRange.close, insertion: `,\n${blockBody}` });
  }
  edits.sort((a, b) => b.at - a.at);
  for (const edit of edits) text = text.slice(0, edit.at) + edit.insertion + text.slice(edit.at);
  state.after = Buffer.from(text, "utf8");
  state.edits = edits;
  let afterJson;
  try { afterJson = JSON.parse(text); } catch { failures.push(`${state.relative}:after_not_json`); continue; }
  state.afterJson = afterJson;

  const groupCount = GROUPS.filter((g) => g.chapter === state.chapter_id).length;
  const eventId = `EV_${state.chapter_id}_ENTRY`;
  const beforeEvent = state.json.events.find((e) => e.event_id === eventId);
  const afterEvent = afterJson.events.find((e) => e.event_id === eventId);
  if ((afterEvent.on_enter_effects ?? []).length !== (beforeEvent.on_enter_effects ?? []).length + groupCount) failures.push(`${state.chapter_id}:on_enter_count`);
  if ((afterEvent.text.scene_blocks ?? []).length !== (beforeEvent.text.scene_blocks ?? []).length + groupCount) failures.push(`${state.chapter_id}:scene_block_count`);
  // nothing outside the entry event's two arrays may move
  const diffs = [];
  const walk = (a, b, p) => {
    if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) { diffs.push(p); return; }
    if (Array.isArray(a)) { if (a.length !== b.length) { diffs.push(`${p}#len`); return; } a.forEach((v, i) => walk(v, b[i], `${p}/${i}`)); return; }
    if (a && typeof a === "object") { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], `${p}/${k}`); return; }
    if (a !== b) diffs.push(p);
  };
  walk(state.json, afterJson, "");
  const index = state.json.events.findIndex((e) => e.event_id === eventId);
  const allowed = new Set([`/events/${index}/on_enter_effects#len`, `/events/${index}/text/scene_blocks#len`]);
  const unexpected = diffs.filter((d) => !allowed.has(d));
  if (unexpected.length) failures.push(`${state.relative}:unexpected_diff:${unexpected.slice(0, 4).join(",")}`);
  for (const event of afterJson.events ?? []) {
    for (const block of event.text?.scene_blocks ?? []) {
      for (const condition of block.conditions ?? []) if (!/^!?flag:[A-Za-z0-9_.-]+$/u.test(condition)) failures.push(`${state.chapter_id}/${block.block_id}:condition_shape`);
    }
  }
}

// after the edit every covered flag must be read by some guard
const metaReads = new Set();
for (const state of files.values()) {
  for (const event of (state.afterJson ?? state.json).events ?? []) {
    for (const effect of [...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? [])]) {
      const guard = effect.meta?.if;
      if (typeof guard !== "string") continue;
      for (const m of guard.matchAll(/flag:([A-Za-z0-9_.]+)/gu)) metaReads.add(m[1]);
    }
  }
}
for (const flag of covered) if (!metaReads.has(flag)) failures.push(`flag_unread_after_apply:${flag}`);

const fileResults = [...files.values()].map((s) => ({ relative: s.relative, chapter_id: s.chapter_id, groups: GROUPS.filter((g) => g.chapter === s.chapter_id).length, before_sha256: sha256(s.before), after_sha256: s.after ? sha256(s.after) : null, after_bytes: s.after?.length ?? null }));
const planContract = { approval: APPROVAL, work_items: ["D03", "D04", "F10"], payoff_flags: payoff.length, groups: GROUPS.map((g) => `${g.chapter}/${g.flag}(${g.flags.length})`), files: fileResults };
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p2p4_part1_flag_payoff.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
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
  const prechangeBody = prettyJson({ schema: "donggrol.p2p4_part1_flag_payoff_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: backupFiles });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechangeBody);
  if (!fs.readFileSync(prechangePath).equals(prechangeBody)) throw new Error("manifest_readback_mismatch");
  for (const state of files.values()) if (!fs.readFileSync(repoPath(state.relative)).equals(state.before)) throw new Error(`target_cas_drift_after_backup:${state.relative}`);
  const written = [];
  for (const state of files.values()) {
    const temporary = `${repoPath(state.relative)}.flagpayoff-${attemptId}.tmp`;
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
