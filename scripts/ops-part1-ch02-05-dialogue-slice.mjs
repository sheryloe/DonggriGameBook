#!/usr/bin/env node
// 7단계 — CH02~CH05 재작성 8줄 · 신규 16줄 (APR-DGB-QUEST-006).
//
// 규칙(P1_QUEST_REDESIGN_PLAN.md 원칙 6): 대사는 늘리기 전에 고친다. 각 줄은 요구 변경·사실 반박·관계 변화 중 하나를 한다.
// 재작성은 윤해인의 「선택지 장단점 해설」 4블록(8줄)을 「입장 + 그 뒤의 사실」로 바꾼다. 신규 8블록(16줄)은 장별 질문이
// 바뀌는 지점에만 놓는다. 선택지·효과·조건·이벤트 수는 하나도 움직이지 않는다(투영 해시로 검증).
//
//   node scripts/ops-part1-ch02-05-dialogue-slice.mjs --plan
//   node scripts/ops-part1-ch02-05-dialogue-slice.mjs --apply --confirm-part1-ch02-05-dialogue-slice --plan-digest=<sha256> --attempt-id=<id>

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-QUEST-006";
const CONFIRM = "--confirm-part1-ch02-05-dialogue-slice";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-08\p1-ch02-05-dialogue-slice`;
const NL = String.fromCharCode(10);
const FILES = { CH02: "private/content/data/chapters/ch02.json", CH03: "private/content/data/chapters/ch03.json", CH04: "private/content/data/chapters/ch04.json", CH05: "private/content/data/chapters/ch05.json" };

// 재작성 — 윤해인 해설 → 입장 + 사실. 효과는 그대로이고 행동 주체는 플레이어다.
const REWRITES = [
  { chapter: "CH02", block_id: "EV_CH02_MARKET_SWEEP_lit_dialogue",
    before: ["창고부터 가면 보급은 건져.", "천막부터 가면 사람들이 우리가 누구 편인지 먼저 보게 돼."],
    after: ["천막 사람들 대부분은 검역 도장이 없어서 여기 남은 거야.", "나는 종이 없는 쪽부터 보고 싶어. 창고는 그다음이야."] },
  { chapter: "CH04", block_id: "EV_CH04_ROUTE_SELECTION_lit_dialogue",
    before: ["철로는 늦어도 예측할 수 있어.", "배송 터널은 빠르지만 오염 4를 몸으로 받아야 해."],
    after: ["배송 터널은 검역 없이 뚫린 길이야. 그래서 빠르고 그래서 오염됐어.", "나는 철로로 가고 싶어. 인계장 장부에 누가 실려 갔는지 남아 있을 거야."] },
  { chapter: "CH05", block_id: "EV_CH05_COOLING_ROUTE_lit_dialogue",
    before: ["안정화하면 젤을 챙길 수 있어.", "우회하면 빠르지만 소음 3이 센터 아래까지 내려갈 거야."],
    after: ["이 냉각관은 격리실 쪽까지 이어져 있어. 우회로를 열면 그쪽이 먼저 더워져.", "나는 시간을 쓰더라도 안정화하고 싶어. 젤은 덤이야."] },
  { chapter: "CH05", block_id: "EV_CH05_DATA_ACCESS_lit_dialogue",
    before: ["데이터는 챙길 수 있어. 문제는 누가 지금 보게 하느냐야.", "숨기면 조용하고, 모두에게 보내면 소음 7을 각오해야 해."],
    after: ["이 파형은 구조 방송이 아니야. 누굴 들일지 거르는 인증선이야.", "나는 규칙은 내보내고 사람 위치는 지우고 싶어. 그게 기록국이 할 일이야."] },
];

// 신규 — 장별 질문이 바뀌는 지점. (역할: 요구 변경 / 사실 반박 / 관계 변화)
const INSERTS = [
  { chapter: "CH02", after_block_id: "EV_CH02_PIER_BARGAIN_lit_dialogue", role: "관계 변화",
    block: { block_id: "EV_CH02_PIER_BARGAIN_seo_stake", kind: "dialogue", speaker_id: "npc_seo_jinseo", speaker_label: "서진서",
      lines: ["도장 없는 배는 원래 안 태워. 너희를 태우면 내가 그 값을 대신 적는 거야.", "그러니 육로로 가도 원망은 안 해. 다만 내 장부엔 안 남을 뿐이야."] } },
  { chapter: "CH02", after_block_id: "EV_CH02_SLUICE_BOSS_lit_dialogue", role: "요구 변경",
    block: { block_id: "EV_CH02_SLUICE_BOSS_yoon_count", kind: "dialogue", speaker_id: "npc_yoon_haein", speaker_label: "윤해인",
      lines: ["문을 열면 뒤쪽 천막 사람들 물이 먼저 빠져. 잠그면 우리가 먼저 나가고.", "나는 뒤쪽 사람 수를 세고 정하고 싶어. 싸움 끝나기 전에 세 줘."] } },
  { chapter: "CH03", after_block_id: "EV_CH03_UPPER_NEGOTIATION_lit_dialogue", role: "사실 반박",
    block: { block_id: "EV_CH03_UPPER_NEGOTIATION_ahn_rebuttal", kind: "dialogue", speaker_id: "npc_ahn_bogyeong", speaker_label: "안보경",
      lines: ["그 축전기, 만든 건 위층이 아니라 지하 정비반이야. 위층은 봉인 스티커만 붙였고.", "그러니 소유권 얘기는 접어. 오늘 누가 켜지느냐만 정해."] } },
  { chapter: "CH03", after_block_id: "EV_CH03_BOSS_GARDEN_lit_dialogue", role: "요구 변경",
    block: { block_id: "EV_CH03_BOSS_GARDEN_ahn_people", kind: "dialogue", speaker_id: "npc_ahn_bogyeong", speaker_label: "안보경",
      lines: ["렌즈는 위층 물건이 아니야. 저 정원에 심은 건 지하 사람들이고.", "사람부터 끌어내. 렌즈는 뿌리 밑에서 안 도망가."] } },
  { chapter: "CH04", after_block_id: "EV_CH04_COLD_ALLOC_lit_dialogue", role: "사실 반박",
    block: { block_id: "EV_CH04_COLD_ALLOC_han_rebuttal", kind: "dialogue", speaker_id: "npc_han_somyeong", speaker_label: "한소명",
      lines: ["기록국에 넘긴 약은 지난달에도 여기로 안 돌아왔어. 증명은 됐는데 약은 없었지.", "나는 기다리는 사람한테 먼저 주고 싶어. 종이는 그다음이야."] } },
  { chapter: "CH04", after_block_id: "EV_CH04_SECURITY_BADGES_lit_dialogue", role: "사실 제시(세계관 연속)",
    block: { block_id: "EV_CH04_SECURITY_BADGES_han_origin", kind: "dialogue", speaker_id: "npc_han_somyeong", speaker_label: "한소명",
      lines: ["위조 단말은 백도형 물건이야. 수로에서 끝났다던 그 사람 장치가 여기까지 와 있어.", "원본을 쓰면 느리지만, 저 단말로 찍은 배지는 미러센터가 출처를 읽어."] } },
  { chapter: "CH05", after_block_id: "EV_CH05_KIM_ARA_lit_dialogue", role: "관계 변화",
    block: { block_id: "EV_CH05_KIM_ARA_han_stand", kind: "dialogue", speaker_id: "npc_han_somyeong", speaker_label: "한소명",
      lines: ["약 상자를 뒤로 미룬 게 나야. 이번엔 사람을 뒤로 못 미뤄.", "데이터부터 가겠다면 내가 격리문 앞에 남을게. 그건 네가 정하는 게 아니야."] } },
  { chapter: "CH05", after_block_id: "EV_CH05_BOSS_LINES_lit_dialogue", role: "사실 제시(클라이맥스)",
    block: { block_id: "EV_CH05_BOSS_LINES_kim_origin", kind: "dialogue", speaker_id: "npc_kim_ara", speaker_label: "김아라",
      lines: ["저 코어가 독도 인증선을 쏘는 발신원이야. 구조 방송이 아니라 검역 인증선.", "나는 부수는 쪽이야. 나를 가둔 규칙이 저기서 나왔으니까. 그래도 결정은 네가 해."] } },
];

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
const MAX_NOSPACE_DIALOGUE = 40; // VOICE-2-1
const failures = [];
const results = [];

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
const lineIndent = (source, at) => { const s = source.lastIndexOf(NL, at) + 1; return source.slice(s, at).replace(/[^ \t]/gu, ""); };
const checkLine = (id, line) => {
  const n = [...line.replace(/\s/gu, "")].length;
  if (n > MAX_NOSPACE_DIALOGUE) failures.push(`${id}:over_${MAX_NOSPACE_DIALOGUE}:${n}`);
  if (/\d/u.test(line)) failures.push(`${id}:digits`);
  if (!/[.!?…]$/u.test(line.trim())) failures.push(`${id}:no_terminal_punct`);
};

const before = {}, texts = {}, beforeJson = {};
for (const [c, rel] of Object.entries(FILES)) { before[c] = fs.readFileSync(path.join(ROOT, rel)); texts[c] = before[c].toString("utf8"); beforeJson[c] = JSON.parse(texts[c]); }

for (const row of REWRITES) {
  for (const l of row.after) checkLine(row.block_id, l);
  if (row.after.length > 2) failures.push(`${row.block_id}:too_many_lines`);
  let text = texts[row.chapter];
  const anchor = `"block_id": ${JSON.stringify(row.block_id)}`;
  const at = text.indexOf(anchor);
  if (at < 0) { failures.push(`${row.block_id}:anchor_missing`); continue; }
  if (text.indexOf(anchor, at + anchor.length) >= 0) { failures.push(`${row.block_id}:anchor_not_unique`); continue; }
  const objEnd = matchClose(text, text.lastIndexOf("{", at), "{", "}");
  const needle = '"lines": [';
  const keyAt = text.indexOf(needle, at);
  if (keyAt < 0 || keyAt > objEnd) { failures.push(`${row.block_id}:lines_missing`); continue; }
  const openAt = keyAt + needle.length - 1;
  const closeAt = matchClose(text, openAt, "[", "]");
  const current = JSON.parse(text.slice(openAt, closeAt + 1));
  if (JSON.stringify(current) !== JSON.stringify(row.before)) { failures.push(`${row.block_id}:before_mismatch`); continue; }
  const outer = lineIndent(text, keyAt), inner = `${outer}  `;
  const body = row.after.map((l) => `${inner}${JSON.stringify(l)}`).join(`,${NL}`);
  texts[row.chapter] = text.slice(0, openAt) + `[${NL}${body}${NL}${outer}]` + text.slice(closeAt + 1);
  results.push({ kind: "rewrite", chapter: row.chapter, block_id: row.block_id, lines: row.after.length });
}

for (const row of INSERTS) {
  for (const l of row.block.lines) checkLine(row.block.block_id, l);
  if (row.block.lines.length > 2) failures.push(`${row.block.block_id}:too_many_lines`);
  let text = texts[row.chapter];
  if (texts[row.chapter].includes(`"block_id": ${JSON.stringify(row.block.block_id)}`)) { failures.push(`${row.block.block_id}:already_exists`); continue; }
  const anchor = `"block_id": ${JSON.stringify(row.after_block_id)}`;
  const at = text.indexOf(anchor);
  if (at < 0) { failures.push(`${row.after_block_id}:anchor_missing`); continue; }
  if (text.indexOf(anchor, at + anchor.length) >= 0) { failures.push(`${row.after_block_id}:anchor_not_unique`); continue; }
  const objStart = text.lastIndexOf("{", at);
  const objEnd = matchClose(text, objStart, "{", "}");
  if (objEnd < 0) { failures.push(`${row.after_block_id}:object_unbalanced`); continue; }
  const indent = lineIndent(text, objStart);
  const rendered = JSON.stringify(row.block, null, 2).split(NL).map((l, i) => (i === 0 ? l : `${indent}${l}`)).join(NL);
  texts[row.chapter] = text.slice(0, objEnd + 1) + `,${NL}${indent}${rendered}` + text.slice(objEnd + 1);
  results.push({ kind: "insert", chapter: row.chapter, block_id: row.block.block_id, speaker_id: row.block.speaker_id, role: row.role, lines: row.block.lines.length });
}

const afterBytes = {}, afterJson = {};
for (const c of Object.keys(FILES)) {
  afterBytes[c] = Buffer.from(texts[c], "utf8");
  try { afterJson[c] = JSON.parse(texts[c]); } catch { failures.push(`${c}:after_not_json`); }
}
const countLines = (j) => (j.events ?? []).flatMap((e) => e.text?.scene_blocks ?? []).filter((b) => b.kind === "dialogue").reduce((n, b) => n + (b.lines ?? []).length, 0);
const countBlocks = (j) => (j.events ?? []).flatMap((e) => e.text?.scene_blocks ?? []).filter((b) => b.kind === "dialogue").length;
const choiceProjection = (j) => sha256(JSON.stringify((j.events ?? []).map((e) => [e.event_id, e.event_type, e.conditions, (e.choices ?? []).map((c) => [c.choice_id, c.effects, c.conditions, c.next_event_id, c.preview, c.label, c.gain_label, c.cost_label, c.risk_label])])));
const perChapter = {};
if (!failures.length) {
  for (const c of Object.keys(FILES)) {
    const b = beforeJson[c], a = afterJson[c];
    if (choiceProjection(b) !== choiceProjection(a)) failures.push(`${c}:choice_projection_changed`);
    if (b.events.length !== a.events.length) failures.push(`${c}:event_count_changed`);
    const expectInserts = INSERTS.filter((r) => r.chapter === c).length;
    if (countBlocks(a) - countBlocks(b) !== expectInserts) failures.push(`${c}:dialogue_block_delta`);
    const expectLines = INSERTS.filter((r) => r.chapter === c).reduce((n, r) => n + r.block.lines.length, 0) + REWRITES.filter((r) => r.chapter === c).reduce((n, r) => n + r.after.length - r.before.length, 0);
    if (countLines(a) - countLines(b) !== expectLines) failures.push(`${c}:dialogue_line_delta:${countLines(a) - countLines(b)}!=${expectLines}`);
    for (const r of INSERTS.filter((x) => x.chapter === c)) {
      const host = a.events.find((e) => (e.text?.scene_blocks ?? []).some((bk) => bk.block_id === r.after_block_id));
      const ids = (host?.text?.scene_blocks ?? []).map((bk) => bk.block_id);
      if (ids.indexOf(r.block.block_id) !== ids.indexOf(r.after_block_id) + 1) failures.push(`${r.block.block_id}:not_placed_after_anchor`);
    }
    perChapter[c] = { lines_before: countLines(b), lines_after: countLines(a) };
  }
}

const planContract = { approval: APPROVAL, files: Object.fromEntries(Object.entries(FILES).map(([c, rel]) => [c, { relative: rel, before_sha256: sha256(before[c]), after_sha256: sha256(afterBytes[c]) }])), rewrites: REWRITES.length, inserts: INSERTS.length, per_chapter: perChapter, rows: results };
const planDigest = sha256(Buffer.from(JSON.stringify(planContract)));
if (applyMode && suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}:${suppliedDigest}`);
const report = { schema: "donggrol.p1_ch02_05_dialogue_slice.v1", mode: planMode ? "plan" : "apply", status: planMode ? (failures.length ? "plan-rejected" : "planned") : "prebackup", plan_digest: planDigest, attempt_id: attemptId, ...planContract, simulation: { failures }, writes_performed: false, recovery: null };
if (failures.length && applyMode) throw new Error(`plan_rejected:${failures.slice(0, 6).join(" ")}`);

