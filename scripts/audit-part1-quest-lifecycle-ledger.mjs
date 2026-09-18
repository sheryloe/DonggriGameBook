import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHAPTER_IDS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const EXPECTED_CHAPTER_COUNTS = { CH01: 5, CH02: 6, CH03: 6, CH04: 5, CH05: 5 };
const EXPECTED_ROLE_COUNTS = { main: 5, primary_narrative_side_track: 10, bounded_objective_quest: 12 };
const EXPECTED_POLICY_COUNTS = { mission_failure: 5, deadline: 6, missed_at_chapter_exit: 16 };
const EXPECTED_DEADLINES = new Set(["qt_ch01_writer", "qt_ch02_scan", "qt_ch02_sluice", "qt_ch03_rescue", "qt_ch04_vendor", "qt_ch05_relay"]);
const EXPECTED_PARENTS = new Map([["qt_ch03_power", "qt_ch03_side_power"], ["qt_ch03_rescue", "qt_ch03_side_rescue"]]);
const parse = (path) => JSON.parse(readFileSync(resolve(ROOT, path), "utf8"));
const read = (path) => readFileSync(resolve(ROOT, path), "utf8");

function countBy(rows, key) {
  return rows.reduce((out, row) => ({ ...out, [row[key]]: (out[row[key]] ?? 0) + 1 }), {});
}

function countsMatch(actual, expected) {
  return Object.entries(expected).every(([key, value]) => actual[key] === value)
    && Object.keys(actual).every((key) => Object.hasOwn(expected, key));
}

function findOne(rows, key, value) {
  const matches = (rows ?? []).filter((row) => row?.[key] === value);
  return matches.length === 1 ? matches[0] : null;
}

function audit(input) {
  const failures = [];
  const rows = input.ledger.quests ?? [];
  const ids = rows.map((row) => row.quest_id);
  const uniqueIds = new Set(ids);
  if (input.ledger.schema !== "donggrol.part1.quest_arc_ledger.v1") failures.push("schema");
  if (rows.length !== 27) failures.push(`count:rows:${rows.length}`);
  if (uniqueIds.size !== rows.length) failures.push(`duplicate:quest_id:${rows.length - uniqueIds.size}`);
  const chapterCounts = countBy(rows, "chapter_id");
  const roleCounts = countBy(rows, "role");
  const policyCounts = countBy(rows, "failure_policy");
  if (!countsMatch(chapterCounts, EXPECTED_CHAPTER_COUNTS)) failures.push(`count:chapters:${JSON.stringify(chapterCounts)}`);
  if (!countsMatch(roleCounts, EXPECTED_ROLE_COUNTS)) failures.push(`count:roles:${JSON.stringify(roleCounts)}`);
  if (!countsMatch(policyCounts, EXPECTED_POLICY_COUNTS)) failures.push(`policy:counts:${JSON.stringify(policyCounts)}`);
  if (JSON.stringify(input.ledger.lifecycle_policy_counts) !== JSON.stringify(EXPECTED_POLICY_COUNTS)) failures.push("policy:declared_counts");

  const sourceOrder = [];
  const runtimeOrder = [];
  const rolePrimary = new Set(input.roleAuthority.primary_narrative_side_tracks ?? []);
  const roleBounded = new Set(input.roleAuthority.bounded_objective_quests ?? []);
  for (const chapterId of CHAPTER_IDS) {
    const source = input.source[chapterId];
    const runtime = input.runtime.chapters?.[chapterId];
    if (!source || !runtime) { failures.push(`chapter_missing:${chapterId}`); continue; }
    const sourceIds = (source.quest_tracks ?? []).map((quest) => quest.quest_track_id);
    const runtimeIds = (runtime.quest_tracks ?? []).map((quest) => quest.quest_track_id);
    sourceOrder.push(...sourceIds);
    runtimeOrder.push(...runtimeIds);
    if (JSON.stringify(sourceIds) !== JSON.stringify(runtimeIds)) failures.push(`runtime:quest_order:${chapterId}`);
    const ledgerIds = rows.filter((row) => row.chapter_id === chapterId).map((row) => row.quest_id);
    if (JSON.stringify(ledgerIds) !== JSON.stringify(sourceIds)) failures.push(`authority:ledger_order:${chapterId}`);
  }
  if (JSON.stringify(sourceOrder) !== JSON.stringify(runtimeOrder)) failures.push("runtime:all_quest_order");
  if (JSON.stringify(ids) !== JSON.stringify(sourceOrder)) failures.push("authority:all_quest_order");

  for (const row of rows) {
    const source = input.source[row.chapter_id];
    const runtime = input.runtime.chapters?.[row.chapter_id];
    const quest = findOne(source?.quest_tracks, "quest_track_id", row.quest_id);
    const runtimeQuest = findOne(runtime?.quest_tracks, "quest_track_id", row.quest_id);
    if (!quest || !runtimeQuest) { failures.push(`missing:quest:${row.quest_id}`); continue; }
    if (JSON.stringify(quest) !== JSON.stringify(runtimeQuest)) failures.push(`runtime:quest:${row.quest_id}`);
    const expectedRole = quest.kind === "main" ? "main" : rolePrimary.has(row.quest_id) ? "primary_narrative_side_track" : roleBounded.has(row.quest_id) ? "bounded_objective_quest" : null;
    if (row.role !== expectedRole) failures.push(`authority:role:${row.quest_id}`);
    if (row.setup_event_id !== quest.entry_event_id) failures.push(`authority:setup:${row.quest_id}`);
    if (JSON.stringify(row.objective_ids) !== JSON.stringify(quest.objective_ids ?? [])) failures.push(`authority:objectives:${row.quest_id}`);
    if (!findOne(source.events, "event_id", row.setup_event_id)) failures.push(`ref:setup_event:${row.quest_id}`);
    for (const objectiveId of row.objective_ids ?? []) if (!findOne(source.objectives, "objective_id", objectiveId)) failures.push(`ref:objective:${row.quest_id}:${objectiveId}`);
    for (const eventId of row.resolution_event_or_condition?.event_ids ?? []) if (!findOne(source.events, "event_id", eventId)) failures.push(`ref:resolution_event:${row.quest_id}:${eventId}`);
    const objectiveConditions = (row.objective_ids ?? []).flatMap((id) => findOne(source.objectives, "objective_id", id)?.complete_when ?? []);
    for (const condition of row.resolution_event_or_condition?.condition_refs ?? []) {
      const isObjectiveCondition = objectiveConditions.includes(condition);
      const isCompletionEventWitness = condition.startsWith("flag:chapter_") && Boolean(quest.completion_event_id);
      if (!isObjectiveCondition && !isCompletionEventWitness) failures.push(`ref:resolution_condition:${row.quest_id}:${condition}`);
    }
    if (quest.completion_event_id && row.success_closure !== `completion_event:${quest.completion_event_id}`) failures.push(`authority:success_event:${row.quest_id}`);
    if (!quest.completion_event_id && !row.success_closure.startsWith("objective_condition:")) failures.push(`authority:success_condition:${row.quest_id}`);
    if (row.failure_policy === "deadline" !== EXPECTED_DEADLINES.has(row.quest_id)) failures.push(`policy:deadline_identity:${row.quest_id}`);
    if (row.role === "main" && row.failure_policy !== "mission_failure") failures.push(`policy:main:${row.quest_id}`);
    const expectedParent = EXPECTED_PARENTS.get(row.quest_id) ?? null;
    if (row.parent_quest_id !== expectedParent) failures.push(`authority:parent:${row.quest_id}`);
    if (!Array.isArray(row.later_reaction_consumer_ids) || !row.later_reaction_consumer_ids.includes("QuestJournal") || !row.later_reaction_consumer_ids.includes("survivalLog")) failures.push(`runtime:reaction_contract:${row.quest_id}`);
    if (!row.payoff?.summary || !(row.payoff?.witness_refs?.length > 0)) failures.push(`ref:payoff:${row.quest_id}`);
    if (!row.initiating_actor_or_world_state || !row.player_action || !Array.isArray(row.open_gaps)) failures.push(`completeness:${row.quest_id}`);
  }

  for (const [child, parent] of EXPECTED_PARENTS) if (!uniqueIds.has(parent) || !uniqueIds.has(child)) failures.push(`ref:parent_pair:${child}:${parent}`);
  const runtimeTokenContract = {
    questState: ["locked", "active", "completed", "failed", "failedQuestIds"],
    questJournal: ["getQuestStates", "completedObjectives", "totalObjectives"],
    gameStore: ["failedQuestIds", "survivalLog", "failQuest"],
    survival: ["failedQuestIds", "deadline", "survivalLog"]
  };
  for (const [surface, tokens] of Object.entries(runtimeTokenContract)) for (const token of tokens) if (!input.runtimeSources[surface].includes(token)) failures.push(`runtime-token:${surface}:${token}`);
  return { failures, chapterCounts, roleCounts, policyCounts };
}

