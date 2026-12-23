#!/usr/bin/env node
/**
 * Apply the approved P1 narrative authority without changing existing IDs,
 * event order, or P2-P4 content data.
 *
 * Plan:  node scripts/ops-part1-narrative-authority.mjs
 * Apply: node scripts/ops-part1-narrative-authority.mjs --apply --confirm-part1-narrative-authority
 */

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CH01_PATH = join(ROOT, "private", "content", "data", "chapters", "ch01.json");
const CH02_PATH = join(ROOT, "private", "content", "data", "chapters", "ch02.json");
const NPC_PATH = join(ROOT, "private", "content", "data", "npc.registry.json");
const BACKUP_ROOT = String.raw`E:\DonggriPlatform_Asset\backups\DonggrolGameBook\2026-08-12\p1-four-layer-refactor\ops-attempts\narrative-authority`;
const APPLY = process.argv.includes("--apply");
const CONFIRMED = process.argv.includes("--confirm-part1-narrative-authority");

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function attemptId() {
  return `${new Date().toISOString().replace(/[-:.]/gu, "")}-${randomUUID().slice(0, 8)}`;
}

function readJson(path) {
  const raw = readFileSync(path, "utf8");
  return { path, raw, data: JSON.parse(raw) };
}

function event(chapter, eventId) {
  const found = chapter.events?.find((entry) => entry.event_id === eventId);
  if (!found) throw new Error(`missing_event:${eventId}`);
  return found;
}

function choice(targetEvent, choiceId) {
  const found = targetEvent.choices?.find((entry) => entry.choice_id === choiceId);
  if (!found) throw new Error(`missing_choice:${targetEvent.event_id}:${choiceId}`);
  return found;
}

function setExact(target, key, expected, replacement, source) {
  if (target[key] === replacement) return false;
  if (target[key] !== expected) {
    throw new Error(`authority_drift:${source}:${key}:${JSON.stringify(target[key])}`);
  }
  target[key] = replacement;
  return true;
}

function ensureNpcId(targetEvent, npcId) {
  targetEvent.npc_ids ??= [];
  if (targetEvent.npc_ids.includes(npcId)) return false;
  targetEvent.npc_ids.push(npcId);
  return true;
}

function ensureEffect(targetChoice, effect) {
  targetChoice.effects ??= [];
  if (targetChoice.effects.some((entry) =>
    entry.op === effect.op && entry.target === effect.target && entry.value === effect.value
  )) return false;
  targetChoice.effects.push(effect);
  return true;
}

function removeEffect(targetChoice, effect) {
  targetChoice.effects ??= [];
  const before = targetChoice.effects.length;
  targetChoice.effects = targetChoice.effects.filter((entry) => !(
    entry.op === effect.op && entry.target === effect.target && entry.value === effect.value
  ));
  return targetChoice.effects.length !== before;
}

function ensureSceneBlockBeforeSystem(targetEvent, block) {
  targetEvent.text.scene_blocks ??= [];
  if (targetEvent.text.scene_blocks.some((entry) => entry.block_id === block.block_id)) return false;
  const systemIndex = targetEvent.text.scene_blocks.findIndex((entry) => entry.kind === "system");
  const insertionIndex = systemIndex < 0 ? targetEvent.text.scene_blocks.length : systemIndex;
  targetEvent.text.scene_blocks.splice(insertionIndex, 0, block);
  return true;
}

const files = [readJson(CH01_PATH), readJson(CH02_PATH), readJson(NPC_PATH)];
const ch01 = files[0].data;
const ch02 = files[1].data;
const registry = files[2].data;
const changes = [];

if (!registry.npcs.some((npc) => npc.npc_id === "npc_support_writer")) {
  const insertionIndex = registry.npcs.findIndex((npc) => npc.npc_id === "npc_baek_dohyeong");
  if (insertionIndex < 0) throw new Error("missing_registry_anchor:npc_baek_dohyeong");
  registry.npcs.splice(insertionIndex, 0, {
    npc_id: "npc_support_writer",
    name_ko: "강민재",
    first_chapter: "CH01",
    role: "시민 제보 명단을 대조하던 계약 필자 / 생존 기록 증인",
    faction: "기록국 협력자",
    tone_keywords: ["관찰형", "건조한 유머", "이름에 대한 집착"],
    sample_lines: [
      "문장이 아니라 이름부터 맞춰야 해요. 빠진 사람은 문장 밖에서도 죽으니까.",
      "이 명단, 오탈자가 아닙니다. 누군가 일부러 이름을 비웠어요.",
      "제가 살아서 나가면 누가 지워졌는지 끝까지 대조하겠습니다."
    ]
  });
  changes.push("npc.registry:add:npc_support_writer");
}

