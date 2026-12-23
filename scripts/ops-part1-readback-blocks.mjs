#!/usr/bin/env node
// P1 exit-readback narration blocks (APR-DGB-REM-003, USER-20260906-P1-REMAINDER-001).
// Each chapter entry (CH02~CH05) already sets a readback flag from the previous chapter's exit choice
// (on_enter_effects with meta.if) but nothing reads it. This helper appends two conditional narration blocks per
// entry event so the exit choice is echoed in the next chapter's opening. Text splice only (no re-serialization),
// plan digest, pinned attempt/frozen, fresh E backup, prechange manifest, CAS, temp+rename, apply-result, no retry.
//
//   node scripts/ops-part1-readback-blocks.mjs --plan  --attempt-id=<id> --frozen-at-utc=<iso>
//   node scripts/ops-part1-readback-blocks.mjs --apply --attempt-id=<id> --frozen-at-utc=<iso> \
//        --confirm-part1-readback-blocks --plan-digest=<sha256>

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-REM-003";
const CONFIRM = "--confirm-part1-readback-blocks";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-06\p1-remainder-readback-blocks`;

// narration: 문어체, 공백 제외 20~60자, 숫자 없음, 내부 식별자 없음, 1~2문장
const ROWS = [
  { file: "private/content/data/chapters/ch02.json", event_id: "EV_CH02_ENTRY", blocks: [
    { block_id: "EV_CH02_ENTRY_exit_salvage_readback", kind: "narration", conditions: ["flag:ch01_exit_readback_salvage"], lines: ["여의도에서 들춘 잔해의 보급품이 가방 밑에서 아직 마르지 않았다. 늦게 나온 만큼 물때가 발목에 남았다."] },
    { block_id: "EV_CH02_ENTRY_exit_immediate_readback", kind: "narration", conditions: ["flag:ch01_exit_readback_immediate"], lines: ["여의도를 곧장 빠져나온 탓에 가방은 가볍다. 철수선의 야광 화살표가 아직 눈에 남아 있다."] },
  ] },
  { file: "private/content/data/chapters/ch03.json", event_id: "EV_CH03_ENTRY", blocks: [
    { block_id: "EV_CH03_ENTRY_exit_supplies_readback", kind: "narration", conditions: ["flag:ch02_exit_readback_supplies"], lines: ["수몰시장에서 기름천에 싼 배터리와 약품이 가방을 무겁게 한다. 그만큼 상층으로 오르는 발은 느려졌다."] },
    { block_id: "EV_CH03_ENTRY_exit_signal_readback", kind: "narration", conditions: ["flag:ch02_exit_readback_signal"], lines: ["구조등만 보고 뛰어나온 탓에 상자는 확인하지 못했다. 가방은 가볍지만 손에 남은 것도 적다."] },
  ] },
  { file: "private/content/data/chapters/ch04.json", event_id: "EV_CH04_ENTRY", blocks: [
    { block_id: "EV_CH04_ENTRY_exit_smoke_readback", kind: "narration", conditions: ["flag:ch03_exit_readback_smoke"], lines: ["유리정원의 연막이 아직 옷에 배어 있다. 소리 없이 빠진 덕에 컨테이너 사이의 매복이 늦게 눈치챈다."] },
    { block_id: "EV_CH04_ENTRY_exit_push_readback", kind: "narration", conditions: ["flag:ch03_exit_readback_push"], lines: ["난간을 몸으로 넘은 자리의 멍이 걸음마다 울린다. 문정에 닿은 대신 몸값을 먼저 치렀다."] },
  ] },
  { file: "private/content/data/chapters/ch05.json", event_id: "EV_CH05_ENTRY", blocks: [
    { block_id: "EV_CH05_ENTRY_exit_medical_readback", kind: "narration", conditions: ["flag:ch04_exit_readback_medical"], lines: ["먼저 실어 보낸 냉장 상자 덕에 회복 물자는 남았다. 뒤칸으로 밀린 이름들이 한소명의 입에서 떠나지 않는다."] },
    { block_id: "EV_CH05_ENTRY_exit_survivors_readback", kind: "narration", conditions: ["flag:ch04_exit_readback_survivors"], lines: ["명단을 먼저 보낸 덕에 사람 수는 지켰다. 깨진 의료 상자 때문에 앞으로의 회복은 얇아졌다."] },
  ] },
];

const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan"), applyMode = args.has("--apply"), confirmed = args.has(CONFIRM);
const valueArg = (prefix) => argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? null;
const suppliedDigest = valueArg("--plan-digest="), attemptId = valueArg("--attempt-id="), frozenAt = valueArg("--frozen-at-utc=");
for (const arg of argv) if (!["--plan", "--apply", CONFIRM].includes(arg) && !["--plan-digest=", "--attempt-id=", "--frozen-at-utc="].some((p) => arg.startsWith(p))) throw new Error(`unknown_argument:${arg}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required");
if (confirmed && !applyMode) throw new Error("confirmation_without_apply");
if (!attemptId || !frozenAt) throw new Error("attempt_id_and_frozen_at_required");
if (!/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(frozenAt) || Date.parse(frozenAt) >= Date.now()) throw new Error(`invalid_frozen_at_utc:${frozenAt}`);
if (applyMode && (!confirmed || !suppliedDigest)) throw new Error(`apply_requires:${CONFIRM},--plan-digest`);

