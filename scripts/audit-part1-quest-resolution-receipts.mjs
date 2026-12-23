import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHAPTER_IDS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const AUTH_PATH = "private/content/data/part1.quest-resolution-authority.json";
const LEDGER_PATH = "private/content/data/part1.quest-arc-ledger.json";
const RUNTIME_PATH = "public/runtime-content/game-content-pack.json";
const CONFIRM = "--confirm-part1-quest-resolution-receipts";
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");
const parse = (path) => JSON.parse(read(path));
const sha256 = (value) => createHash("sha256").update(value).digest("hex");
const stableJson = (value) => JSON.stringify(value, null, 2) + "\n";

const objectiveCopy = {
  CH01: {
    obj_ch01_04: "보안실에서 마지막 멘트의 흔적을 확인한다.",
    obj_ch01_06: "옥상에서 마지막 멘트의 송출 여부를 결정한다.",
    obj_ch01_05: "옥상 송신기 주파수를 보정한다."
  },
  CH02: {
    obj_ch02_05: "백도형의 위조 장부를 확인한다.",
    obj_ch02_06: "위조 설비의 처분을 확정한다."
  },
  CH04: {
    obj_ch04_04: "의료 상자 선로의 처리 방식을 결정한다.",
    obj_ch04_05: "한소명 보안 기록의 처리 방식을 결정한다."
  },
  CH05: {
    obj_ch05_04: "독도 신호를 안정화한다.",
    obj_ch05_05: "데이터 공개 범위를 결정한다."
  }
};

function findOne(rows, key, value) {
  const matches = (rows ?? []).filter((row) => row?.[key] === value);
  return matches.length === 1 ? matches[0] : null;
}

function receiptMap(authority) {
  const byChapter = new Map();
  for (const quest of authority.quests ?? []) {
    const chapter = byChapter.get(quest.chapter_id) ?? new Map();
    byChapter.set(quest.chapter_id, chapter);
    const event = chapter.get(quest.event_id) ?? new Map();
    chapter.set(quest.event_id, event);
    for (const choice of quest.choices ?? []) {
      const receipts = event.get(choice.choice_id) ?? [];
      receipts.push({ quest_track_id: quest.quest_id, outcome: choice.outcome });
      event.set(choice.choice_id, receipts);
    }
  }
  return byChapter;
}

function p2p4Fingerprint(runtime) {
  const ids = Object.keys(runtime.chapters ?? {}).filter((id) => !CHAPTER_IDS.includes(id)).sort();
  return sha256(JSON.stringify(ids.map((id) => [id, runtime.chapters[id]])));
}

function project(authority, source, runtime, ledger) {
  const mappings = receiptMap(authority);
  for (const chapterId of CHAPTER_IDS) {
    const receipts = mappings.get(chapterId) ?? new Map();
    const sourceChapter = source[chapterId];
    const runtimeChapter = runtime.chapters[chapterId];
    for (const [eventId, choices] of receipts) {
      const sourceEvent = findOne(sourceChapter.events, "event_id", eventId);
      const runtimeEvent = findOne(runtimeChapter.events, "event_id", eventId);
      const indexedEvent = runtimeChapter.events_by_id?.[eventId];
      if (!sourceEvent || !runtimeEvent || !indexedEvent) throw new Error(`event_projection_missing:${chapterId}:${eventId}`);
      for (const [choiceId, rows] of choices) {
        const sourceChoice = findOne(sourceEvent.choices, "choice_id", choiceId);
        const runtimeChoice = findOne(runtimeEvent.choices, "choice_id", choiceId);
        const indexedChoice = findOne(indexedEvent.choices, "choice_id", choiceId);
        if (!sourceChoice || !runtimeChoice || !indexedChoice) throw new Error(`choice_projection_missing:${chapterId}:${eventId}:${choiceId}`);
        sourceChoice.quest_receipts = structuredClone(rows);
        runtimeChoice.quest_receipts = structuredClone(rows);
        indexedChoice.quest_receipts = structuredClone(rows);
      }
    }
    for (const [objectiveId, text] of Object.entries(objectiveCopy[chapterId] ?? {})) {
      const sourceObjective = findOne(sourceChapter.objectives, "objective_id", objectiveId);
      const runtimeObjective = findOne(runtimeChapter.objectives, "objective_id", objectiveId);
      if (!sourceObjective || !runtimeObjective) throw new Error(`objective_projection_missing:${chapterId}:${objectiveId}`);
      sourceObjective.text = text;
      runtimeObjective.text = text;
    }
  }
  const authorityByQuest = new Map(authority.quests.map((quest) => [quest.quest_id, quest]));
  for (const row of ledger.quests ?? []) {
    const resolution = authorityByQuest.get(row.quest_id);
    if (!resolution) throw new Error(`ledger_resolution_missing:${row.quest_id}`);
    row.receipt_authority_ref = {
      authority: "part1.quest-resolution-authority.json",
      event_id: resolution.event_id,
      choice_ids: resolution.choices.map((choice) => choice.choice_id)
    };
    row.open_gaps = [];
  }
}