if (applyMode && !failures.length) {
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_attempt_exists:${backupDir}`);
  const filesMeta = [];
  for (const [c, rel] of Object.entries(FILES)) {
    const backupPath = path.join(backupDir, "files", rel);
    fs.mkdirSync(path.dirname(backupPath), { recursive: true });
    fs.copyFileSync(path.join(ROOT, rel), backupPath);
    if (!fs.readFileSync(backupPath).equals(before[c])) throw new Error(`backup_readback_mismatch:${rel}`);
    filesMeta.push({ relative: rel, backup: backupPath, bytes: before[c].length, sha256: sha256(before[c]) });
  }
  const prechange = prettyJson({ schema: "donggrol.p1_ch02_05_dialogue_slice_backup.v1", approval: APPROVAL, attempt_id: attemptId, created_at_utc: new Date().toISOString(), plan_digest: planDigest, files: filesMeta });
  const prechangePath = path.join(backupDir, "prechange-manifest.json");
  fs.writeFileSync(prechangePath, prechange);
  if (!fs.readFileSync(prechangePath).equals(prechange)) throw new Error("manifest_readback_mismatch");
  for (const [c, rel] of Object.entries(FILES)) if (!fs.readFileSync(path.join(ROOT, rel)).equals(before[c])) throw new Error(`target_cas_drift_after_backup:${rel}`);
  for (const [c, rel] of Object.entries(FILES)) {
    const target = path.join(ROOT, rel);
    const temporary = `${target}.slice7-${attemptId}.tmp`;
    fs.writeFileSync(temporary, afterBytes[c]);
    if (!fs.readFileSync(temporary).equals(afterBytes[c])) throw new Error(`temporary_readback_mismatch:${rel}`);
    fs.renameSync(temporary, target);
    if (!fs.readFileSync(target).equals(afterBytes[c])) throw new Error(`target_readback_mismatch:${rel}:recover_from=${backupDir}`);
  }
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