const sha256 = (v) => createHash("sha256").update(v).digest("hex");
const noSpaceLength = (s) => [...String(s).replace(/\s+/gu, "")].length;
const INTERNAL_ID = /\broute\.[a-z_]+|\bEV_[A-Z0-9_]+\b|\bflag[:.][a-z0-9_]+|widget_state\./u;
const TEMPLATE = [/숨통을 죈다/u, /한 번 크게 움직이면/u, /잠깐의 틈을 만든다/u, /챙길 것과 버릴 것/u, /손대지 않은 흔적/u, /챙기고 자리를 떴다/u, /이번 선택으로/u];

// find the end index of a JSON array/object starting at `start` (which points at '[' or '{'), honoring strings
function matchBracket(text, start) {
  const open = text[start], close = open === "[" ? "]" : "}";
  let depth = 0, inString = false;
  for (let i = start; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) { if (ch === "\\") i += 1; else if (ch === '"') inString = false; continue; }
    if (ch === '"') inString = true;
    else if (ch === "[" || ch === "{") depth += 1;
    else if (ch === "]" || ch === "}") { depth -= 1; if (depth === 0) return i; }
  }
  throw new Error("unbalanced_bracket");
}

const files = [];
for (const row of ROWS) {
  const absolute = path.join(ROOT, row.file);
  const before = fs.readFileSync(absolute);
  const text = before.toString("utf8");
  if (text.charCodeAt(0) === 0xfeff || text.includes("\r\n")) throw new Error(`encoding:${row.file}`);
  const beforeJson = JSON.parse(text);
  const event = beforeJson.events.find((e) => e.event_id === row.event_id);
  if (!event) throw new Error(`event_missing:${row.event_id}`);
  for (const block of row.blocks) {
    if (event.text.scene_blocks.some((b) => b.block_id === block.block_id)) throw new Error(`block_exists:${block.block_id}`);
    for (const line of block.lines) {
      const n = noSpaceLength(line);
      if (n < 20 || n > 60) throw new Error(`narration_length:${block.block_id}:${n}`);
      if (/\d/u.test(line) || INTERNAL_ID.test(line) || TEMPLATE.some((re) => re.test(line))) throw new Error(`narration_pattern:${block.block_id}`);
      if (!/[.!?…]$/u.test(line)) throw new Error(`narration_terminal:${block.block_id}`);
    }
    for (const cond of block.conditions) if (!/^flag:[a-z0-9_]+$/u.test(cond)) throw new Error(`condition_shape:${cond}`);
  }
  // readback flags must actually be set by this event's on_enter effects
  const setByEnter = new Set((event.on_enter_effects ?? []).filter((f) => f.op === "set_flag").map((f) => String(f.target)));
  for (const block of row.blocks) for (const cond of block.conditions) if (!setByEnter.has(cond)) throw new Error(`readback_flag_not_set_on_enter:${cond}`);
  // splice: locate the event's scene_blocks array
  const anchor = `"event_id": ${JSON.stringify(row.event_id)}`;
  const at = text.indexOf(anchor);
  if (at < 0 || text.indexOf(anchor, at + anchor.length) >= 0) throw new Error(`anchor_not_unique:${row.event_id}`);
  const sb = text.indexOf('"scene_blocks": [', at);
  const nextEvent = text.indexOf('"event_id":', at + anchor.length);
  if (sb < 0 || (nextEvent >= 0 && sb > nextEvent)) throw new Error(`scene_blocks_missing:${row.event_id}`);
  const arrStart = sb + '"scene_blocks": '.length;
  const arrEnd = matchBracket(text, arrStart);
  const inner = text.slice(arrStart + 1, arrEnd);
  const lastBraceRel = inner.lastIndexOf("}");
  if (lastBraceRel < 0) throw new Error(`scene_blocks_empty:${row.event_id}`);
  const objIndentMatch = inner.match(/\n([ \t]+)\{/u);
  const closeIndentMatch = inner.match(/\n([ \t]*)$/u);
  if (!objIndentMatch || !closeIndentMatch) throw new Error(`format_unknown:${row.event_id}`);
  const objIndent = objIndentMatch[1], innerIndent = objIndent + "  ";
  const renderBlock = (block) => {
    const lines = block.lines.map((l) => `${innerIndent}  ${JSON.stringify(l)}`).join(",\n");
    const conds = block.conditions.map((c) => `${innerIndent}  ${JSON.stringify(c)}`).join(",\n");
    return `${objIndent}{\n${innerIndent}"block_id": ${JSON.stringify(block.block_id)},\n${innerIndent}"kind": ${JSON.stringify(block.kind)},\n${innerIndent}"conditions": [\n${conds}\n${innerIndent}],\n${innerIndent}"lines": [\n${lines}\n${innerIndent}]\n${objIndent}}`;
  };
  const insertion = ",\n" + row.blocks.map(renderBlock).join(",\n");
  const absLastBrace = arrStart + 1 + lastBraceRel;
  const afterText = text.slice(0, absLastBrace + 1) + insertion + text.slice(absLastBrace + 1);
  const afterJson = JSON.parse(afterText);
  // deep-diff guard: identical except the target event's scene_blocks gained exactly these blocks at the end
  const strip = (doc) => ({ ...doc, events: doc.events.map((e) => (e.event_id === row.event_id ? { ...e, text: { ...e.text, scene_blocks: null } } : e)) });
  if (JSON.stringify(strip(beforeJson)) !== JSON.stringify(strip(afterJson))) throw new Error(`deep_diff_outside_target:${row.file}`);
  const afterEvent = afterJson.events.find((e) => e.event_id === row.event_id);
  const expected = [...event.text.scene_blocks, ...row.blocks];
  if (JSON.stringify(afterEvent.text.scene_blocks) !== JSON.stringify(expected)) throw new Error(`scene_blocks_mismatch:${row.event_id}`);
  const after = Buffer.from(afterText, "utf8");
  files.push({ relative: row.file, event_id: row.event_id, added_blocks: row.blocks.map((b) => b.block_id), before_sha256: sha256(before), before_bytes: before.length, after_sha256: sha256(after), after_bytes: after.length, absolute, before, after });
}

const plan = { schema: "donggrol.p1_readback_blocks_plan.v1", approval: APPROVAL, attempt_id: attemptId, frozen_at_utc: frozenAt, files: files.map(({ absolute, before, after, ...rest }) => rest), blocks: ROWS.flatMap((r) => r.blocks) };
const planDigest = sha256(JSON.stringify(plan));
if (planMode) { console.log(JSON.stringify({ ...plan, plan_digest: planDigest, status: "planned", writes: 0 }, null, 2)); process.exit(0); }
if (suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}`);
const attemptDir = path.join(BACKUP_ROOT, attemptId);
if (fs.existsSync(attemptDir)) throw new Error(`attempt_dir_exists:${attemptDir}`);
const manifest = [];
for (const f of files) {
  const backup = path.join(attemptDir, "files", ...f.relative.split("/"));
  fs.mkdirSync(path.dirname(backup), { recursive: true });
  fs.copyFileSync(f.absolute, backup);
  if (sha256(fs.readFileSync(backup)) !== f.before_sha256) throw new Error(`backup_readback_mismatch:${f.relative}`);
  manifest.push({ relative: f.relative, bytes: f.before_bytes, sha256: f.before_sha256, backup });
}
fs.writeFileSync(path.join(attemptDir, "prechange-manifest.json"), JSON.stringify({ schema: "donggrol.prechange_manifest.v1", approval: APPROVAL, attempt_id: attemptId, files: manifest }, null, 2) + "\n");
for (const f of files) if (sha256(fs.readFileSync(f.absolute)) !== f.before_sha256) throw new Error(`cas_mismatch:${f.relative}`);
const results = [];
for (const f of files) {
  const tmp = `${f.absolute}.${attemptId}.tmp`;
  fs.writeFileSync(tmp, f.after);
  if (sha256(fs.readFileSync(tmp)) !== f.after_sha256) { fs.rmSync(tmp); throw new Error(`tmp_readback_mismatch:${f.relative}`); }
  fs.renameSync(tmp, f.absolute);
  results.push({ relative: f.relative, after_sha256: sha256(fs.readFileSync(f.absolute)), expected: f.after_sha256 });
}
const status = results.every((r) => r.after_sha256 === r.expected) ? "committed-preverification" : "failed-closed";
const result = { schema: "donggrol.p1_readback_blocks_apply_result.v1", approval: APPROVAL, attempt_id: attemptId, plan_digest: planDigest, status, files: results, backup_dir: attemptDir, applied_at_utc: new Date().toISOString() };
fs.writeFileSync(path.join(attemptDir, "apply-result.json"), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
if (status !== "committed-preverification") process.exit(1);
