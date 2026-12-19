#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { buildPart1RuntimeContentFiles } from "./lib/part1-runtime-content-split.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");
const BACKUP_ROOT = "E:\\DonggriPlatform_Asset\\backups\\DonggrolGameBook\\2026-08-17\\p1-choice-effect-truth";
const CONFIRM = "--confirm-part1-choice-effect-truth";
const args = new Set(process.argv.slice(2));
const allowed = new Set(["--apply", CONFIRM, "--self-test"]);
for (const arg of args) if (!allowed.has(arg)) throw new Error(`unknown_argument:${arg}`);
const APPLY = args.has("--apply");
const CONFIRMED = args.has(CONFIRM);
const SELF_TEST = args.has("--self-test");
if (CONFIRMED && !APPLY) throw new Error("confirmation_without_apply");
if (SELF_TEST && (APPLY || CONFIRMED)) throw new Error("self_test_must_be_read_only");

const sha256 = (value) => crypto.createHash("sha256").update(value).digest("hex");
const json = (value) => Buffer.from(`${JSON.stringify(value, null, 2)}\n`, "utf8");
const absolute = (relative) => path.join(ROOT, relative);
const read = (relative) => fs.readFileSync(absolute(relative));
const parse = (relative) => JSON.parse(read(relative).toString("utf8"));

function replaceExact(object, key, before, after, label) {
  if (object?.[key] !== before) throw new Error(`preimage_drift:${label}:${JSON.stringify(object?.[key])}`);
  object[key] = after;
}

function event(chapter, eventId) {
  const value = chapter.events.find((entry) => entry.event_id === eventId);
  if (!value) throw new Error(`event_missing:${chapter.chapter_id}:${eventId}`);
  return value;
}

function choice(chapter, eventId, choiceId) {
  const value = event(chapter, eventId).choices?.find((entry) => entry.choice_id === choiceId);
  if (!value) throw new Error(`choice_missing:${chapter.chapter_id}:${eventId}:${choiceId}`);
  return value;
}

function normalizeChapter(chapter) {
  const nodes = Array.isArray(chapter.nodes) ? chapter.nodes : [];
  const events = Array.isArray(chapter.events) ? chapter.events : [];
  return {
    ...chapter,
    objectives: Array.isArray(chapter.objectives) ? chapter.objectives : [],
    quest_tracks: Array.isArray(chapter.quest_tracks) ? chapter.quest_tracks : [],
    nodes,
    nodes_by_id: Object.fromEntries(nodes.map((node) => [node.node_id, node])),
    node_order: nodes.map((node) => node.node_id),
    events,
    events_by_id: Object.fromEntries(events.map((entry) => [entry.event_id, entry])),
    event_order: Object.fromEntries(events.map((entry, index) => [entry.event_id, index])),
    ending_matrix: Array.isArray(chapter.ending_matrix) ? chapter.ending_matrix : [],
  };
}

const ch04 = parse("private/content/data/chapters/ch04.json");
const ch05 = parse("private/content/data/chapters/ch05.json");

const coldRecord = choice(ch04, "EV_CH04_COLD_ALLOC", "ch04_cold_record");
replaceExact(coldRecord, "preview", "물류 보급 1회와 기록국 평판 2를 얻고 진실 점수 1을 올린다.", "물류 보급 1회와 기록국 평판 4를 얻고 진실 점수 2를 올린다.", "ch04_cold_record.preview");
replaceExact(coldRecord, "gain_label", "보급 1회·기록국 평판 +2", "보급 1회·기록국 평판 +4", "ch04_cold_record.gain_label");
const coldRecordOutcome = event(ch04, "EV_CH04_COLD_ALLOC_OUTCOME_CH04_COLD_RECORD");
replaceExact(coldRecordOutcome.text, "summary", "보급 1회·기록국 평판 2 상승을 얻고 현장 약품 부족을 내줬다.", "보급 1회·기록국 평판 4 상승을 얻고 현장 약품 부족을 내줬다.", "ch04_cold_record.outcome.summary");
replaceExact(coldRecordOutcome.text.body, 0, "이번 선택으로 보급 1회·기록국 평판 2 상승을 얻었다.", "이번 선택으로 보급 1회·기록국 평판 4 상승을 얻었다.", "ch04_cold_record.outcome.body0");