const writer = event(ch01, "EV_CH01_WRITER_RESCUE");
if (setExact(writer, "title", "복도 끝의 생존자", "복도 끝의 강민재", writer.event_id)) changes.push(`${writer.event_id}:title`);
if (setExact(
  writer.text,
  "summary",
  "편집실 끝에 필자 한 명이 남아 있다. 데려가면 짐이 2 늘지만, 버리면 다음 방송에서 그의 이름도 사라진다.",
  "시민 제보 명단을 대조하던 계약 필자 강민재가 편집실 끝에 남아 있다. 데려가면 짐이 2 늘지만, 버리면 그가 확인한 누락 명단도 증언자를 잃는다.",
  writer.event_id
)) changes.push(`${writer.event_id}:summary`);
if (ensureNpcId(writer, "npc_support_writer")) changes.push(`${writer.event_id}:npc_ids`);
const rescueChoice = choice(writer, "ch01_writer_rescue");
const leaveChoice = choice(writer, "ch01_writer_leave");
if (setExact(rescueChoice, "label", "필자를 업고 함께 나간다", "강민재를 업고 함께 나간다", rescueChoice.choice_id)) changes.push(`${rescueChoice.choice_id}:label`);
if (setExact(
  rescueChoice,
  "preview",
  "강민재를 구조하고 누락 명단의 생존 증언자를 확보한다. 적재 무게가 2 늘고 윤해인 신뢰와 기록국 평판은 각각 1 오른다.",
  "필자 1명을 구조하고 적재 무게가 2 늘어난다. 윤해인 신뢰와 기록국 평판은 각각 1 오른다.",
  rescueChoice.choice_id
)) changes.push(`${rescueChoice.choice_id}:preview`);
if (setExact(leaveChoice, "label", "퇴로를 지키고 필자를 남긴다", "퇴로를 지키고 강민재를 남긴다", leaveChoice.choice_id)) changes.push(`${leaveChoice.choice_id}:label`);
if (setExact(
  leaveChoice,
  "preview",
  "이동 속도는 지키지만 강민재의 대조 원고만 회수한다. 기록국 평판과 연민 점수가 각각 1 내려가고 긴장이 1 오른다.",
  "이동 속도를 지키지만 기록국 평판이 1, 연민 점수가 1 내려가고 긴장이 1 오른다.",
  leaveChoice.choice_id
)) changes.push(`${leaveChoice.choice_id}:preview`);

const rescuedOutcome = event(ch01, "EV_CH01_AGENCY_OUTCOME_CH01_WRITER_RESCUE");
const leftOutcome = event(ch01, "EV_CH01_AGENCY_OUTCOME_CH01_WRITER_LEAVE");
for (const target of [rescuedOutcome, leftOutcome]) {
  if (ensureNpcId(target, "npc_support_writer")) changes.push(`${target.event_id}:npc_ids`);
}
if (setExact(rescuedOutcome.text, "summary", "생존자 1명·신뢰 1 상승을 얻고 적재 무게 2 상승을 내줬다.", "강민재가 누락 명단의 살아 있는 증인이 됐다. 적재 무게 2가 늘었지만 CH02에서 위조 기록을 대조할 사람이 생겼다.", rescuedOutcome.event_id)) changes.push(`${rescuedOutcome.event_id}:summary`);
if (setExact(leftOutcome.text, "summary", "얻은 것은 퇴로 속도 유지고, 치른 것은 기록국 평판 1 하락이다.", "강민재는 편집실에 남고 대조 원고만 가방에 실렸다. 이름이 지워진 방식은 남았지만 그것을 직접 증언할 사람은 없다.", leftOutcome.event_id)) changes.push(`${leftOutcome.event_id}:summary`);

