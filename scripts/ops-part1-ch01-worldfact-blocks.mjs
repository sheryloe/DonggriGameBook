#!/usr/bin/env node
// CH01 세계관 사실 2건의 자리 확보 (APR-DGB-QUEST-002).
//
// 1부가 전달해야 할 세계관 사실 두 개는 현재 본문 어디에도 없다.
//   #1 감염 억제가 봉쇄의 공식 명분이었다 — 최초 의도는 확정하지 않는다. 공고의 문구와 현장의 처리
//      결과만 보여준다.
//   #2 신호 수신과 구조 대상 인정은 다르다 — 2단계에서 윤해인의 옥상 대사에 의심으로 심었고, 여기서
//      기록으로 확인한다.
//
// 두 사실 모두 **물자 없이 도달해야 한다.** 그래서 필수 경로에만 넣는다. 모든 완주 경로가 지나는
// 비-outcome 이벤트는 EV_CH01_BRIEFING과 EV_CH01_APPROACH 두 개뿐이고, EV_CH01_EXTRACTION은 장 종료
// 이벤트라 반드시 지난다.
//
//   node scripts/ops-part1-ch01-worldfact-blocks.mjs --plan
//   node scripts/ops-part1-ch01-worldfact-blocks.mjs --apply --confirm-part1-ch01-worldfact-blocks \
//        --plan-digest=<sha256> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>
//
// 편집은 두 가지다. (a) 기존 내레이션 블록에 줄을 덧붙인다. (b) 새 대사 블록을 지정 블록 뒤에 넣는다.
// 선택지·효과·조건은 건드리지 않는다.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-QUEST-002";
const CONFIRM = "--confirm-part1-ch01-worldfact-blocks";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-07\p1-ch01-worldfact-blocks`;
const TARGET = "private/content/data/chapters/ch01.json";
const NL = String.fromCharCode(10);

// (a) 내레이션 덧붙이기 — 세계관 사실 #1. 음성 대상이 아니다.
const NARRATION = [
  {
    block_id: "EV_CH01_APPROACH_lit_narration",
    before: ["재가 쌓인 입구에 두 길이 남아 있다.", "왼쪽 사무실에는 물자 흔적이, 정면 셔터 뒤에는 구조 신호가 있다."],
    after: [
      "재가 쌓인 입구에 두 길이 남아 있다.",
      "왼쪽 사무실에는 물자 흔적이, 정면 셔터 뒤에는 구조 신호가 있다.",
      "셔터 옆 봉쇄 공고는 감염 확산을 막기 위한 조치라고만 적혀 있다.",
      "그 아래 손으로 덧댄 통행 조건표는 공고보다 나중 날짜다.",
    ],
  },
];

// (b) 새 대사 블록 — 세계관 사실 #2. 음성 대상 2줄.
const DIALOGUE = [
  {
    after_block_id: "EV_CH01_EXTRACTION_han_yeji_receipt",
    block: {
      block_id: "EV_CH01_EXTRACTION_han_yeji_admission",
      kind: "dialogue",
      speaker_id: "npc_han_yeji",
      speaker_label: "한예지",
      lines: [
        "수신이 확인된 이름과 구조가 승인된 이름은 다른 칸에 적을게요.",
        "이번에도 확인은 됐는데 승인은 보류된 사람이 있어요.",
      ],
    },
  },
];

const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan");
const applyMode = args.has("--apply");
const valueArg = (prefix) => argv.find((a) => a.startsWith(prefix))?.slice(prefix.length) ?? null;
const suppliedDigest = valueArg("--plan-digest=");
const suppliedAttempt = valueArg("--attempt-id=");
const allowed = (a) => ["--plan", "--apply", CONFIRM].includes(a) || ["--plan-digest=", "--attempt-id="].some((p) => a.startsWith(p));
for (const a of argv) if (!allowed(a)) throw new Error(`unknown_argument:${a}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required:--plan_or_--apply");
if (applyMode && (!args.has(CONFIRM) || !suppliedDigest || !suppliedAttempt)) throw new Error(`apply_requires:${CONFIRM},--plan-digest,--attempt-id`);
const attemptId = suppliedAttempt ?? "00000000T000000000Z-00000000";
if (applyMode && !/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);