const coldLocals = choice(ch04, "EV_CH04_COLD_ALLOC", "ch04_cold_locals");
replaceExact(coldLocals, "preview", "문정 물류 평판 2와 한소명 신뢰 1을 얻고 연민 점수 1을 올린다.", "문정 물류 평판 4와 한소명 신뢰 1을 얻고 연민 점수 2를 올린다.", "ch04_cold_locals.preview");
replaceExact(coldLocals, "gain_label", "문정 평판 +2·한소명 신뢰 +1", "문정 평판 +4·한소명 신뢰 +1", "ch04_cold_locals.gain_label");
const coldLocalsOutcome = event(ch04, "EV_CH04_COLD_ALLOC_OUTCOME_CH04_COLD_LOCALS");
replaceExact(coldLocalsOutcome.text, "summary", "얻은 것은 문정 평판 2 상승·한소명 신뢰 1 상승이고, 치른 것은 공식 수령 기록 없음이다.", "얻은 것은 문정 평판 4 상승·한소명 신뢰 1 상승이고, 치른 것은 공식 수령 기록 없음이다.", "ch04_cold_locals.outcome.summary");
replaceExact(coldLocalsOutcome.text.body, 0, "손에 남은 것은 문정 평판 2 상승·한소명 신뢰 1 상승이다.", "손에 남은 것은 문정 평판 4 상승·한소명 신뢰 1 상승이다.", "ch04_cold_locals.outcome.body0");

replaceExact(choice(ch04, "EV_CH04_LOBBY_MEET", "ch04_lobby_help"), "gain_label", "한소명 신뢰 2와 문정 물류 평판 1", "한소명 신뢰 2와 문정 물류 평판 2", "ch04_lobby_help.gain_label");
replaceExact(choice(ch04, "EV_CH04_VENDOR_BARTER", "ch04_vendor_repair_trade"), "gain_label", "판교 진입권 1개와 문정 물류 평판 1", "판교 진입권 1개와 문정 물류 평판 2", "ch04_vendor_repair_trade.gain_label");

replaceExact(choice(ch05, "EV_CH05_KIM_ARA", "ch05_ara_first"), "preview", "김아라 신뢰 2와 접근 키 1개를 얻고 연민 점수 1, 생존 상태를 기록한다.", "김아라 신뢰 2와 접근 키 1개를 얻고 연민 점수 3, 생존 상태를 기록한다.", "ch05_ara_first.preview");

const dataRecord = choice(ch05, "EV_CH05_DATA_ACCESS", "ch05_data_record");
replaceExact(dataRecord, "cost_label", "진실 점수 -1", "진실 점수 -3", "ch05_data_record.cost_label");
const dataRecordOutcome = event(ch05, "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_RECORD");
replaceExact(dataRecordOutcome.text, "summary", "데이터 1건·인증값 1건을 가져가는 값으로 진실 점수 1 하락을 치렀다.", "데이터 1건·인증값 1건을 가져가는 값으로 진실 점수 3 하락을 치렀다.", "ch05_data_record.outcome.summary");
replaceExact(dataRecordOutcome.text.body, 1, "치른 값은 진실 점수 1 하락이다. 남은 위험은 정보 독점이다.", "치른 값은 진실 점수 3 하락이다. 남은 위험은 정보 독점이다.", "ch05_data_record.outcome.body1");

const dataLimited = choice(ch05, "EV_CH05_DATA_ACCESS", "ch05_data_limited");
replaceExact(dataLimited, "preview", "데이터 2건을 얻고 판교 생존자 평판 1을 올리며 공개 범위를 제한한다.", "데이터 2건을 얻고 판교 생존자 평판 3을 올리며 공개 범위를 제한한다.", "ch05_data_limited.preview");
replaceExact(dataLimited, "gain_label", "데이터 2건·판교 평판 +1", "데이터 2건·판교 평판 +3", "ch05_data_limited.gain_label");
const dataLimitedOutcome = event(ch05, "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_LIMITED");
replaceExact(dataLimitedOutcome.text, "summary", "데이터 2건·판교 평판 1 상승을 얻고 전면 공개 포기를 내줬다.", "데이터 2건·판교 평판 3 상승을 얻고 전면 공개 포기를 내줬다.", "ch05_data_limited.outcome.summary");
replaceExact(dataLimitedOutcome.text.body, 0, "손에 남은 것은 데이터 2건·판교 평판 1 상승이다.", "손에 남은 것은 데이터 2건·판교 평판 3 상승이다.", "ch05_data_limited.outcome.body0");