const market = event(ch02, "EV_CH02_BLACKMARKET");
if (ensureNpcId(market, "npc_baek_dohyeong")) changes.push(`${market.event_id}:npc_ids`);
if (setExact(market.presentation, "art_key", "portrait_jung_noah", "bg_noryangjin_market", market.event_id)) changes.push(`${market.event_id}:ensemble_art`);
if (setExact(
  market.text,
  "summary",
  "정노아가 위조 검역패스 1장을 내민다. 정식 거래로 신뢰를 살릴지, 천막을 털어 당장 물자를 챙길지 정한다.",
  "정노아가 백도형 유통망에서 회수한 위조 검역패스 1장을 내민다. 정식 거래로 증거를 확보할지, 천막을 털어 유통망부터 무너뜨릴지 정한다.",
  market.event_id
)) changes.push(`${market.event_id}:summary`);
if (setExact(
  market.text,
  "carry_line",
  "정노아의 신뢰·암시장 평판·위조 흔적이 CH03 이후 검문과 거래 영수증에 남는다.",
  "백도형의 위조 권한은 여기서 끝난다. 확보한 패스와 장부는 이후 진짜 선별 규격을 추적하는 증거로만 남는다.",
  market.event_id
)) changes.push(`${market.event_id}:carry_line`);
if (ensureSceneBlockBeforeSystem(market, {
  block_id: "EV_CH02_BLACKMARKET_baek_accountability",
  kind: "dialogue",
  speaker_id: "npc_baek_dohyeong",
  speaker_label: "백도형",
  lines: [
    "문이 닫혔으니 나는 열쇠를 판 겁니다.",
    "그게 죄라면 문을 만든 쪽부터 물으시죠."
  ],
  emphasis: "백도형은 위조를 절차라고 부르며 책임을 더 큰 문 뒤로 밀어낸다."
})) changes.push(`${market.event_id}:baek_accountability_block`);
for (const targetChoice of market.choices) {
  if (removeEffect(targetChoice, { op: "set_flag", target: "flag:baek_dohyeong_network_disabled", value: true })) changes.push(`${targetChoice.choice_id}:move_baek_disabled_to_ledger`);
  if (removeEffect(targetChoice, { op: "set_flag", target: "flag:baek_dohyeong_resolved_p1", value: true })) changes.push(`${targetChoice.choice_id}:move_baek_resolved_to_ledger`);
}

const ledger = event(ch02, "EV_CH02_BLACKMARKET_LEDGER");
if (ensureNpcId(ledger, "npc_baek_dohyeong")) changes.push(`${ledger.event_id}:npc_ids`);
if (setExact(ledger, "title", "암시장 장부", "백도형의 위조 장부", ledger.event_id)) changes.push(`${ledger.event_id}:title`);
if (setExact(ledger.presentation, "art_key", "portrait_jung_noah", "bg_noryangjin_market", ledger.event_id)) changes.push(`${ledger.event_id}:ensemble_art`);
if (setExact(
  ledger.text,
  "summary",
  "검은 수면 주변으로 암시장 장부의 길이 갈라졌다. 지금 고른 쪽은 다음 권역의 부담으로 돌아올 것이다.",
  "백도형의 위조 장부에는 판매자 이름보다 먼저 ‘판매 불가 고객’ 표시가 반복된다. 장부를 공개 증거로 묶을지, 유통망만 끊고 퇴로를 지킬지 정한다.",
  ledger.event_id
)) changes.push(`${ledger.event_id}:summary`);
if (setExact(
  ledger.text,
  "carry_line",
  "암시장 장부 앞의 표식이 서로 다른 방향을 가리켰다. 젖은 천막이 늦은 숨을 낮게 눌렀다.",
  "백도형은 체계의 설계자가 아니라 배제 명단을 재판매한 사기꾼으로 끝난다. 장부의 인증 접두부만 다음 권역의 봉쇄 행정을 가리킨다.",
  ledger.event_id
)) changes.push(`${ledger.event_id}:carry_line`);
const ledgerTake = choice(ledger, "ch02_ledger_take");
const ledgerSkip = choice(ledger, "ch02_ledger_skip");
if (ensureSceneBlockBeforeSystem(ledger, {
  block_id: "EV_CH02_BLACKMARKET_LEDGER_baek_verdict",
  kind: "dialogue",
  speaker_id: "npc_baek_dohyeong",
  speaker_label: "백도형",
  lines: [
    "나는 사람들한테 희망을 판 거야.",
    "판매 불가 표시는 내가 만든 게 아닙니다."
  ],
  emphasis: "위조범의 변명은 개인 범죄를 끝내는 동시에 상위 선별 명단의 존재를 드러낸다."
})) changes.push(`${ledger.event_id}:baek_verdict_block`);
if (setExact(ledgerTake, "label", "암시장 천막촌에서 장부를 확인한다", "백도형 장부를 압수해 피해자 이름을 대조한다", ledgerTake.choice_id)) changes.push(`${ledgerTake.choice_id}:label`);
if (setExact(ledgerTake, "preview", "백도형 장부를 압수해 P2로 넘길 상위 인증 단서를 확보한다. 지하시장 평판과 진실 점수가 각각 1 오른다.", "암시장 천막촌에서 지하시장 평판 1과 진실 점수 1을 얻는다. 진실 공개 노선을 굳힌다.", ledgerTake.choice_id)) changes.push(`${ledgerTake.choice_id}:preview`);
if (ensureEffect(ledgerTake, { op: "set_flag", target: "flag:baek_ledger_seized", value: true })) changes.push(`${ledgerTake.choice_id}:ledger_seized`);
if (ensureEffect(ledgerTake, { op: "set_flag", target: "flag:p2_selection_prefix_clue", value: true })) changes.push(`${ledgerTake.choice_id}:p2_clue`);
if (ensureEffect(ledgerTake, { op: "set_flag", target: "flag:baek_dohyeong_network_disabled", value: true })) changes.push(`${ledgerTake.choice_id}:baek_disabled`);
if (ensureEffect(ledgerTake, { op: "set_flag", target: "flag:baek_dohyeong_resolved_p1", value: true })) changes.push(`${ledgerTake.choice_id}:baek_resolved`);
if (ensureEffect(ledgerTake, { op: "set_flag", target: "flag:baek_dohyeong_detained", value: true })) changes.push(`${ledgerTake.choice_id}:baek_detained`);
if (setExact(ledgerSkip, "label", "퇴로 표시를 노리고 장부를 확인한다", "백도형의 위조 설비만 무력화하고 철수한다", ledgerSkip.choice_id)) changes.push(`${ledgerSkip.choice_id}:label`);
if (setExact(ledgerSkip, "preview", "백도형의 위조 권한과 설비는 끝내지만 장부는 확보하지 못한다. 잠실 상층 평판 1을 얻고 진실 점수 1을 치른다.", "암시장 천막촌에서 잠실 상층 평판 1을 얻고 진실 점수 1을 치른다. 침묵 노선을 굳힌다.", ledgerSkip.choice_id)) changes.push(`${ledgerSkip.choice_id}:preview`);
if (ensureEffect(ledgerSkip, { op: "set_flag", target: "flag:baek_forge_destroyed", value: true })) changes.push(`${ledgerSkip.choice_id}:forge_destroyed`);
if (ensureEffect(ledgerSkip, { op: "set_flag", target: "flag:baek_dohyeong_network_disabled", value: true })) changes.push(`${ledgerSkip.choice_id}:baek_disabled`);
if (ensureEffect(ledgerSkip, { op: "set_flag", target: "flag:baek_dohyeong_resolved_p1", value: true })) changes.push(`${ledgerSkip.choice_id}:baek_resolved`);
if (ensureEffect(ledgerSkip, { op: "set_flag", target: "flag:baek_dohyeong_expelled", value: true })) changes.push(`${ledgerSkip.choice_id}:baek_expelled`);