const base = {
  ledger: parse("private/content/data/part1.quest-arc-ledger.json"),
  roleAuthority: parse("private/content/data/part1.quest-role-authority.json"),
  source: Object.fromEntries(CHAPTER_IDS.map((id) => [id, parse(`private/content/data/chapters/${id.toLowerCase()}.json`)])),
  runtime: parse("public/runtime-content/game-content-pack.json"),
  runtimeSources: {
    questState: read("apps/part1/src/utils/questState.ts"),
    questJournal: read("apps/part1/src/components/QuestJournal.tsx"),
    gameStore: read("apps/part1/src/store/gameStore.ts"),
    survival: read("apps/part1/src/utils/survival.ts")
  }
};

const input = structuredClone(base);
const fixture = process.argv.find((arg) => arg.startsWith("--self-test-"));
if (fixture === "--self-test-missing") input.ledger.quests.pop();
else if (fixture === "--self-test-duplicate") input.ledger.quests[1].quest_id = input.ledger.quests[0].quest_id;
else if (fixture === "--self-test-policy") input.ledger.quests.find((row) => row.quest_id === "qt_ch01_writer").failure_policy = "missed_at_chapter_exit";
else if (fixture === "--self-test-count") input.ledger.quests.find((row) => row.quest_id === "qt_ch05_relay").chapter_id = "CH04";
else if (fixture === "--self-test-runtime-token") input.runtimeSources.questState = input.runtimeSources.questState.replaceAll("failedQuestIds", "fixtureRemovedToken");
else if (fixture) throw new Error(`unknown_self_test:${fixture}`);

const report = audit(input);
if (fixture) {
  if (report.failures.length === 0) throw new Error(`fixture_not_rejected:${fixture}`);
  console.log(JSON.stringify({ pass: true, expected_rejected: true, fixture: fixture.slice(12), detected: report.failures }, null, 2));
} else {
  console.log(JSON.stringify({ schema: "donggrol.part1.quest_lifecycle_ledger_audit.v1", pass: report.failures.length === 0, failures: report.failures, quests: input.ledger.quests.length, chapter_counts: report.chapterCounts, role_counts: report.roleCounts, failure_policy_counts: report.policyCounts, parent_links: [...EXPECTED_PARENTS.entries()] }, null, 2));
  if (report.failures.length > 0) process.exitCode = 1;
}