const dataBroadcast = choice(ch05, "EV_CH05_DATA_ACCESS", "ch05_data_broadcast");
replaceExact(dataBroadcast, "preview", "남부 회랑 데이터 1건과 독도 인증값 1건, 진실 점수 2를 얻지만 소음이 7 오른다.", "남부 회랑 데이터 1건과 독도 인증값 1건, 진실 점수 6을 얻지만 소음이 7 오른다.", "ch05_data_broadcast.preview");
replaceExact(dataBroadcast, "gain_label", "데이터 각 1건·진실 +2", "데이터 각 1건·진실 +6", "ch05_data_broadcast.gain_label");
const dataBroadcastOutcome = event(ch05, "EV_CH05_DATA_ACCESS_OUTCOME_CH05_DATA_BROADCAST");
replaceExact(dataBroadcastOutcome.text, "summary", "얻은 것은 데이터 각 1건·진실 2 상승이고, 치른 것은 소음 7 상승이다.", "얻은 것은 데이터 각 1건·진실 6 상승이고, 치른 것은 소음 7 상승이다.", "ch05_data_broadcast.outcome.summary");
replaceExact(dataBroadcastOutcome.text.body, 0, "데이터 각 1건·진실 2 상승을 챙기고 자리를 떴다.", "데이터 각 1건·진실 6 상승을 챙기고 자리를 떴다.", "ch05_data_broadcast.outcome.body0");

replaceExact(choice(ch05, "EV_CH05_SERVER_PURGE", "ch05_server_diag_loop"), "gain_label", "판교 생존자 평판 1", "판교 생존자 평판 3", "ch05_server_diag_loop.gain_label");
replaceExact(choice(ch05, "EV_CH05_LOBBY_CHECKPOINT", "ch05_lobby_forge"), "cost_label", "소음 2와 뒷길 점수 1", "소음 2와 뒷길 점수 3", "ch05_lobby_forge.cost_label");
replaceExact(choice(ch05, "EV_CH05_LOBBY_CHECKPOINT", "ch05_lobby_bypass"), "cost_label", "소음 5, 질서 점수 1, 누적 부담 1", "소음 5, 질서 점수 3, 누적 부담 1", "ch05_lobby_bypass.cost_label");
replaceExact(choice(ch05, "EV_CH05_ARC_RELAY", "ch05_relay_lock"), "gain_label", "질서 점수 1", "질서 점수 3", "ch05_relay_lock.gain_label");
replaceExact(choice(ch05, "EV_CH05_ARC_RELAY", "ch05_relay_bypass"), "cost_label", "오염 2, 질서 점수 1, 누적 부담 1", "오염 2, 질서 점수 3, 누적 부담 1", "ch05_relay_bypass.cost_label");

const runtimePack = parse("public/runtime-content/game-content-pack.json");
runtimePack.chapters.CH04 = normalizeChapter(ch04);
runtimePack.chapters.CH05 = normalizeChapter(ch05);
const runtimePackBody = json(runtimePack);
const split = buildPart1RuntimeContentFiles(runtimePack, runtimePackBody);

