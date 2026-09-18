#!/usr/bin/env node
/**
 * T-007: replace only the exact manifest-listed vague P1 combat choices and
 * repair known preview/chip truth gaps. IDs, order, effects and next events
 * are immutable.
 *
 * Plan:  node scripts/ops-part1-encounter-choice-copy.mjs
 * Apply: node scripts/ops-part1-encounter-choice-copy.mjs --apply --confirm-part1-encounter-choice-copy
 */

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-13\p1-encounter-agency\ops-attempts\choice-copy`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-encounter-choice-copy");

const TARGETS = [
  { relative: "private/content/data/chapters/ch01.json", chapterId: "CH01", sha256: "150221d01685a690b9aac1882049850bf34f25e25bca4ecd6221d34efaf109cc" },
  { relative: "private/content/data/chapters/ch02.json", chapterId: "CH02", sha256: "30122c4494b003ec7e54f84c02f0b1e130a01aa24e5c6ac43ffe91f9080f907a" },
  { relative: "private/content/data/chapters/ch03.json", chapterId: "CH03", sha256: "311fdc6434f91caca236b5292923693693f8555a07f276a2c89298dc77da9041" },
  { relative: "private/content/data/chapters/ch04.json", chapterId: "CH04", sha256: "0577997d08e55d84038a17e119851354a319bae567da5484f96a023ffcb2a08c" },
  { relative: "private/content/data/chapters/ch05.json", chapterId: "CH05", sha256: "a20c5534cd8837ff40f0dae377673a46936db3e6cdea1b4eb16d002bf4131d33" },
  { relative: "public/runtime-content/game-content-pack.json", chapterId: null, sha256: "1bb9b9dd9bea541ab21e3478f3e4c68143ee62d1542fea21559558a7af894c5a" },
];

const REWRITES = {
  ch01_signal_defense_hold: {
    label: "안테나 뒤에 붙어 중계 주기를 끝까지 읽는다",
    preview: "옥상 송신기에서 윤해인 신뢰 1을 얻고 소음 1을 치른다. 관망 노선을 굳힌다.",
    risk_label: "",
  },
  ch01_concourse_break: {
    label: "보급 상자를 잿길 양쪽에 던져 적을 갈라놓는다",
    preview: "국회 앞 잿길에서 지하시장 평판 1을 얻고 소음 2를 치른다. 강압 노선을 굳힌다.",
  },
  ch01_corridor_break: {
    label: "편집실 복도를 가로질러 생존자 방까지 밀고 들어간다",
    preview: "편집실 복도에서 소음 3을 치르고 복도 끝 생존자에게 바로 향한다.",
  },
  ch02_ambush_clear: {
    label: "천막 지지대를 걷어 수몰 골목의 매복선을 무너뜨린다",
    preview: "암시장 천막촌에서 지하시장 평판 1을 얻고 부상 2를 치른다.",
  },
  ch02_gate_assault: {
    label: "통제실 측문을 부수고 수문 제어반을 선점한다",
    preview: "샛강 배수문 통제실에서 소음 3을 치르고 지하시장 평판 1을 잃는다. 돌파 노선을 굳힌다.",
  },
  ch02_pier_break: {
    label: "선착장 조명을 끄고 계류줄 뒤에서 매복을 끊는다",
    preview: "폐선착장에서 소음 3을 치르고 선착장의 거래로 향한다.",
  },
  ch02_ambush_push: {
    label: "부서진 부교를 방패 삼아 침수 매복을 밀어낸다",
    preview: "폐선착장에서 소음 2와 부상 2를 치르고 선착장의 거래로 향한다.",
  },
  ch03_stair_continue: {
    label: "난간 안쪽을 장악해 쇼룸 진입로를 연다",
    preview: "서비스 계단실에서 잠실 상층 평판 1을 얻고 소음 1을 치른다. 전진 노선을 굳힌다.",
  },
  ch03_showroom_clear: {
    label: "진열대를 엎어 쇼룸의 매복선을 둘로 가른다",
    preview: "중층 쇼룸 존에서 잠실 아래층 평판 1을 얻고 부상 2를 치른다.",
  },
  ch03_service_clear: {
    label: "방치 차량을 밀어 B2 난민구역의 계단 입구를 연다",
    preview: "B2 주차장 난민구역에서 보급 수색 1회와 지하시장 평판 1을 얻고 오염 1을 치른다. 청부 노선을 굳힌다.",
  },
  ch03_upper_clear: {
    label: "라운지 경보등을 미끼로 경비를 유리벽 쪽에 묶는다",
    preview: "상층 라운지에서 잠실 상층 평판 1을 얻고 소음 1을 치른다.",
    gain_label: "잠실 상층 평판 1",
    risk_label: "",
  },
  ch04_boss_clear: {
    label: "순서 센서를 끊어 피커 라인을 강제로 멈춘다",
    preview: "피커 라인을 멈춰 퇴로를 열고 판교 진입권 1개를 확보한다.",
    gain_label: "퇴로·판교 진입권 1개",
    cost_label: "전투 자원 소모",
    risk_label: "",
  },
  ch04_rail_continue: {
    label: "의료 상자 사이의 연결쇠를 풀어 인계 선로를 연다",
    preview: "철도 인계장에서 문정 물류 평판 2를 얻고 소음 1을 치른다. 물류 우선 노선을 굳힌다.",
  },
  ch04_security_clear: {
    label: "보안 셔터를 내려 경비를 사무실 안에 가둔다",
    preview: "보안 사무실에서 문정 물류 평판 2를 얻고 소음 1을 치른다.",
    gain_label: "문정 물류 평판 2",
  },
  ch04_loading_clear: {
    label: "고장 난 컨베이어를 돌려 로비 매복을 밀어낸다",
    preview: "자동분류센터 로비에서 부상 2와 오염 1을 치른다.",
  },
  ch05_breach_clear: {
    label: "서버 랙 격벽을 세워 격리 구역을 둘로 자른다",
    preview: "아크-P 서버홀에서 판교 생존자 평판 3을 얻고 부상 2를 치른다.",
    gain_label: "판교 생존자 평판 3",
  },
  ch05_cooling_clear: {
    label: "냉각수 밸브를 열어 매복선을 통로 밖으로 밀어낸다",
    preview: "냉각설비실에서 판교 생존자 평판 3을 얻고 오염 1을 치른다.",
    gain_label: "판교 생존자 평판 3",
  },
  ch05_cooling_break: {
    label: "젖은 랙 아래 케이블을 끊고 낮게 빠져나간다",
    preview: "젖은 랙 아래 전류를 피해 통과하며 소음 3을 치른다.",
    gain_label: "통로 확보",
    risk_label: "",
  },
  ch05_cooling_continue: {
    label: "증기 배출판을 뜯어 서버실로 가는 틈을 연다",
    preview: "냉각설비실에서 지하시장 평판 3을 얻고 소음 1을 치른다. 파훼 노선을 굳힌다.",
  },
};

const EXPECTED_REWRITE_IDS = Object.keys(REWRITES).sort();
const GENERIC_LABEL = /장애물을 치운다|다음 구역으로 이동한다|정면으로 압박한다|손을 덜 쓰는 쪽을 고른다|^피커 라인 정지$/u;

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
}

function canonical(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function chapterFromDocument(document, chapterId) {
  return document.chapters ? document.chapters[chapterId] : document;
}

function combatChoiceInventory(document, chapterIds) {
  const rows = [];
  for (const chapterId of chapterIds) {
    const chapter = chapterFromDocument(document, chapterId);
    for (const event of chapter.events ?? []) {
      if (!event.combat || !(event.choices ?? []).length) continue;
      for (const choice of event.choices) rows.push({ chapterId, event, choice });
    }
  }
  return rows;
}

function structuralFingerprint(document, chapterIds) {
  return sha256(Buffer.from(JSON.stringify(combatChoiceInventory(document, chapterIds).map(({ chapterId, event, choice }) => ({
    chapterId,
    eventId: event.event_id,
    choiceId: choice.choice_id,
    effects: choice.effects ?? [],
    nextEventId: choice.next_event_id,
    resolutionMode: choice.resolution_mode ?? null,
  }))), "utf8"));
}

function applyRewrites(document, chapterIds) {
  const found = [];
  for (const { choice } of combatChoiceInventory(document, chapterIds)) {
    const rewrite = REWRITES[choice.choice_id];
    if (!rewrite) continue;
    Object.assign(choice, rewrite);
    found.push(choice.choice_id);
  }
  const sorted = found.sort();
  const expectedForScope = EXPECTED_REWRITE_IDS.filter((choiceId) => chapterIds.some((chapterId) => choiceId.startsWith(chapterId.toLowerCase())));
  if (JSON.stringify(sorted) !== JSON.stringify(expectedForScope)) throw new Error(`rewrite_manifest_drift:${chapterIds.join(",")}:${sorted.join(",")}`);
}

const sources = TARGETS.map((target) => {
  const path = resolve(ROOT, target.relative);
  const rawBuffer = readFileSync(path);
  const currentSha256 = sha256(rawBuffer);
  if (currentSha256 !== target.sha256) throw new Error(`source_hash_drift:${target.relative}:${target.sha256}:${currentSha256}`);
  const raw = rawBuffer.toString("utf8");
  const document = JSON.parse(raw);
  const chapterIds = target.chapterId ? [target.chapterId] : ["CH01", "CH02", "CH03", "CH04", "CH05"];
  const beforeStructural = structuralFingerprint(document, chapterIds);
  applyRewrites(document, chapterIds);
  const afterStructural = structuralFingerprint(document, chapterIds);
  if (beforeStructural !== afterStructural) throw new Error(`immutable_contract_changed:${target.relative}`);
  const nextRaw = canonical(document);
  return { ...target, path, raw, nextRaw };
});

const pack = JSON.parse(sources.find((entry) => entry.chapterId === null).nextRaw);
const combatRows = combatChoiceInventory(pack, ["CH01", "CH02", "CH03", "CH04", "CH05"]);
if (combatRows.length !== 54) throw new Error(`combat_choice_count_drift:${combatRows.length}`);
const remainingGeneric = combatRows.filter(({ choice }) => GENERIC_LABEL.test(choice.label ?? ""));
if (remainingGeneric.length) throw new Error(`generic_labels_remaining:${remainingGeneric.map(({ choice }) => choice.choice_id).join(",")}`);
if (combatRows.find(({ choice }) => choice.choice_id === "ch05_cooling_break")?.choice.preview !== "젖은 랙 아래 전류를 피해 통과하며 소음 3을 치른다.") {
  throw new Error("cooling_break_truth_gap_remaining");
}

for (const chapterId of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const sourceChapter = JSON.parse(sources.find((entry) => entry.chapterId === chapterId).nextRaw);
  const runtimeChapter = pack.chapters[chapterId];
  const sourceRows = new Map(combatChoiceInventory(sourceChapter, [chapterId]).map(({ choice }) => [choice.choice_id, choice]));
  const runtimeRows = new Map(combatChoiceInventory(runtimeChapter, [chapterId]).map(({ choice }) => [choice.choice_id, choice]));
  for (const choiceId of EXPECTED_REWRITE_IDS.filter((id) => id.startsWith(chapterId.toLowerCase()))) {
    if (canonical(sourceRows.get(choiceId)) !== canonical(runtimeRows.get(choiceId))) throw new Error(`source_runtime_sync_drift:${chapterId}:${choiceId}`);
  }
}

const changed = sources.filter((entry) => entry.raw !== entry.nextRaw);
if (changed.length !== TARGETS.length) throw new Error(`unexpected_changed_file_count:${changed.length}`);
if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-encounter-choice-copy");

let backupDir = null;
if (APPLY) {
  backupDir = join(BACKUP_ROOT, attemptId());
  mkdirSync(backupDir, { recursive: true });
  const manifestFiles = [];
  for (const entry of changed) {
    const backup = join(backupDir, "files", ...entry.relative.split("/"));
    mkdirSync(dirname(backup), { recursive: true });
    copyFileSync(entry.path, backup);
    const backupSha256 = sha256(readFileSync(backup));
    if (backupSha256 !== entry.sha256) throw new Error(`backup_hash_mismatch:${entry.relative}`);
    manifestFiles.push({ relative: entry.relative, operation: "modify", bytes: readFileSync(entry.path).byteLength, source: entry.path, backup, beforeSha256: entry.sha256, backupSha256 });
  }
  writeFileSync(join(backupDir, "manifest.prechange.json"), canonical({ schema: "donggrol.p1_encounter_choice_copy.v1", status: "backed-up-prechange", exactChoiceIds: EXPECTED_REWRITE_IDS, files: manifestFiles }), "utf8");
  for (const entry of changed) writeFileSync(entry.path, entry.nextRaw, "utf8");
  for (const item of manifestFiles) item.afterSha256 = sha256(readFileSync(item.source));
  writeFileSync(join(backupDir, "manifest.json"), canonical({ schema: "donggrol.p1_encounter_choice_copy.v1", status: "applied", exactChoiceIds: EXPECTED_REWRITE_IDS, files: manifestFiles }), "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.p1_encounter_choice_copy.v1",
  mode: APPLY ? "apply" : "plan",
  pass: true,
  exactChoiceCount: EXPECTED_REWRITE_IDS.length,
  exactChoiceIds: EXPECTED_REWRITE_IDS,
  exactModifyCount: changed.length,
  exactModifyBytes: changed.reduce((total, entry) => total + Buffer.byteLength(entry.raw), 0),
  combatChoiceCount: combatRows.length,
  genericLabelsRemaining: remainingGeneric.length,
  sourceRuntimeSync: "5/5",
  changedFiles: changed.map((entry) => ({ relative: entry.relative, operation: "modify", beforeSha256: entry.sha256, afterSha256: sha256(Buffer.from(entry.nextRaw, "utf8")) })),
  backupDir,
}, null, 2));