const sha256 = (v) => createHash("sha256").update(v).digest("hex");
const prettyJson = (v) => Buffer.from(`${JSON.stringify(v, null, 2)}\n`);
const target = path.join(ROOT, TARGET);
const before = fs.readFileSync(target);
const beforeText = before.toString("utf8");
const beforeJson = JSON.parse(beforeText);

const failures = [];
const results = [];
let text = beforeText;

// 블록 안의 배열 범위를 대괄호 짝으로 찾는다. ch01.json은 2칸 들여쓴 JSON이라 한 줄이 아니다.
function findArray(source, anchorAt, key) {
  const keyAt = source.indexOf(`"${key}": [`, anchorAt);
  if (keyAt < 0) return { error: `${key}_key_missing` };
  const nextBlock = source.indexOf('"block_id":', anchorAt + 12);
  if (nextBlock >= 0 && nextBlock < keyAt) return { error: `${key}_out_of_block` };
  const openAt = source.indexOf("[", keyAt);
  let depth = 0, closeAt = -1;
  for (let i = openAt; i < source.length; i += 1) {
    const c = source[i];
    if (c === '"') { i += 1; while (i < source.length && !(source[i] === '"' && source[i - 1] !== "\\")) i += 1; continue; }
    if (c === "[") depth += 1;
    else if (c === "]") { depth -= 1; if (depth === 0) { closeAt = i; break; } }
  }
  if (closeAt < 0) return { error: `${key}_unbalanced` };
  return { keyAt, openAt, closeAt };
}

const MAX_NOSPACE_NARRATION = 60;   // VOICE-4
const MAX_NOSPACE_DIALOGUE = 40;    // VOICE-2-1

for (const row of NARRATION) {
  // 기존 줄은 이미 검사기를 통과한 상태이므로 새로 덧붙이는 줄만 본다.
  // (원본 첫 줄 "재가 쌓인 입구에 두 길이 남아 있다."는 15자로 하한 아래이지만 기존 통과분이다.)
  for (const line of row.after.slice(row.before.length)) {
    const n = [...line.replace(/\s/gu, "")].length;
    if (n > MAX_NOSPACE_NARRATION) failures.push(`${row.block_id}:over_${MAX_NOSPACE_NARRATION}:${n}`);
    if (n < 20) failures.push(`${row.block_id}:under_20:${n}`);
    if (/\d/u.test(line)) failures.push(`${row.block_id}:digits`);
  }
  const anchor = `"block_id": ${JSON.stringify(row.block_id)}`;
  const at = text.indexOf(anchor);
  if (at < 0) { failures.push(`${row.block_id}:anchor_missing`); continue; }
  if (text.indexOf(anchor, at + anchor.length) >= 0) { failures.push(`${row.block_id}:anchor_not_unique`); continue; }
  const found = findArray(text, at, "lines");
  if (found.error) { failures.push(`${row.block_id}:${found.error}`); continue; }
  const slice = text.slice(found.openAt, found.closeAt + 1);
  if (JSON.stringify(JSON.parse(slice)) !== JSON.stringify(row.before)) { failures.push(`${row.block_id}:before_mismatch`); continue; }
  const lineStart = text.lastIndexOf(NL, found.keyAt) + 1;
  const outerIndent = text.slice(lineStart, found.keyAt);
  const innerIndent = `${outerIndent}  `;
  const body = row.after.map((l) => `${innerIndent}${JSON.stringify(l)}`).join(`,${NL}`);
  text = text.slice(0, found.openAt) + `[${NL}${body}${NL}${outerIndent}]` + text.slice(found.closeAt + 1);
  results.push({ kind: "narration_append", block_id: row.block_id, before_lines: row.before.length, after_lines: row.after.length });
}