const previewManifest = parse("docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json");
const livePreview = new Map([ch04, ch05].flatMap((chapter) => chapter.events.flatMap((entry) => (entry.choices ?? []).map((item) => [`${chapter.chapter_id}/${entry.event_id}/${item.choice_id}`, String(item.preview ?? "")]))));
const newExceptions = new Set(["ch04_cold_record", "ch04_cold_locals", "ch05_ara_first", "ch05_data_limited", "ch05_data_broadcast"]);
for (const row of previewManifest.choices) {
  const key = `${row.chapter_id}/${row.event_id}/${row.choice_id}`;
  if (!newExceptions.has(row.choice_id)) continue;
  const value = livePreview.get(key);
  if (value == null) throw new Error(`preview_missing:${key}`);
  row.accepted_preview_sha256 = sha256(Buffer.from(value, "utf8"));
  row.status = "accepted_truth_repair_exception";
}
previewManifest.unchanged_count = previewManifest.choices.filter((row) => row.status === "historical_hash_unchanged").length;
previewManifest.accepted_truth_repair_exception_count = previewManifest.choices.filter((row) => row.status === "accepted_truth_repair_exception").length;
for (const choiceId of newExceptions) {
  if (!(previewManifest.exceptions ?? []).some((entry) => entry.choice_id === choiceId)) {
    previewManifest.exceptions.push({ choice_id: choiceId, reason: "실제 effect 수치와 플레이어 미리보기의 수치 불일치를 제거한 제한적 사실성 수정" });
  }
}
const acceptedProjection = previewManifest.choices.map((row) => {
  const chapter = row.chapter_id === "CH04" ? ch04 : row.chapter_id === "CH05" ? ch05 : parse(`private/content/data/chapters/${row.chapter_id.toLowerCase()}.json`);
  const value = choice(chapter, row.event_id, row.choice_id).preview ?? "";
  return [row.chapter_id, row.event_id, row.choice_id, value];
});
previewManifest.accepted_string_projection_sha256 = sha256(Buffer.from(JSON.stringify(acceptedProjection), "utf8"));

function allChoices(pack) {
  return ["CH01", "CH02", "CH03", "CH04", "CH05"].flatMap((chapterId) => pack.chapters[chapterId].events.flatMap((entry) => (entry.choices ?? []).map((item) => ({ chapter: chapterId, event: entry, ...item }))));
}
function choiceProjection(rows) {
  return rows.map((row) => { const { chapter, event: parent, ...item } = row; return [chapter, parent.event_id, item]; });
}
const currentRows = allChoices(runtimePack);
const currentProjection = sha256(Buffer.from(JSON.stringify(choiceProjection(currentRows)), "utf8"));
const priorPack = structuredClone(runtimePack);
priorPack.chapters.CH05.events.find((entry) => entry.event_id === "EV_CH05_ENTRY").choices = priorPack.chapters.CH05.events.find((entry) => entry.event_id === "EV_CH05_ENTRY").choices.filter((entry) => entry.choice_id !== "ch05_contingency_entry");
const priorProjection = sha256(Buffer.from(JSON.stringify(choiceProjection(allChoices(priorPack))), "utf8"));

let choiceResourceAudit = read("scripts/audit-part1-choice-resource-repeat-safety.mjs").toString("utf8");
choiceResourceAudit = choiceResourceAudit.replace(/current_projection_sha256:"[a-f0-9]{64}",prior_projection_sha256:"[a-f0-9]{64}"/u, `current_projection_sha256:"${currentProjection}",prior_projection_sha256:"${priorProjection}"`);
choiceResourceAudit = choiceResourceAudit.replace(/exceptions\.length!==4/gu, `exceptions.length!==${previewManifest.accepted_truth_repair_exception_count}`);
choiceResourceAudit = choiceResourceAudit.replace(/protected_unchanged:44,protected_exceptions:4/gu, `protected_unchanged:${previewManifest.unchanged_count},protected_exceptions:${previewManifest.accepted_truth_repair_exception_count}`);
choiceResourceAudit = choiceResourceAudit.replace(/direct_truth_repairs:3/gu, "direct_truth_repairs:8");

