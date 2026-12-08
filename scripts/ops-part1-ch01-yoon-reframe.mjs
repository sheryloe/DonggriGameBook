#!/usr/bin/env node
// CH01 윤해인 대사 재구성 (APR-DGB-QUEST-001).
//
// 현재 윤해인의 CH01 19줄 중 8줄은 선택지의 장단점을 그대로 읽어 준다. 그 정보는 선택지 미리보기가
// 이미 제공하므로 중복이고, 그 결과 윤해인은 인물이 아니라 설명 장치가 된다. 8줄을 「입장 + 그 입장을
// 만든 사실」로 바꾼다. 총량과 로직은 변하지 않는다.
//
//   node scripts/ops-part1-ch01-yoon-reframe.mjs --plan
//   node scripts/ops-part1-ch01-yoon-reframe.mjs --apply --confirm-part1-ch01-yoon-reframe \
//        --plan-digest=<sha256> --attempt-id=<YYYYMMDDTHHMMSSmmmZ-xxxxxxxx>
//
// 계약: ch01.json은 재직렬화가 바이트 불안정하므로 텍스트 스플라이스로 편집한다. 블록 앵커의 유일성을
// 확인하고, 적용 후 deep-diff가 지정한 lines 포인터만 움직였는지 검증한다. 실패 시 자동 재시도 없음.

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-QUEST-001";
const CONFIRM = "--confirm-part1-ch01-yoon-reframe";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-07\p1-ch01-yoon-reframe`;
const TARGET = "private/content/data/chapters/ch01.json";
const MAX_NOSPACE = 40;   // VOICE-2-1
const MAX_LINES = 2;      // VOICE-2-1

// block_id -> 새 lines. 화자는 전부 npc_yoon_haein.
const ROWS = [
  {
    block_id: "EV_CH01_APPROACH_lit_dialogue",
    before: ["조용히 가면 흔적을 더 볼 수 있어.", "정면을 뚫으면 빠르지만 네 탄과 우리 위치를 같이 내줘야 해."],
    after: ["누가 이 신호를 남겼는지부터 알고 싶어.", "먼지가 가라앉은 자리에 그 사람 흔적이 남아 있을 거야."],
  },
  {
    block_id: "EV_CH01_ARCHIVE_DECISION_lit_dialogue",
    before: ["들어가면 오염을 피할 수 없어.", "그래도 저 기록을 놓치면 누가 구조 신호를 지웠는지 영영 모르게 돼."],
    after: ["누가 구조 신호를 지웠는지 확인해야 해.", "오염을 감수하더라도 나는 저 기록을 건지고 싶어."],
  },
  {
    block_id: "EV_CH01_WRITER_RESCUE_lit_dialogue",
    before: ["업으면 이동이 느려져.", "그래도 여기 두고 가면 그 사람이 쓴 이름도 같이 사라져."],
    after: ["저 사람이 대조한 누락 명단은 증언자가 없으면 종이야.", "나는 이름을 쓴 사람까지 데려가고 싶어."],
  },
  {
    block_id: "EV_CH01_ROOFTOP_SIGNAL_lit_dialogue",
    before: ["계속 보내면 구조선은 우리를 찾아.", "대신 저 아래 있는 것들도 똑같이 이 위치를 듣게 돼."],
    after: ["저들이 못 들어서 안 오는 게 아니야.", "수신은 확인됐는데 인정은 안 된 이름이 있어. 나는 그걸 확인하고 싶어."],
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

for (const row of ROWS) {
  // 새 문안 자체 검사
  if (row.after.length > MAX_LINES) failures.push(`${row.block_id}:too_many_lines:${row.after.length}`);
  for (const [i, line] of row.after.entries()) {
    const n = [...line.replace(/\s/gu, "")].length;
    if (n > MAX_NOSPACE) failures.push(`${row.block_id}:L${i + 1}:over_${MAX_NOSPACE}:${n}`);
    if (!line.trim() || /\s{2,}/u.test(line) || line !== line.trim()) failures.push(`${row.block_id}:L${i + 1}:whitespace`);
    if (/\d/u.test(line)) failures.push(`${row.block_id}:L${i + 1}:digits_in_dialogue`);
  }

  // 원본 대조
  const block = (beforeJson.events ?? []).flatMap((e) => (e.text?.scene_blocks ?? [])).find((b) => b.block_id === row.block_id);
  if (!block) { failures.push(`${row.block_id}:block_missing`); continue; }
  if (block.speaker_id !== "npc_yoon_haein") failures.push(`${row.block_id}:unexpected_speaker:${block.speaker_id}`);
  if (JSON.stringify(block.lines) !== JSON.stringify(row.before)) failures.push(`${row.block_id}:before_mismatch`);

  // 텍스트 스플라이스: block_id 앵커 뒤 첫 "lines" 배열을 교체한다
  const anchor = `"block_id": ${JSON.stringify(row.block_id)}`;
  const at = text.indexOf(anchor);
  if (at < 0) { failures.push(`${row.block_id}:anchor_missing`); continue; }
  if (text.indexOf(anchor, at + anchor.length) >= 0) { failures.push(`${row.block_id}:anchor_not_unique`); continue; }
  // ch01.json은 2칸 들여쓴 JSON이라 배열이 한 줄이 아니다. 블록 안의 "lines": [ ... ] 범위를
  // 대괄호 짝으로 찾아 통째로 교체하고, 원본 들여쓰기 폭을 그대로 재현한다.
  const linesKeyAt = text.indexOf('"lines": [', at);
  if (linesKeyAt < 0) { failures.push(`${row.block_id}:lines_key_missing`); continue; }
  const nextBlock = text.indexOf('"block_id":', at + anchor.length);
  if (nextBlock >= 0 && nextBlock < linesKeyAt) { failures.push(`${row.block_id}:lines_out_of_block`); continue; }
  const openAt = text.indexOf("[", linesKeyAt);
  let depth = 0, closeAt = -1;
  for (let i = openAt; i < text.length; i += 1) {
    const c = text[i];
    if (c === '"') { i += 1; while (i < text.length && !(text[i] === '"' && text[i - 1] !== "\\")) i += 1; continue; }
    if (c === "[") depth += 1;
    else if (c === "]") { depth -= 1; if (depth === 0) { closeAt = i; break; } }
  }
  if (closeAt < 0) { failures.push(`${row.block_id}:lines_unbalanced`); continue; }
  const slice = text.slice(openAt, closeAt + 1);
  let parsed = null;
  try { parsed = JSON.parse(slice); } catch { failures.push(`${row.block_id}:lines_unparsable`); continue; }
  if (JSON.stringify(parsed) !== JSON.stringify(row.before)) { failures.push(`${row.block_id}:lines_before_mismatch`); continue; }
  const NL = String.fromCharCode(10);
  const lineStart = text.lastIndexOf(NL, linesKeyAt) + 1;
  const outerIndent = text.slice(lineStart, linesKeyAt);
  const innerIndent = `${outerIndent}  `;
  const body = row.after.map((l) => `${innerIndent}${JSON.stringify(l)}`).join(`,${NL}`);
  const replacement = `[${NL}${body}${NL}${outerIndent}]`;
  text = text.slice(0, openAt) + replacement + text.slice(closeAt + 1);
  results.push({ block_id: row.block_id, before_sha256: sha256(slice), after_sha256: sha256(replacement), lines: row.after.length });
}

// 적용 후 구조 검증: 지정한 lines 포인터만 움직였는가
const afterBytes = Buffer.from(text, "utf8");
let afterJson = null;
try { afterJson = JSON.parse(text); } catch { failures.push("after_not_json"); }
if (afterJson) {
  const diffs = [];
  const walk = (a, b, p) => {
    if (typeof a !== typeof b || Array.isArray(a) !== Array.isArray(b)) { diffs.push(p); return; }
    if (Array.isArray(a)) { if (a.length !== b.length) { diffs.push(p); return; } a.forEach((v, i) => walk(v, b[i], `${p}/${i}`)); return; }
    if (a && typeof a === "object") { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], `${p}/${k}`); return; }
    if (a !== b) diffs.push(p);
  };
  walk(beforeJson, afterJson, "");
  const changedBlocks = new Set(ROWS.map((r) => r.block_id));
  for (const pointer of diffs) {
    const m = pointer.match(/^\/events\/(\d+)\/text\/scene_blocks\/(\d+)\/lines\/(\d+)$/u);
    if (!m) { failures.push(`unexpected_diff:${pointer}`); continue; }
    const block = afterJson.events[Number(m[1])].text.scene_blocks[Number(m[2])];
    if (!changedBlocks.has(block.block_id)) failures.push(`diff_outside_targets:${block.block_id}`);
  }
  // 선택지·효과는 하나도 움직이면 안 된다
  const choiceProjection = (json) => sha256(JSON.stringify((json.events ?? []).map((e) => (e.choices ?? []).map((c) => [c.choice_id, c.effects, c.conditions, c.next_event_id, c.preview]))));
  if (choiceProjection(beforeJson) !== choiceProjection(afterJson)) failures.push("choice_projection_changed");
}

const planContract = { approval: APPROVAL, target: TARGET, before_sha256: sha256(before), after_sha256: sha256(afterBytes), rows: results };
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_ch01_yoon_reframe.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.length}:${failures.slice(0, 3).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  fs.mkdirSync(path.join(backupDir, "files", path.dirname(TARGET)), { recursive: true });
  const backupPath = path.join(backupDir, "files", TARGET);
  fs.copyFileSync(target, backupPath);
  if (!fs.readFileSync(backupPath).equals(before)) throw new Error("backup_readback_mismatch");
  const prechange = prettyJson({ schema: "donggrol.p1_ch01_yoon_reframe_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: [{ relative: TARGET, backup: backupPath, bytes: before.length, sha256: sha256(before) }] });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechange);
  if (!fs.readFileSync(prechangePath).equals(prechange)) throw new Error("manifest_readback_mismatch");
  if (!fs.readFileSync(target).equals(before)) throw new Error("target_cas_drift_after_backup");
  const temporary = `${target}.yoon-${attemptId}.tmp`;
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