const outputs = files.map((entry) => ({
  ...entry,
  nextRaw: `${JSON.stringify(entry.data, null, 2)}\n`
}));
const changedFiles = outputs.filter((entry) => entry.raw !== entry.nextRaw);

if (APPLY && !CONFIRMED) throw new Error("missing_confirmation:--confirm-part1-narrative-authority");

let backupDir = null;
const manifestFiles = [];
if (APPLY && changedFiles.length > 0) {
  backupDir = join(BACKUP_ROOT, attemptId());
  mkdirSync(backupDir, { recursive: true });
  for (const entry of changedFiles) {
    const backup = join(backupDir, basename(entry.path));
    copyFileSync(entry.path, backup);
    const beforeSha256 = sha256(entry.raw);
    const backupSha256 = sha256(readFileSync(backup));
    if (beforeSha256 !== backupSha256) throw new Error(`backup_hash_mismatch:${entry.path}`);
    manifestFiles.push({ source: entry.path, backup, beforeSha256, backupSha256 });
  }
  writeFileSync(join(backupDir, "manifest.prechange.json"), `${JSON.stringify({
    schema: "donggrol.p1_narrative_authority.v1",
    status: "backed-up-prechange",
    changes,
    files: manifestFiles
  }, null, 2)}\n`, "utf8");

  for (const entry of changedFiles) writeFileSync(entry.path, entry.nextRaw, "utf8");
  for (const item of manifestFiles) item.afterSha256 = sha256(readFileSync(item.source));
  writeFileSync(join(backupDir, "manifest.json"), `${JSON.stringify({
    schema: "donggrol.p1_narrative_authority.v1",
    status: "applied",
    changes,
    files: manifestFiles
  }, null, 2)}\n`, "utf8");
}

console.log(JSON.stringify({
  schema: "donggrol.p1_narrative_authority.v1",
  mode: APPLY ? "apply" : "plan",
  pass: true,
  changedFiles: changedFiles.map((entry) => entry.path),
  changes,
  backupDir,
  p2P4ContentFilesMutated: 0
}, null, 2));
