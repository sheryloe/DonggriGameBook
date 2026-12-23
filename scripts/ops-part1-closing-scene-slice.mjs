#!/usr/bin/env node
// P1 ending closing-scene expansion (APR-DGB-REM-004, USER-20260906-P1-REMAINDER-001).
// Each of the five endings keeps its 4 closing lines (human_cost, 2 surviving_relationship, carry_question — the
// closing-scene gate fixes that shape) but every line grows from one sentence to two. Exact-string replacement inside
// the ending rule's scope of ch05.json, same fail-closed write contract as the other slice helpers.
//
//   node scripts/ops-part1-closing-scene-slice.mjs --plan  --attempt-id=<id> --frozen-at-utc=<iso>
//   node scripts/ops-part1-closing-scene-slice.mjs --apply --attempt-id=<id> --frozen-at-utc=<iso> \
//        --confirm-part1-closing-scene-slice --plan-digest=<sha256>

import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const APPROVAL = "APR-DGB-REM-004";
const CONFIRM = "--confirm-part1-closing-scene-slice";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-09-06\p1-remainder-closing-scene`;
const TARGET = "private/content/data/chapters/ch05.json";

// Round 2 (same approval): the closing-scene gate requires carry_question to end with "?", so the added sentence
// moves in front of the original question. Round-1 rows below stay as the record of the first application.
const ROUND2_ROWS = [
  ["P1_END_MIRROR_WITNESS", "carry_question", "하항에서 이 증언을 누구에게 맡겨야 기록이 다시 선별 명단으로 변하지 않고, 그 이름들을 끝까지 지킬 수 있을까? 맡길 사람을 고르는 일이 이미 다음 선별의 시작일지도 모른다.", "맡길 사람을 고르는 일이 이미 다음 선별의 시작일지도 모른다. 하항에서 이 증언을 누구에게 맡겨야 기록이 다시 선별 명단으로 변하지 않고, 그 이름들을 끝까지 지킬 수 있을까?"],
  ["P1_END_SIGNAL_KEEPERS", "carry_question", "하항의 제한된 통로 앞에서 누가 이 열쇠를 맡고, 언제 잠금을 풀어야 더 적은 이름이 지워질까? 열쇠를 든 손이 바뀔 때마다 지워지는 이름의 순서도 바뀔 것이다.", "열쇠를 든 손이 바뀔 때마다 지워지는 이름의 순서도 바뀔 것이다. 하항의 제한된 통로 앞에서 누가 이 열쇠를 맡고, 언제 잠금을 풀어야 더 적은 이름이 지워질까?"],
  ["P1_END_SMUGGLER_TIDE", "carry_question", "하항에서 위조 통행권의 빚을 누구에게 갚고, 비공식 통로가 닫히기 전에 거래를 증언 가능한 약속으로 바꿀 수 있을까? 갚지 못한 빚은 다음 도시에서 이자를 붙여 돌아온다.", "갚지 못한 빚은 다음 도시에서 이자를 붙여 돌아온다. 하항에서 위조 통행권의 빚을 누구에게 갚고, 비공식 통로가 닫히기 전에 거래를 증언 가능한 약속으로 바꿀 수 있을까?"],
  ["P1_END_CONTROLLED_PASSAGE", "carry_question", "하항에서도 통제를 유지해야 한다면, 누가 명단의 기준을 검증하고 누락된 이름에 책임질 것인가? 기준을 세운 사람이 검증까지 맡는 순간 누락은 제도가 된다.", "기준을 세운 사람이 검증까지 맡는 순간 누락은 제도가 된다. 하항에서도 통제를 유지해야 한다면, 누가 명단의 기준을 검증하고 누락된 이름에 책임질 것인가?"],
  ["P1_END_ASHEN_ESCAPE", "carry_question", "하항에서 이 탈출의 공백과 상처를 어떻게 증언해야 소문으로 버려지지 않고 다시 구조의 근거가 될 수 있을까? 증언할 사람보다 증언을 들어줄 사람이 먼저 필요할지도 모른다.", "증언할 사람보다 증언을 들어줄 사람이 먼저 필요할지도 모른다. 하항에서 이 탈출의 공백과 상처를 어떻게 증언해야 소문으로 버려지지 않고 다시 구조의 근거가 될 수 있을까?"],
];
const ROUND1_ROWS = [
  ["P1_END_MIRROR_WITNESS", "human_cost", "숨은 기록과 증거를 끝까지 들고 나온 대가로, 우회 회선에 남은 흔적은 일행의 위치와 증언자들의 안전을 함께 위협하게 됐다.", "숨은 기록과 증거를 끝까지 들고 나온 대가로, 우회 회선에 남은 흔적은 일행의 위치와 증언자들의 안전을 함께 위협하게 됐다. 누가 그 흔적을 따라올지는 아직 아무도 모른다."],
  ["P1_END_MIRROR_WITNESS", "surviving_relationship[0]", "김아라는 자신을 구한 서지훈 곁에서 더는 설계자의 언어 뒤에 숨지 않고, 회수된 이름들이 실제 사람에게 돌아가도록 증언하겠다고 약속한다.", "김아라는 자신을 구한 서지훈 곁에서 더는 설계자의 언어 뒤에 숨지 않고, 회수된 이름들이 실제 사람에게 돌아가도록 증언하겠다고 약속한다. 약속은 낮은 목소리였지만 한 번도 흔들리지 않았다."],
  ["P1_END_MIRROR_WITNESS", "surviving_relationship[1]", "두 사람 사이에는 구조자와 구조 대상이 아니라, 같은 기록에 책임을 지는 불편한 동맹이 남았다.", "두 사람 사이에는 구조자와 구조 대상이 아니라, 같은 기록에 책임을 지는 불편한 동맹이 남았다. 서로의 이름을 부를 때마다 그 책임이 먼저 따라온다."],
  ["P1_END_MIRROR_WITNESS", "carry_question", "하항에서 이 증언을 누구에게 맡겨야 기록이 다시 선별 명단으로 변하지 않고, 그 이름들을 끝까지 지킬 수 있을까?", "하항에서 이 증언을 누구에게 맡겨야 기록이 다시 선별 명단으로 변하지 않고, 그 이름들을 끝까지 지킬 수 있을까? 맡길 사람을 고르는 일이 이미 다음 선별의 시작일지도 모른다."],
  ["P1_END_SIGNAL_KEEPERS", "human_cost", "기록과 사람을 함께 살렸지만, 선별 회선을 잠근 순간 회선 밖의 구조 요청에는 즉시 답할 수 없다는 대가도 떠안았다.", "기록과 사람을 함께 살렸지만, 선별 회선을 잠근 순간 회선 밖의 구조 요청에는 즉시 답할 수 없다는 대가도 떠안았다. 잠긴 회선 너머에서 끊긴 호출은 세지 못한 채 남았다."],
  ["P1_END_SIGNAL_KEEPERS", "surviving_relationship[0]", "김아라는 보존한 신호를 품고 서지훈 일행과 남하하며, 다시는 한 사람이 구조 순서를 혼자 정하게 두지 않겠다고 말한다.", "김아라는 보존한 신호를 품고 서지훈 일행과 남하하며, 다시는 한 사람이 구조 순서를 혼자 정하게 두지 않겠다고 말한다. 그 말을 들은 사람들은 대답 대신 열쇠의 위치를 확인했다."],
  ["P1_END_SIGNAL_KEEPERS", "surviving_relationship[1]", "살아남은 관계는 완전한 신뢰가 아니라, 회선의 열쇠를 서로 감시하며 나누어 드는 공동 책임에 가깝다.", "살아남은 관계는 완전한 신뢰가 아니라, 회선의 열쇠를 서로 감시하며 나누어 드는 공동 책임에 가깝다. 감시가 멈추는 순간 신뢰도 같이 멈춘다는 것을 모두가 안다."],
  ["P1_END_SIGNAL_KEEPERS", "carry_question", "하항의 제한된 통로 앞에서 누가 이 열쇠를 맡고, 언제 잠금을 풀어야 더 적은 이름이 지워질까?", "하항의 제한된 통로 앞에서 누가 이 열쇠를 맡고, 언제 잠금을 풀어야 더 적은 이름이 지워질까? 열쇠를 든 손이 바뀔 때마다 지워지는 이름의 순서도 바뀔 것이다."],
  ["P1_END_SMUGGLER_TIDE", "human_cost", "위조와 우회는 일행을 살렸지만, 공적인 증거 사슬과 공동체의 신뢰에는 되돌리기 어려운 흠집을 남겼다.", "위조와 우회는 일행을 살렸지만, 공적인 증거 사슬과 공동체의 신뢰에는 되돌리기 어려운 흠집을 남겼다. 살아남은 사람들의 이름은 이제 어느 명단에도 정식으로 적히지 않는다."],
  ["P1_END_SMUGGLER_TIDE", "surviving_relationship[0]", "정노아의 우회망과 맺은 관계는 호의가 아니라 서로의 약점과 빚을 기억하는 거래 동맹으로 이어진다.", "정노아의 우회망과 맺은 관계는 호의가 아니라 서로의 약점과 빚을 기억하는 거래 동맹으로 이어진다. 빚의 액수는 적히지 않았고, 그래서 더 오래 남는다."],
  ["P1_END_SMUGGLER_TIDE", "surviving_relationship[1]", "서지훈은 공식 명단 밖에서도 사람이 살아남을 수 있음을 확인했지만, 그 길이 또 다른 선별권이 될 수 있다는 불안을 떨치지 못한다.", "서지훈은 공식 명단 밖에서도 사람이 살아남을 수 있음을 확인했지만, 그 길이 또 다른 선별권이 될 수 있다는 불안을 떨치지 못한다. 문을 여는 손이 곧 문을 닫는 손이 될 수도 있었다."],
  ["P1_END_SMUGGLER_TIDE", "carry_question", "하항에서 위조 통행권의 빚을 누구에게 갚고, 비공식 통로가 닫히기 전에 거래를 증언 가능한 약속으로 바꿀 수 있을까?", "하항에서 위조 통행권의 빚을 누구에게 갚고, 비공식 통로가 닫히기 전에 거래를 증언 가능한 약속으로 바꿀 수 있을까? 갚지 못한 빚은 다음 도시에서 이자를 붙여 돌아온다."],
  ["P1_END_CONTROLLED_PASSAGE", "human_cost", "잠긴 회선과 정리된 명단은 대열을 살렸지만, 명단 밖에서 기다리던 사람들의 사정은 질서라는 말 아래 다시 밀려났다.", "잠긴 회선과 정리된 명단은 대열을 살렸지만, 명단 밖에서 기다리던 사람들의 사정은 질서라는 말 아래 다시 밀려났다. 밀려난 사정은 사라지지 않고 다음 검문선에서 기다린다."],
  ["P1_END_CONTROLLED_PASSAGE", "surviving_relationship[0]", "살아남은 동행들은 서지훈의 판단 덕분에 통로를 건넜으면서도, 다음에는 자신이 명단 밖에 설 수 있다는 사실을 알고 있다.", "살아남은 동행들은 서지훈의 판단 덕분에 통로를 건넜으면서도, 다음에는 자신이 명단 밖에 설 수 있다는 사실을 알고 있다. 감사와 경계가 같은 얼굴에 함께 떠 있었다."],
  ["P1_END_CONTROLLED_PASSAGE", "surviving_relationship[1]", "그들 사이에는 질서에 대한 안도와 선별 기준에 대한 불신이 동시에 남았다.", "그들 사이에는 질서에 대한 안도와 선별 기준에 대한 불신이 동시에 남았다. 기준을 묻는 사람이 없어질 때 질서는 가장 조용해진다."],
  ["P1_END_CONTROLLED_PASSAGE", "carry_question", "하항에서도 통제를 유지해야 한다면, 누가 명단의 기준을 검증하고 누락된 이름에 책임질 것인가?", "하항에서도 통제를 유지해야 한다면, 누가 명단의 기준을 검증하고 누락된 이름에 책임질 것인가? 기준을 세운 사람이 검증까지 맡는 순간 누락은 제도가 된다."],
  ["P1_END_ASHEN_ESCAPE", "human_cost", "급한 탈출 속에서 기록과 구조는 같은 무게로 지켜지지 못했고, 누가 남았으며 무엇을 놓쳤는지 확인할 시간조차 사라졌다.", "급한 탈출 속에서 기록과 구조는 같은 무게로 지켜지지 못했고, 누가 남았으며 무엇을 놓쳤는지 확인할 시간조차 사라졌다. 재 속에 남은 것은 이름이 아니라 빈칸이었다."],
  ["P1_END_ASHEN_ESCAPE", "surviving_relationship[0]", "남은 동행들은 서로의 이름과 마지막으로 들은 호출을 기억나는 순서대로 적으며, 적어도 서로를 잃어버린 숫자로 만들지는 않기로 한다.", "남은 동행들은 서로의 이름과 마지막으로 들은 호출을 기억나는 순서대로 적으며, 적어도 서로를 잃어버린 숫자로 만들지는 않기로 한다. 종이는 젖었고 글씨는 번졌지만 순서만은 지켰다."],
  ["P1_END_ASHEN_ESCAPE", "surviving_relationship[1]", "서지훈과 생존자들 사이에는 승리의 결속 대신, 확인하지 못한 사람들을 함께 기억해야 한다는 무거운 약속이 남았다.", "서지훈과 생존자들 사이에는 승리의 결속 대신, 확인하지 못한 사람들을 함께 기억해야 한다는 무거운 약속이 남았다. 약속을 지키는 방법은 아직 아무도 말하지 못했다."],
  ["P1_END_ASHEN_ESCAPE", "carry_question", "하항에서 이 탈출의 공백과 상처를 어떻게 증언해야 소문으로 버려지지 않고 다시 구조의 근거가 될 수 있을까?", "하항에서 이 탈출의 공백과 상처를 어떻게 증언해야 소문으로 버려지지 않고 다시 구조의 근거가 될 수 있을까? 증언할 사람보다 증언을 들어줄 사람이 먼저 필요할지도 모른다."],
];

const argv = process.argv.slice(2);
const args = new Set(argv);
const planMode = args.has("--plan"), applyMode = args.has("--apply"), confirmed = args.has(CONFIRM);
const valueArg = (prefix) => argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length) ?? null;
const suppliedDigest = valueArg("--plan-digest="), attemptId = valueArg("--attempt-id="), frozenAt = valueArg("--frozen-at-utc=");
const round = valueArg("--round=") ?? "1";
if (!["1", "2"].includes(round)) throw new Error(`unknown_round:${round}`);
const ROWS = round === "2" ? ROUND2_ROWS : ROUND1_ROWS;
for (const arg of argv) if (!["--plan", "--apply", CONFIRM].includes(arg) && !["--plan-digest=", "--attempt-id=", "--frozen-at-utc=", "--round="].some((p) => arg.startsWith(p))) throw new Error(`unknown_argument:${arg}`);
if (planMode === applyMode) throw new Error("exactly_one_mode_required");
if (confirmed && !applyMode) throw new Error("confirmation_without_apply");
if (!attemptId || !frozenAt) throw new Error("attempt_id_and_frozen_at_required");
if (!/^[0-9]{8}T[0-9]{9}Z-[0-9a-f]{8}$/u.test(attemptId)) throw new Error(`invalid_attempt_id:${attemptId}`);
if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u.test(frozenAt) || Date.parse(frozenAt) >= Date.now()) throw new Error(`invalid_frozen_at_utc:${frozenAt}`);
if (applyMode && (!confirmed || !suppliedDigest)) throw new Error(`apply_requires:${CONFIRM},--plan-digest`);

const sha256 = (v) => createHash("sha256").update(v).digest("hex");
const absolute = path.join(ROOT, TARGET);
const before = fs.readFileSync(absolute);
let text = before.toString("utf8");
if (text.charCodeAt(0) === 0xfeff || text.includes("\r\n")) throw new Error("encoding");
const beforeJson = JSON.parse(text);
const matrixStart = text.indexOf('"ending_matrix": [');
if (matrixStart < 0) throw new Error("ending_matrix_missing");

const rows = [];
for (const [endingId, field, oldText, newText] of ROWS) {
  const rule = beforeJson.ending_matrix.find((r) => r.ending_id === endingId);
  if (!rule) throw new Error(`ending_missing:${endingId}`);
  const current = field === "human_cost" ? rule.closing_scene.human_cost : field === "carry_question" ? rule.closing_scene.carry_question : rule.closing_scene.surviving_relationship[Number(field.match(/\[(\d)\]/u)[1])];
  if (current !== oldText) throw new Error(`old_text_drift:${endingId}:${field}`);
  if (newText === oldText || (round === "1" ? (newText.length <= oldText.length || !newText.startsWith(oldText.replace(/[.?]$/u, ""))) : (newText.length !== oldText.length + 0 && !newText.endsWith("?")))) throw new Error(`new_text_rule:${endingId}:${field}`);
  if (field === "carry_question" && !newText.trim().endsWith("?")) throw new Error(`carry_question_must_end_with_question:${endingId}`);
  if (/차문식|npc_cha_munsik|\d/u.test(newText)) throw new Error(`new_text_forbidden:${endingId}:${field}`);
  if (endingId === "P1_END_ASHEN_ESCAPE" && newText.includes("김아라")) throw new Error(`ashen_kim_ara:${field}`);
  const idAnchor = `"ending_id": ${JSON.stringify(endingId)}`;
  const idAt = text.indexOf(idAnchor, matrixStart);
  if (idAt < 0) throw new Error(`anchor:${endingId}`);
  const nextId = text.indexOf('"ending_id":', idAt + idAnchor.length);
  const scopeEnd = nextId < 0 ? text.length : nextId;
  const needle = JSON.stringify(oldText);
  const at = text.indexOf(needle, idAt);
  if (at < 0 || at >= scopeEnd) throw new Error(`needle_missing:${endingId}:${field}`);
  if (text.indexOf(needle, at + needle.length) >= 0 && text.indexOf(needle, at + needle.length) < scopeEnd) throw new Error(`needle_duplicate:${endingId}:${field}`);
  text = text.slice(0, at) + JSON.stringify(newText) + text.slice(at + needle.length);
  rows.push({ ending_id: endingId, field, old_sha256: sha256(oldText), new_text: newText });
}
const afterJson = JSON.parse(text);
const strip = (doc) => ({ ...doc, ending_matrix: doc.ending_matrix.map(({ closing_scene, ...rest }) => rest) });
if (JSON.stringify(strip(beforeJson)) !== JSON.stringify(strip(afterJson))) throw new Error("deep_diff_outside_closing_scene");
for (const rule of afterJson.ending_matrix) {
  const cs = rule.closing_scene;
  if (!Array.isArray(cs.surviving_relationship) || cs.surviving_relationship.length !== 2) throw new Error(`shape:${rule.ending_id}`);
  for (const line of [cs.human_cost, ...cs.surviving_relationship, cs.carry_question]) if ((line.match(/[.?!]/gu) || []).length < 2) throw new Error(`two_sentences:${rule.ending_id}`);
}
const after = Buffer.from(text, "utf8");
const plan = { schema: "donggrol.p1_closing_scene_slice_plan.v1", approval: APPROVAL, attempt_id: attemptId, frozen_at_utc: frozenAt, target: TARGET, before_sha256: sha256(before), before_bytes: before.length, after_sha256: sha256(after), after_bytes: after.length, rows };
const planDigest = sha256(JSON.stringify(plan));
if (planMode) { console.log(JSON.stringify({ ...plan, plan_digest: planDigest, status: "planned", writes: 0 }, null, 2)); process.exit(0); }
if (suppliedDigest !== planDigest) throw new Error(`plan_digest_mismatch:${planDigest}`);
const attemptDir = path.join(BACKUP_ROOT, attemptId);
if (fs.existsSync(attemptDir)) throw new Error(`attempt_dir_exists:${attemptDir}`);
const backup = path.join(attemptDir, "files", ...TARGET.split("/"));
fs.mkdirSync(path.dirname(backup), { recursive: true });
fs.copyFileSync(absolute, backup);
if (sha256(fs.readFileSync(backup)) !== plan.before_sha256) throw new Error("backup_readback_mismatch");
fs.writeFileSync(path.join(attemptDir, "prechange-manifest.json"), JSON.stringify({ schema: "donggrol.prechange_manifest.v1", approval: APPROVAL, attempt_id: attemptId, files: [{ relative: TARGET, bytes: before.length, sha256: plan.before_sha256, backup }] }, null, 2) + "\n");
if (sha256(fs.readFileSync(absolute)) !== plan.before_sha256) throw new Error("cas_mismatch");
const tmp = `${absolute}.${attemptId}.tmp`;
fs.writeFileSync(tmp, after);
if (sha256(fs.readFileSync(tmp)) !== plan.after_sha256) { fs.rmSync(tmp); throw new Error("tmp_readback_mismatch"); }
fs.renameSync(tmp, absolute);
const finalSha = sha256(fs.readFileSync(absolute));
const result = { schema: "donggrol.p1_closing_scene_slice_apply_result.v1", approval: APPROVAL, attempt_id: attemptId, plan_digest: planDigest, status: finalSha === plan.after_sha256 ? "committed-preverification" : "failed-closed", target: TARGET, before_sha256: plan.before_sha256, after_sha256: finalSha, rows: rows.length, backup_dir: attemptDir, applied_at_utc: new Date().toISOString() };
fs.writeFileSync(path.join(attemptDir, "apply-result.json"), JSON.stringify(result, null, 2) + "\n");
console.log(JSON.stringify(result, null, 2));
if (result.status !== "committed-preverification") process.exit(1);