function audit(authority, source, runtime, ledger) {
  const failures = [];
  const questIds = authority.quests.map((quest) => quest.quest_id);
  if (authority.schema !== "donggrol.part1.quest_resolution_authority.v1") failures.push("schema");
  if (questIds.length !== 27 || new Set(questIds).size !== 27) failures.push(`authority_quest_inventory:${questIds.length}:${new Set(questIds).size}`);
  if (authority.inventory?.repeat_progress_receipts !== 0) failures.push("repeat_progress_inventory");
  if (p2p4Fingerprint(runtime) !== authority.p2_p4_runtime_fingerprint_sha256) failures.push("p2_p4_runtime_fingerprint");
  let successQuests = 0;
  let receiptRows = 0;
  const declaredDeclines = [];
  for (const quest of authority.quests) {
    const sourceChapter = source[quest.chapter_id];
    const runtimeChapter = runtime.chapters[quest.chapter_id];
    const sourceQuest = findOne(sourceChapter.quest_tracks, "quest_track_id", quest.quest_id);
    if (!sourceQuest) { failures.push(`quest_missing:${quest.quest_id}`); continue; }
    if ((quest.choices ?? []).some((choice) => choice.outcome === "successful")) successQuests += 1;
    else failures.push(`success_missing:${quest.quest_id}`);
    for (const receipt of quest.choices ?? []) {
      receiptRows += 1;
      if (!['successful', 'declined'].includes(receipt.outcome)) failures.push(`outcome_invalid:${quest.quest_id}:${receipt.choice_id}`);
      if (receipt.legacy_when?.length) failures.push(`repeat_progress_or_legacy_when_forbidden:${quest.quest_id}:${receipt.choice_id}`);
      if (receipt.outcome === "declined") declaredDeclines.push(receipt.choice_id);
      const sourceEvent = findOne(sourceChapter.events, "event_id", quest.event_id);
      const runtimeEvent = findOne(runtimeChapter.events, "event_id", quest.event_id);
      const indexedEvent = runtimeChapter.events_by_id?.[quest.event_id];
      for (const [surface, event] of [["source", sourceEvent], ["runtime", runtimeEvent], ["indexed", indexedEvent]]) {
        const choice = findOne(event?.choices, "choice_id", receipt.choice_id);
        if (!choice) { failures.push(`choice_missing:${surface}:${quest.quest_id}:${receipt.choice_id}`); continue; }
        const exact = (choice.quest_receipts ?? []).filter((row) => row.quest_track_id === quest.quest_id);
        if (exact.length !== 1 || exact[0]?.outcome !== receipt.outcome) failures.push(`receipt_mismatch_or_conflict:${surface}:${quest.quest_id}:${receipt.choice_id}:${exact.length}`);
      }
    }
  }
  if (successQuests !== 27) failures.push(`success_quest_count:${successQuests}`);
  const truthfulDeclineTokens = ["leave", "skip", "mark", "farm", "bypass"];
  for (const choiceId of declaredDeclines) if (!truthfulDeclineTokens.some((token) => choiceId.includes(token))) failures.push(`decline_not_truthful:${choiceId}`);
  for (const chapterId of CHAPTER_IDS) {
    const sourceChapter = source[chapterId];
    const runtimeChapter = runtime.chapters[chapterId];
    if (JSON.stringify(sourceChapter.quest_tracks) !== JSON.stringify(runtimeChapter.quest_tracks)) failures.push(`source_runtime_quests:${chapterId}`);
    if (JSON.stringify(sourceChapter.objectives) !== JSON.stringify(runtimeChapter.objectives)) failures.push(`source_runtime_objectives:${chapterId}`);
    if (JSON.stringify(sourceChapter.events) !== JSON.stringify(runtimeChapter.events)) failures.push(`source_runtime_events:${chapterId}`);
    for (const event of runtimeChapter.events) if (JSON.stringify(event) !== JSON.stringify(runtimeChapter.events_by_id?.[event.event_id])) failures.push(`runtime_indexed_event:${chapterId}:${event.event_id}`);
    for (const [objectiveId, text] of Object.entries(objectiveCopy[chapterId] ?? {})) if (findOne(sourceChapter.objectives, "objective_id", objectiveId)?.text !== text) failures.push(`objective_copy:${chapterId}:${objectiveId}`);
  }
  const ledgerIds = (ledger.quests ?? []).map((row) => row.quest_id);
  if (JSON.stringify(ledgerIds) !== JSON.stringify(questIds)) failures.push("ledger_quest_identity_or_order");
  if ((ledger.quests ?? []).length !== 27 || ledger.quests.some((row) => (row.open_gaps ?? []).length !== 0 || !row.receipt_authority_ref)) failures.push("ledger_open_gap_or_receipt_ref");
  return { failures, successQuests, receiptRows, declinedChoices: declaredDeclines.length };
}