for (const row of DIALOGUE) {
  for (const line of row.block.lines) {
    const n = [...line.replace(/\s/gu, "")].length;
    if (n > MAX_NOSPACE_DIALOGUE) failures.push(`${row.block.block_id}:over_${MAX_NOSPACE_DIALOGUE}:${n}`);
    if (/\d/u.test(line)) failures.push(`${row.block.block_id}:digits`);
  }
  if (row.block.lines.length > 2) failures.push(`${row.block.block_id}:too_many_lines`);
  if (beforeText.includes(`"block_id": ${JSON.stringify(row.block.block_id)}`)) { failures.push(`${row.block.block_id}:already_exists`); continue; }
  const anchor = `"block_id": ${JSON.stringify(row.after_block_id)}`;
  const at = text.indexOf(anchor);
  if (at < 0) { failures.push(`${row.after_block_id}:anchor_missing`); continue; }
  // 대상 블록 객체의 끝(중괄호 짝)을 찾아 그 뒤에 새 블록을 넣는다
  const objStart = text.lastIndexOf("{", at);
  let depth = 0, objEnd = -1;
  for (let i = objStart; i < text.length; i += 1) {
    const c = text[i];
    if (c === '"') { i += 1; while (i < text.length && !(text[i] === '"' && text[i - 1] !== "\\")) i += 1; continue; }
    if (c === "{") depth += 1;
    else if (c === "}") { depth -= 1; if (depth === 0) { objEnd = i; break; } }
  }
  if (objEnd < 0) { failures.push(`${row.after_block_id}:object_unbalanced`); continue; }
  const lineStart = text.lastIndexOf(NL, objStart) + 1;
  const indent = text.slice(lineStart, objStart);
  const rendered = JSON.stringify(row.block, null, 2).split(NL).map((l, i) => (i === 0 ? l : `${indent}${l}`)).join(NL);
  text = text.slice(0, objEnd + 1) + `,${NL}${indent}${rendered}` + text.slice(objEnd + 1);
  results.push({ kind: "dialogue_insert", block_id: row.block.block_id, speaker_id: row.block.speaker_id, lines: row.block.lines.length });
}

const afterBytes = Buffer.from(text, "utf8");
let afterJson = null;
try { afterJson = JSON.parse(text); } catch { failures.push("after_not_json"); }
if (afterJson) {
  // 선택지·효과·조건은 하나도 움직이면 안 된다
  const choiceProjection = (json) => sha256(JSON.stringify((json.events ?? []).map((e) => (e.choices ?? []).map((c) => [c.choice_id, c.effects, c.conditions, c.next_event_id, c.preview]))));
  if (choiceProjection(beforeJson) !== choiceProjection(afterJson)) failures.push("choice_projection_changed");
  // 이벤트 수 불변
  if ((beforeJson.events ?? []).length !== (afterJson.events ?? []).length) failures.push("event_count_changed");
  // 대사 블록은 정확히 DIALOGUE.length 만큼만 늘어야 한다
  const countDialogue = (json) => (json.events ?? []).flatMap((e) => e.text?.scene_blocks ?? []).filter((b) => b.kind === "dialogue").length;
  const delta = countDialogue(afterJson) - countDialogue(beforeJson);
  if (delta !== DIALOGUE.length) failures.push(`dialogue_block_delta:${delta}`);
  // 새 블록이 실제로 그 이벤트 안에 들어갔는지
  for (const row of DIALOGUE) {
    const host = (afterJson.events ?? []).find((e) => (e.text?.scene_blocks ?? []).some((b) => b.block_id === row.after_block_id));
    const ids = (host?.text?.scene_blocks ?? []).map((b) => b.block_id);
    const a = ids.indexOf(row.after_block_id), b = ids.indexOf(row.block.block_id);
    if (b !== a + 1) failures.push(`${row.block.block_id}:not_placed_after_anchor`);
  }
}

const planContract = { approval: APPROVAL, target: TARGET, before_sha256: sha256(before), after_sha256: sha256(afterBytes), rows: results };
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_ch01_worldfact_blocks.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.length}:${failures.slice(0, 3).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files", path.dirname(TARGET)), { recursive: true });
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.copyFileSync(target, backupPath);
  if (!fs.readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
  const prechange = prettyJson({ schema: "donggrol.p1_ch01_worldfact_blocks_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: TARGET, backup: backupPath, bytes: before.length, sha256: sha256(before) }] });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechange);
  if (!fs.readFileSync(prechangePath).equals(prechange)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(target).equals(before)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${target}.worldfact-${attemptId}.tmp`;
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