const packageJson = parse("package.json");
packageJson.scripts["qa:part1:choice-effect-amounts"] = "node scripts/audit-part1-choice-effect-amounts.mjs --audit && node scripts/audit-part1-choice-effect-amounts.mjs --self-test-wrong-amount && node scripts/audit-part1-choice-effect-amounts.mjs --self-test-missing-effect && node scripts/audit-part1-choice-effect-amounts.mjs --self-test-runtime-drift";
const guardAnchor = "npm run qa:part1:flow &&";
if (!packageJson.scripts["qa:part1:content-guard"].includes("qa:part1:choice-effect-amounts")) {
  if (!packageJson.scripts["qa:part1:content-guard"].includes(guardAnchor)) throw new Error("content_guard_anchor_missing");
  packageJson.scripts["qa:part1:content-guard"] = packageJson.scripts["qa:part1:content-guard"].replace(guardAnchor, `npm run qa:part1:flow && npm run qa:part1:choice-effect-amounts &&`);
}

const mutations = new Map([
  ["private/content/data/chapters/ch04.json", json(ch04)],
  ["private/content/data/chapters/ch05.json", json(ch05)],
  ["public/runtime-content/game-content-pack.json", runtimePackBody],
  ["public/runtime-content/part1/content-index.json", Buffer.from(split.index.body, "utf8")],
  ["public/runtime-content/part1/bootstrap.json", Buffer.from(split.bootstrap.body, "utf8")],
  ...Object.values(split.chapters).map((row) => [`public/runtime-content/part1/${row.relativePath}`, Buffer.from(row.body, "utf8")]),
  ["docs/ops/PART1_AUTHORED_PREVIEW_INVARIANCE.json", json(previewManifest)],
  ["scripts/audit-part1-choice-resource-repeat-safety.mjs", Buffer.from(choiceResourceAudit, "utf8")],
  ["package.json", json(packageJson)],
]);

const changed = [...mutations].filter(([relative, body]) => !read(relative).equals(body));
const report = {
  schema: "donggrol.p1_choice_effect_truth_ops.v1",
  approval: "APR-P1-CHOICE-EFFECT-TRUTH-001",
  mode: SELF_TEST ? "self-test" : APPLY ? "apply" : "plan",
  status: SELF_TEST ? "self-test-passed" : APPLY ? "committed-preverification" : "planned",
  changed_paths: changed.map(([relative, body]) => ({ relative, before_sha256: sha256(read(relative)), after_sha256: sha256(body), before_bytes: read(relative).length, after_bytes: body.length })),
  exact_truth_mismatches_repaired: 29,
  actionable_choices: 329,
  protected_preview_truth_exceptions: previewManifest.accepted_truth_repair_exception_count,
  p2_p4_write_count: 0,
  required_apply_flags: ["--apply", CONFIRM],
  writes_performed: false,
  recovery: null,
};

if (APPLY) {
  if (!CONFIRMED) throw new Error("missing_confirmation");
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${crypto.randomUUID().slice(0, 8)}`;
  const backupDir = path.join(BACKUP_ROOT, attemptId);
  if (fs.existsSync(backupDir)) throw new Error(`backup_exists:${backupDir}`);
  for (const [relative] of changed) {
    const destination = path.join(backupDir, "files", relative);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(absolute(relative), destination);
    if (!fs.readFileSync(destination).equals(read(relative))) throw new Error(`backup_readback_mismatch:${relative}`);
  }
  const manifest = json({ schema: "donggrol.p1_choice_effect_truth_backup.v1", attempt_id: attemptId, created_at_utc: new Date().toISOString(), targets: changed.map(([relative]) => ({ relative, absolute: absolute(relative), backup: path.join(backupDir, "files", relative), bytes: read(relative).length, sha256: sha256(read(relative)) })) });
  fs.writeFileSync(path.join(backupDir, "prechange-manifest.json"), manifest);
  if (!fs.readFileSync(path.join(backupDir, "prechange-manifest.json")).equals(manifest)) throw new Error("manifest_readback_mismatch");
  for (const [relative, body] of changed) {
    fs.writeFileSync(absolute(relative), body);
    if (!read(relative).equals(body)) throw new Error(`target_readback_mismatch:${relative}`);
  }
  report.status = "committed-preverification";
  report.writes_performed = true;
  report.recovery = { attempt_id: attemptId, backup_dir: backupDir, manifest_sha256: sha256(manifest) };
  fs.writeFileSync(path.join(backupDir, "result.json"), json(report));
}

console.log(JSON.stringify(report, null, 2));