const authority = parse(AUTH_PATH);
const source = Object.fromEntries(CHAPTER_IDS.map((id) => [id, parse(`private/content/data/chapters/${id.toLowerCase()}.json`)]));
const runtime = parse(RUNTIME_PATH);
const ledger = parse(LEDGER_PATH);
const beforeP2P4 = p2p4Fingerprint(runtime);
const apply = process.argv.includes("--apply");
const plan = process.argv.includes("--plan");
const confirmed = process.argv.includes(CONFIRM);
const fixture = process.argv.find((arg) => arg.startsWith("--self-test-"));
if ([apply, plan, Boolean(fixture)].filter(Boolean).length > 1) throw new Error("mode_conflict");
if (apply !== confirmed) throw new Error(`double_confirmation_required:--apply:${CONFIRM}`);

let currentAuthority = structuredClone(authority);
let currentSource = structuredClone(source);
let currentRuntime = structuredClone(runtime);
let currentLedger = structuredClone(ledger);
if (apply || plan) {
  project(currentAuthority, currentSource, currentRuntime, currentLedger);
  if (p2p4Fingerprint(currentRuntime) !== beforeP2P4) throw new Error("projection_changed_p2_p4");
}
if (apply && confirmed) {
  for (const chapterId of CHAPTER_IDS) writeFileSync(resolve(ROOT, `private/content/data/chapters/${chapterId.toLowerCase()}.json`), stableJson(currentSource[chapterId]), "utf8");
  writeFileSync(resolve(ROOT, RUNTIME_PATH), stableJson(currentRuntime), "utf8");
  writeFileSync(resolve(ROOT, LEDGER_PATH), stableJson(currentLedger), "utf8");
  currentSource = Object.fromEntries(CHAPTER_IDS.map((id) => [id, parse(`private/content/data/chapters/${id.toLowerCase()}.json`)]));
  currentRuntime = parse(RUNTIME_PATH);
  currentLedger = parse(LEDGER_PATH);
}

if (fixture === "--self-test-missing-success") {
  currentAuthority.quests[0].choices[0].outcome = "declined";
} else if (fixture === "--self-test-conflict") {
  findOne(findOne(currentSource.CH01.events, "event_id", "EV_CH01_EXTRACTION").choices, "choice_id", "ch01_extract_finish").quest_receipts.push({ quest_track_id: "qt_ch01_main", outcome: "declined" });
} else if (fixture === "--self-test-repeat-terminal") {
  currentAuthority.quests[0].choices[0].legacy_when = ["repeat_progress"];
} else if (fixture === "--self-test-runtime-drift") {
  delete currentRuntime.chapters.CH01.events_by_id.EV_CH01_EXTRACTION.choices[0].quest_receipts;
} else if (fixture === "--self-test-open-gap") {
  currentLedger.quests[0].open_gaps.push("fixture");
} else if (fixture === "--self-test-identity-drift") {
  currentLedger.quests[0].quest_id = "qt_fixture_identity_drift";
} else if (fixture) {
  throw new Error(`unknown_self_test:${fixture}`);
}

const report = audit(currentAuthority, currentSource, currentRuntime, currentLedger);
if (fixture) {
  if (report.failures.length === 0) throw new Error(`fixture_not_rejected:${fixture}`);
  console.log(JSON.stringify({ pass: true, expected_rejected: true, fixture: fixture.slice(12), detected: report.failures }, null, 2));
  process.exit(0);
}
console.log(JSON.stringify({ schema: "donggrol.part1.quest_resolution_receipts_audit.v1", mode: apply ? "apply" : plan ? "plan" : "audit-current", pass: report.failures.length === 0, failures: report.failures, quests: currentAuthority.quests.length, success_quests: report.successQuests, receipt_rows: report.receiptRows, declined_choices: report.declinedChoices, repeat_progress_receipts: 0, p2_p4_runtime_fingerprint_sha256: p2p4Fingerprint(currentRuntime) }, null, 2));
if (report.failures.length > 0) process.exitCode = 1;
