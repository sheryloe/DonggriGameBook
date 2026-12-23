#!/usr/bin/env node

import { createHash, randomUUID } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-full-completion");
const STAGE = process.argv.find((value) => value.startsWith("--stage="))?.slice(8) ?? "p0-copy";
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-15\p1-full-completion`;
const CHAPTER_IDS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const CHAPTER_PATHS = Object.fromEntries(CHAPTER_IDS.map((id) => [
  id,
  `private/content/data/chapters/${id.toLowerCase()}.json`,
]));
const PACK_PATH = "public/runtime-content/game-content-pack.json";

if (STAGE !== "p0-copy") throw new Error(`unsupported_stage:${STAGE}`);
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-full-completion");

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function readJson(relativePath) {
  return JSON.parse(readFileSync(resolve(ROOT, relativePath), "utf8"));
}

function stableDigest(value) {
  return sha256(JSON.stringify(value));
}

function eventList(chapter) {
  return Array.isArray(chapter.events) ? chapter.events : [];
}

function choiceRows(chapter) {
  return eventList(chapter).flatMap((event) => (event.choices ?? []).map((choice) => ({
    event_id: event.event_id,
    choice_id: choice.choice_id,
    label: choice.label,
    preview: choice.preview,
  })));
}

function structureAuthority(chapters) {
  return CHAPTER_IDS.map((chapterId) => ({
    chapter_id: chapterId,
    events: eventList(chapters[chapterId]).map((event) => ({
      event_id: event.event_id,
      choices: (event.choices ?? []).map((choice) => choice.choice_id),
    })),
  }));
}

function previewAuthority(chapters) {
  return CHAPTER_IDS.flatMap((chapterId) => choiceRows(chapters[chapterId]).map((choice) => ({
    chapter_id: chapterId,
    event_id: choice.event_id,
    choice_id: choice.choice_id,
    preview: choice.preview ?? null,
  })));
}

function p2P4Projection(pack) {
  return stableDigest(Array.from({ length: 15 }, (_, offset) => {
    const id = `CH${String(offset + 6).padStart(2, "0")}`;
    return [id, pack.chapters?.[id] ?? null];
  }));
}

function findEvent(chapter, eventId) {
  const event = eventList(chapter).find((entry) => entry.event_id === eventId);
  if (!event) throw new Error(`missing_event:${chapter.chapter_id}:${eventId}`);
  return event;
}

function updateChoice(chapter, eventId, choiceId, expected, replacement, changes) {
  const matches = eventList(chapter).filter((event) => event.event_id === eventId).flatMap((event) => (event.choices ?? [])
    .filter((choice) => choice.choice_id === choiceId)
    .map((choice) => ({ event, choice })));
  if (matches.length !== 1) throw new Error(`choice_cardinality:${chapter.chapter_id}:${eventId}:${choiceId}:${matches.length}`);
  const { event, choice } = matches[0];
  if (choice.label !== expected) throw new Error(`choice_drift:${choiceId}:${JSON.stringify(choice.label)}`);
  choice.label = replacement;
  changes.push({ chapter_id: chapter.chapter_id, event_id: event.event_id, choice_id: choiceId, field: "label", before: expected, after: replacement });
}

function updateDialogue(chapter, eventId, blockId, expected, replacement, changes) {
  const event = findEvent(chapter, eventId);
  const block = event.text?.scene_blocks?.find((entry) => entry.block_id === blockId);
  if (!block || block.kind !== "dialogue" || block.lines?.length !== 1) throw new Error(`dialogue_shape:${eventId}:${blockId}`);
  if (block.lines[0] !== expected) throw new Error(`dialogue_drift:${eventId}:${JSON.stringify(block.lines?.[0])}`);
  block.lines[0] = replacement;
  changes.push({ chapter_id: chapter.chapter_id, event_id: eventId, block_id: blockId, field: "dialogue", before: expected, after: replacement });
}

function updateExactLine(chapter, eventId, blockId, expected, replacement, changes) {
  const event = findEvent(chapter, eventId);
  const block = event.text?.scene_blocks?.find((entry) => entry.block_id === blockId);
  const index = block?.lines?.indexOf(expected) ?? -1;
  if (index < 0) throw new Error(`line_drift:${eventId}:${blockId}`);
  block.lines[index] = replacement;
  changes.push({ chapter_id: chapter.chapter_id, event_id: eventId, block_id: blockId, field: "line", before: expected, after: replacement });
}

function replaceExactString(value, before, after) {
  if (typeof value === "string") return value.replaceAll(before, after);
  if (Array.isArray(value)) return value.map((entry) => replaceExactString(entry, before, after));
  if (value && typeof value === "object") {
    for (const key of Object.keys(value)) value[key] = replaceExactString(value[key], before, after);
  }
  return value;
}

const choiceFixes = [
  ["CH01", "EV_CH01_AGENCY_OUTCOME_CH01_ARCHIVE_SKIP", "ch01_archive_skip_continue", "철수선 확인을 확인하고 자리를 옮긴다", "기록보관소 출구로 빠져나간다"],
  ["CH01", "EV_CH01_AGENCY_OUTCOME_CH01_CONTROL_BYPASS", "ch01_control_bypass_continue", "결과를 안고 움직인다", "우회로를 따라 중앙통제실을 벗어난다"],
  ["CH01", "EV_CH01_AGENCY_OUTCOME_CH01_TUNNEL_RUSH", "ch01_tunnel_rush_continue", "위협 위치 확인을 확인하고 자리를 옮긴다", "확인한 위협을 피해 터널 안쪽으로 이동한다"],
  ["CH01", "EV_CH01_DIRECTOR98_CH01_ARCHIVE_EMERGENCY", "ch01_archive_emergency_continue", "철수선 확인을 확인하고 자리를 옮긴다", "철수 표식을 따라 비상 통로로 이동한다"],
  ["CH01", "EV_CH01_DIRECTOR98_CH01_WRITER_SAFE_SKIP", "ch01_writer_safe_skip_continue", "결과를 안고 움직인다", "구조 결과를 확인하고 다음 구역으로 향한다"],
  ["CH03", "EV_CH03_BLACKOUT_REPAIR_OUTCOME_CH03_BLACKOUT_BYPASS", "ch03_blackout_bypass_continue", "발전실에서 철수선 확인을 확인하고 자리를 옮긴다", "발전실의 철수선을 따라 이동한다"],
  ["CH03", "EV_CH03_GLASS_PREP_OUTCOME_CH03_PREP_RUSH", "ch03_prep_rush_continue", "옥상 송신정원에서 철수선 확인을 확인하고 자리를 옮긴다", "옥상 송신정원의 철수선을 따라 이동한다"],
  ["CH05", "EV_CH05_EXIT_PRESSURE_OUTCOME_CH05_EXIT_SMOKE", "ch05_exit_smoke_continue", "위협 위치 확인을 확인하고 자리를 옮긴다", "위협 위치를 피해 연기 밖으로 이동한다"],
];

const spacingFixes = [
  ["수로 정찰앞에서", "수로 정찰 앞에서"],
  ["배수문 점검앞에서", "배수문 점검 앞에서"],
  ["수문 잠금앞에서", "수문 잠금 앞에서"],
  ["수로 점검앞에서", "수로 점검 앞에서"],
  ["냉동창고 봉인앞에서", "냉동창고 봉인 앞에서"],
  ["정전 복구앞에서", "정전 복구 앞에서"],
  ["하늘다리 접근앞에서", "하늘다리 접근 앞에서"],
  ["결전 준비앞의", "결전 준비 앞의"],
  ["전력 과부하 조치앞에서", "전력 과부하 조치 앞에서"],
  ["유리정원 접근앞의", "유리정원 접근 앞의"],
  ["라인 전원 복구앞에서", "라인 전원 복구 앞에서"],
  ["독도 신호 정체앞에서", "독도 신호 정체 앞에서"],
  ["릴레이 정리앞에서", "릴레이 정리 앞에서"],
];

const dialogueFixes = [
  ["EV_CH05_LOBBY_SCAN", "EV_CH05_LOBBY_SCAN_lit_dialogue", "캠퍼스 로비동 앞의 표식이 서로 다른 방향을 가리켰다. 캠퍼스 로비동의 공기가 무거워지며 기록의 빛이 꺼지기 전에 손을 움직여야 했다. 공개할 방향부터 정해.", "냉각선이 다시 얼기 전에, 공개할 방향부터 정해."],
  ["EV_CH05_LOBBY_CHECKPOINT", "EV_CH05_LOBBY_CHECKPOINT_lit_dialogue", "캠퍼스 로비동 앞의 표식이 서로 다른 방향을 가리켰다. 캠퍼스 로비동 앞에서 데려갈 이름과 놓을 이름이 갈라지는 동안 서버실의 흰 소음이 선택의 끝을 가렸다. 공개할 방향부터 정해.", "검문 기록은 한쪽만 열려. 누구의 이름을 먼저 통과시킬지 정해."],
  ["EV_CH05_ARC_RELAY", "EV_CH05_ARC_RELAY_lit_dialogue", "아크-P 서버홀 앞의 표식이 서로 다른 방향을 가리켰다. 아크-P 서버홀의 공기가 무거워지며 서버실의 흰 소음이 선택의 끝을 가렸다. 공개할 방향부터 정해.", "릴레이는 한 번만 버텨. 잠글 기록과 흘려보낼 기록을 정해."],
  ["EV_CH05_CORE_PREP", "EV_CH05_CORE_PREP_lit_dialogue", "코어 방호 앞의 표식이 서로 다른 방향을 가리켰다. 하부 비상벙커의 공기가 무거워지며 서버실의 흰 소음이 선택의 끝을 가렸다. 공개할 방향부터 정해.", "코어가 열리면 되돌릴 수 없어. 지킬 사람부터 말해."],
];

function applyP0(chapters) {
  const changes = [];
  for (const [chapterId, eventId, choiceId, before, after] of choiceFixes) updateChoice(chapters[chapterId], eventId, choiceId, before, after, changes);
  for (const [eventId, blockId, before, after] of dialogueFixes) updateDialogue(chapters.CH05, eventId, blockId, before, after, changes);
  updateExactLine(
    chapters.CH05,
    "EV_CH05_DATA_ACCESS",
    "EV_CH05_DATA_ACCESS_selection_schema",
    "인증 열이 네 칸으로 펼쳐진다: 신원(identity_auth), 검역(health_clear), 경로(route_code), 수용량(capacity_slot).",
    "인증 열이 네 칸으로 펼쳐진다. 신원, 검역, 경로, 수용량. 네 항목 중 하나라도 비면 이름은 명단 밖으로 밀려난다.",
    changes,
  );
  for (const chapterId of CHAPTER_IDS) {
    for (const [before, after] of spacingFixes) {
      const serializedBefore = JSON.stringify(eventList(chapters[chapterId]));
      const countBefore = serializedBefore.split(before).length - 1;
      if (countBefore === 0) continue;
      replaceExactString(eventList(chapters[chapterId]), before, after);
      changes.push({ chapter_id: chapterId, field: "spacing", before, after, occurrences: countBefore });
    }
  }
  return changes;
}

function assertNoP0(chapters) {
  const serialized = JSON.stringify(chapters);
  const forbidden = ["확인을 확인", "결과를 안고 움직인다", "identity_auth", "health_clear", "route_code", "capacity_slot", ...spacingFixes.map(([before]) => before)];
  const remaining = forbidden.filter((token) => serialized.includes(token));
  if (remaining.length) throw new Error(`p0_remaining:${remaining.join("|")}`);
}

const sourceBefore = Object.fromEntries(CHAPTER_IDS.map((id) => [id, readJson(CHAPTER_PATHS[id])]));
const sourceAfter = structuredClone(sourceBefore);
const sourceChanges = applyP0(sourceAfter);
assertNoP0(sourceAfter);

const packBefore = readJson(PACK_PATH);
const packAfter = structuredClone(packBefore);
const packP1 = Object.fromEntries(CHAPTER_IDS.map((id) => [id, packAfter.chapters[id]]));
const packChanges = applyP0(packP1);
const packDerivedP1 = Object.fromEntries(CHAPTER_IDS.map((id) => [id, {
  chapter_id: id,
  events: Object.values(packAfter.chapters[id].events_by_id ?? {}),
}]));
applyP0(packDerivedP1);
assertNoP0(packP1);
assertNoP0(packDerivedP1);
for (const chapterId of CHAPTER_IDS) {
  for (const event of packAfter.chapters[chapterId].events) {
    const derived = packAfter.chapters[chapterId].events_by_id?.[event.event_id];
    if (!derived || stableDigest(event) !== stableDigest(derived)) throw new Error(`runtime_event_projection_drift:${chapterId}:${event.event_id}`);
  }
}

const beforeAuthority = {
  structure: stableDigest(structureAuthority(sourceBefore)),
  previews: stableDigest(previewAuthority(sourceBefore)),
  p2_p4: p2P4Projection(packBefore),
};
const afterAuthority = {
  structure: stableDigest(structureAuthority(sourceAfter)),
  previews: stableDigest(previewAuthority(sourceAfter)),
  p2_p4: p2P4Projection(packAfter),
};
if (beforeAuthority.structure !== afterAuthority.structure) throw new Error("structure_drift");
if (beforeAuthority.previews !== afterAuthority.previews) throw new Error("preview_drift");
if (beforeAuthority.p2_p4 !== afterAuthority.p2_p4) throw new Error("p2_p4_drift");
if (stableDigest(sourceChanges.map(({ chapter_id, event_id, choice_id, block_id, field, before, after, occurrences }) => ({ chapter_id, event_id, choice_id, block_id, field, before, after, occurrences })))
  !== stableDigest(packChanges.map(({ chapter_id, event_id, choice_id, block_id, field, before, after, occurrences }) => ({ chapter_id, event_id, choice_id, block_id, field, before, after, occurrences })))) {
  throw new Error("source_runtime_change_plan_drift");
}

const targetPaths = [...Object.values(CHAPTER_PATHS), PACK_PATH];
const targetRows = targetPaths.map((relativePath) => {
  const bytes = readFileSync(resolve(ROOT, relativePath));
  return { relative_path: relativePath, bytes: bytes.byteLength, sha256: sha256(bytes) };
});
const report = {
  schema: "donggrol.p1_full_completion.v1",
  mode: APPLY ? "apply" : "plan",
  stage: STAGE,
  status: APPLY ? "committed-preverification" : "planned",
  generated_at: new Date().toISOString(),
  target_count: targetRows.length,
  target_bytes: targetRows.reduce((sum, row) => sum + row.bytes, 0),
  authority_before: beforeAuthority,
  authority_after: afterAuthority,
  change_rows: sourceChanges,
  change_row_count: sourceChanges.length,
  target_rows: targetRows,
  backup_dir: null,
  manifest_sha256: null,
  pass: true,
};

if (APPLY) {
  const attemptId = `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
  const backupDir = join(BACKUP_ROOT, STAGE, attemptId);
  mkdirSync(backupDir, { recursive: true });
  for (const row of targetRows) {
    const source = resolve(ROOT, row.relative_path);
    if (relative(ROOT, source).startsWith("..")) throw new Error(`path_boundary:${row.relative_path}`);
    const backup = join(backupDir, "files", ...row.relative_path.split("/"));
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(source, backup);
    const copied = readFileSync(backup);
    if (copied.byteLength !== row.bytes || sha256(copied) !== row.sha256) throw new Error(`backup_verification_failed:${row.relative_path}`);
    const current = readFileSync(source);
    if (current.byteLength !== row.bytes || sha256(current) !== row.sha256) throw new Error(`prewrite_drift:${row.relative_path}`);
  }
  const manifest = { ...report, backup_dir: backupDir, target_rows: targetRows.map((row) => ({ ...row, backup_verified: true })) };
  const manifestPath = join(backupDir, "manifest.json");
  writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  report.backup_dir = backupDir;
  report.manifest_sha256 = sha256(readFileSync(manifestPath));

  for (const chapterId of CHAPTER_IDS) writeFileSync(resolve(ROOT, CHAPTER_PATHS[chapterId]), `${JSON.stringify(sourceAfter[chapterId], null, 2)}\n`, "utf8");
  writeFileSync(resolve(ROOT, PACK_PATH), `${JSON.stringify(packAfter, null, 2)}\n`, "utf8");

  const verifySource = Object.fromEntries(CHAPTER_IDS.map((id) => [id, readJson(CHAPTER_PATHS[id])]));
  const verifyPack = readJson(PACK_PATH);
  assertNoP0(verifySource);
  if (stableDigest(structureAuthority(verifySource)) !== beforeAuthority.structure) throw new Error("postwrite_structure_drift");
  if (stableDigest(previewAuthority(verifySource)) !== beforeAuthority.previews) throw new Error("postwrite_preview_drift");
  if (p2P4Projection(verifyPack) !== beforeAuthority.p2_p4) throw new Error("postwrite_p2_p4_drift");
  report.status = "committed-preverification";
}

console.log(JSON.stringify(report, null, 2));
