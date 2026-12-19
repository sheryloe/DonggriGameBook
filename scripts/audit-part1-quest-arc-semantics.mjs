import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CHAPTER_IDS = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const CONTRACT = [
  { chapter: "CH01", quest: "qt_ch01_side_access", flag: "flag:quest_ch01_last_line_resolved", event: "EV_CH01_ROOFTOP_SIGNAL", choices: ["ch01_signal_keep_broadcast", "ch01_signal_cut_broadcast", "ch01_signal_rooftop_lure"] },
  { chapter: "CH01", quest: "qt_ch01_side_signal", flag: "flag:quest_ch01_signal_route_resolved", event: "EV_CH01_SIGNAL_CALIBRATION", choices: ["ch01_signal_precise", "ch01_signal_force"] },
  { chapter: "CH02", quest: "qt_ch02_side_scout", flag: "flag:quest_ch02_scout_resolved", event: "EV_CH02_ALLEY_SCOUT", choices: ["ch02_alley_cold", "ch02_alley_market"] },
  { chapter: "CH02", quest: "qt_ch02_side_diagnose", flag: "flag:quest_ch02_forged_record_resolved", event: "EV_CH02_BLACKMARKET_LEDGER", choices: ["ch02_ledger_take", "ch02_ledger_skip"] },
  { chapter: "CH03", quest: "qt_ch03_side_power", flag: "flag:quest_ch03_power_resolved", event: "EV_CH03_BLACKOUT_REPAIR", choices: ["ch03_blackout_fix", "ch03_blackout_bypass", "ch03_blackout_skip"] },
  { chapter: "CH03", quest: "qt_ch03_side_rescue", flag: "flag:quest_ch03_rescue_signal_resolved", event: "EV_CH03_RESCUE_DETOUR", choices: ["ch03_rescue_help", "ch03_rescue_mark"] },
  { chapter: "CH04", quest: "qt_ch04_side_rail", flag: "flag:quest_ch04_medical_rail_resolved", event: "EV_CH04_RAIL_JAM", choices: ["ch04_rail_continue", "ch04_rail_walk"] },
  { chapter: "CH04", quest: "qt_ch04_side_security", flag: "flag:quest_ch04_han_record_resolved", event: "EV_CH04_SECURITY_SWEEP", choices: ["ch04_security_clear", "ch04_security_copy"] },
  { chapter: "CH05", quest: "qt_ch05_side_signal", flag: "flag:quest_ch05_dokdo_signal_resolved", event: "EV_CH05_SIGNAL_RELAY", choices: ["ch05_signal_boost", "ch05_signal_cut"] },
  { chapter: "CH05", quest: "qt_ch05_side_containment", flag: "flag:quest_ch05_disclosure_scope_resolved", event: "EV_CH05_DATA_ACCESS", choices: ["ch05_data_record", "ch05_data_limited", "ch05_data_broadcast"], forbidden_choices: ["ch05_skip_core_prep"] },
];
const QUEST_TRACK_SHA = {
  CH01: "a2a450b14f206add75cb3b76de3837b2ffb2158826f24f76eeda88e228fe6dbc",
  CH02: "3e2d105f24bbbb29c0d89ed8e77ba5b8aa2f5ff05e0fa49dfea7106184c7560b",
  CH03: "d18082d47fd23446d7a16aec3e538b42b9f9a52ff53b119b7c641641b56c0a4e",
  CH04: "e8f3cb1ddc8b82971d0c3f7cf5d8aa8dbca6290affa69ad03ce725dc89bff86a",
  CH05: "2003c60da1be839a5caac81573321460d5708955be918987f5441a21076aeeb1",
};
const FROZEN_QUEST_FIELDS = [
  "quest_track_id",
  "kind",
  "title",
  "summary",
  "entry_event_id",
  "completion_event_id",
  "objective_ids",
  "reveal_cap",
  "unlock_when",
];
const ALLOWED_QUEST_FIELDS = new Set([...FROZEN_QUEST_FIELDS, "player_surface"]);
const parse = (relativePath) => JSON.parse(readFileSync(resolve(ROOT, relativePath), "utf8"));
const sha256Json = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

function frozenQuestProjection(quests) {
  return (quests ?? []).map((quest) => Object.fromEntries(
    Object.entries(quest).filter(([field]) => FROZEN_QUEST_FIELDS.includes(field)),
  ));
}

function findOne(rows, key, id) {
  const matches = (rows ?? []).filter((row) => row?.[key] === id);
  return matches.length === 1 ? matches[0] : null;
}

function flagEffectCount(choice, flag) {
  return (choice?.effects ?? []).filter((effect) => effect?.op === "set_flag" && effect?.target === flag && effect?.value === true).length;
}

function removeAndAddFlag(choice, flag) {
  choice.effects = (choice.effects ?? []).filter((effect) => !(effect?.op === "set_flag" && effect?.target === flag));
  choice.effects.push({ op: "set_flag", target: flag, value: true });
}

function materializeExpected(input) {
  for (const row of CONTRACT) {
    for (const chapter of [input.source[row.chapter], input.runtime.chapters[row.chapter]]) {
      const quest = findOne(chapter.quest_tracks, "quest_track_id", row.quest);
      for (const objectiveId of quest.objective_ids) findOne(chapter.objectives, "objective_id", objectiveId).complete_when = [row.flag];
      const event = findOne(chapter.events, "event_id", row.event);
      for (const choiceId of row.choices) removeAndAddFlag(findOne(event.choices, "choice_id", choiceId), row.flag);
    }
    const indexed = input.runtime.chapters[row.chapter].events_by_id[row.event];
    for (const choiceId of row.choices) removeAndAddFlag(findOne(indexed.choices, "choice_id", choiceId), row.flag);
  }
}

function audit(input) {
  const failures = [];
  let questCount = 0;
  let primaryCount = 0;
  let objectiveRows = 0;
  let producerChoices = 0;
  const conditions = new Set();

  for (const chapterId of CHAPTER_IDS) {
    const source = input.source[chapterId];
    const runtime = input.runtime.chapters[chapterId];
    questCount += source.quest_tracks?.length ?? 0;
    for (const quest of source.quest_tracks ?? []) {
      const unknownFields = Object.keys(quest).filter((field) => !ALLOWED_QUEST_FIELDS.has(field));
      if (unknownFields.length > 0) failures.push(`${chapterId}:${quest.quest_track_id}:unapproved_quest_metadata:${unknownFields.join(",")}`);
    }
    if (sha256Json(frozenQuestProjection(source.quest_tracks)) !== QUEST_TRACK_SHA[chapterId]) failures.push(`${chapterId}:quest_identity_order_or_copy_drift`);
    if (JSON.stringify(source.quest_tracks) !== JSON.stringify(runtime.quest_tracks)) failures.push(`${chapterId}:source_runtime_quest_drift`);
  }

  for (const row of CONTRACT) {
    primaryCount += 1;
    conditions.add(row.flag);
    const source = input.source[row.chapter];
    const runtime = input.runtime.chapters[row.chapter];
    const quest = findOne(source.quest_tracks, "quest_track_id", row.quest);
    if (!quest) { failures.push(`${row.quest}:quest_missing`); continue; }
    if (quest.kind !== "side" || quest.completion_event_id) failures.push(`${row.quest}:primary_role_drift`);
    for (const objectiveId of quest.objective_ids ?? []) {
      objectiveRows += 1;
      const sourceObjective = findOne(source.objectives, "objective_id", objectiveId);
      const runtimeObjective = findOne(runtime.objectives, "objective_id", objectiveId);
      if (!sourceObjective || !runtimeObjective) { failures.push(`${row.quest}:${objectiveId}:objective_missing`); continue; }
      if (JSON.stringify(sourceObjective.complete_when) !== JSON.stringify([row.flag])) failures.push(`${row.quest}:${objectiveId}:condition_drift`);
      if (JSON.stringify(sourceObjective.complete_when) !== JSON.stringify(runtimeObjective.complete_when)) failures.push(`${row.quest}:${objectiveId}:source_runtime_condition_drift`);
    }
    const sourceEvent = findOne(source.events, "event_id", row.event);
    const runtimeEvent = findOne(runtime.events, "event_id", row.event);
    const indexedEvent = runtime.events_by_id?.[row.event];
    if (!sourceEvent || !runtimeEvent || !indexedEvent) { failures.push(`${row.quest}:${row.event}:producer_event_missing`); continue; }
    const expectedChoiceOrder = [...row.choices, ...(row.forbidden_choices ?? [])];
    if (JSON.stringify(sourceEvent.choices?.map((choice) => choice.choice_id)) !== JSON.stringify(expectedChoiceOrder)) failures.push(`${row.event}:choice_order_drift`);
    for (const choiceId of row.choices) {
      producerChoices += 1;
      const sourceChoice = findOne(sourceEvent.choices, "choice_id", choiceId);
      const runtimeChoice = findOne(runtimeEvent.choices, "choice_id", choiceId);
      const indexedChoice = findOne(indexedEvent.choices, "choice_id", choiceId);
      if (!sourceChoice || !runtimeChoice || !indexedChoice) { failures.push(`${row.event}:${choiceId}:choice_missing`); continue; }
      for (const [surface, choice] of [["source", sourceChoice], ["runtime", runtimeChoice], ["indexed", indexedChoice]]) {
        const count = flagEffectCount(choice, row.flag);
        if (count !== 1) failures.push(`${row.event}:${choiceId}:${surface}:producer_count_${count}`);
      }
      if (JSON.stringify(sourceChoice.effects) !== JSON.stringify(runtimeChoice.effects) || JSON.stringify(sourceChoice.effects) !== JSON.stringify(indexedChoice.effects)) failures.push(`${row.event}:${choiceId}:source_runtime_effect_drift`);
    }
    for (const choiceId of row.forbidden_choices ?? []) {
      for (const [surface, event] of [["source", sourceEvent], ["runtime", runtimeEvent], ["indexed", indexedEvent]]) {
        const choice = findOne(event.choices, "choice_id", choiceId);
        if (!choice) failures.push(`${row.event}:${choiceId}:${surface}:forbidden_choice_missing`);
        else if ((choice.effects ?? []).some((effect) => effect?.target === row.flag)) failures.push(`${row.event}:${choiceId}:${surface}:forbidden_skip_resolves`);
      }
    }
  }

  if (questCount !== 27) failures.push(`inventory:quests:${questCount}`);
  if (primaryCount !== 10 || conditions.size !== 10 || objectiveRows !== 12 || producerChoices !== 23) failures.push(`inventory:contract:${primaryCount}:${conditions.size}:${objectiveRows}:${producerChoices}`);
  return { failures, questCount, primaryCount, conditionCount: conditions.size, objectiveRows, producerChoices };
}

const source = Object.fromEntries(CHAPTER_IDS.map((id) => [id, parse(`private/content/data/chapters/${id.toLowerCase()}.json`)]));
const input = { source: structuredClone(source), runtime: parse("public/runtime-content/game-content-pack.json") };
const fixtureArg = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
if (fixtureArg) {
  materializeExpected(input);
  const first = CONTRACT[0];
  if (fixtureArg === "--self-test-missing-producer") {
    const choice = findOne(findOne(input.source.CH01.events, "event_id", first.event).choices, "choice_id", first.choices[0]);
    choice.effects = choice.effects.filter((effect) => effect.target !== first.flag);
  } else if (fixtureArg === "--self-test-partial-choice") {
    const choice = findOne(findOne(input.source.CH03.events, "event_id", "EV_CH03_BLACKOUT_REPAIR").choices, "choice_id", "ch03_blackout_skip");
    choice.effects = choice.effects.filter((effect) => effect.target !== "flag:quest_ch03_power_resolved");
  } else if (fixtureArg === "--self-test-condition-drift") {
    const quest = findOne(input.source.CH02.quest_tracks, "quest_track_id", "qt_ch02_side_scout");
    findOne(input.source.CH02.objectives, "objective_id", quest.objective_ids[0]).complete_when = ["flag:fixture_drift"];
  } else if (fixtureArg === "--self-test-runtime-drift") {
    const event = input.runtime.chapters.CH04.events_by_id.EV_CH04_RAIL_JAM;
    findOne(event.choices, "choice_id", "ch04_rail_continue").effects.push({ op: "add_stat", target: "noise", value: 999 });
  } else if (fixtureArg === "--self-test-quest-identity-drift") {
    input.source.CH05.quest_tracks[0].title = "fixture drift";
  } else if (fixtureArg === "--self-test-unapproved-metadata") {
    input.source.CH05.quest_tracks[0].fixture_metadata = true;
  } else if (fixtureArg === "--self-test-forbidden-skip") {
    const event = findOne(input.source.CH05.events, "event_id", "EV_CH05_DATA_ACCESS");
    findOne(event.choices, "choice_id", "ch05_skip_core_prep").effects.push({ op: "set_flag", target: "flag:quest_ch05_disclosure_scope_resolved", value: true });
  } else {
    throw new Error(`unknown_self_test:${fixtureArg}`);
  }
  const report = audit(input);
  if (report.failures.length === 0) throw new Error(`fixture_not_rejected:${fixtureArg}`);
  console.log(JSON.stringify({ pass: true, expected_rejected: true, fixture: fixtureArg.slice(12), detected: report.failures }, null, 2));
  process.exit(0);
}

const report = audit(input);
console.log(JSON.stringify({
  schema: "donggrol.p1_quest_arc_semantics_audit.v1",
  pass: report.failures.length === 0,
  failures: report.failures,
  quests: report.questCount,
  primary_quests: report.primaryCount,
  exact_conditions: report.conditionCount,
  objective_rows: report.objectiveRows,
  exact_producer_choices: report.producerChoices,
  source_runtime_parity: report.failures.every((failure) => !failure.includes("source_runtime")),
  quest_ids_order_copy_frozen: report.failures.every((failure) => !failure.includes("quest_identity")),
  shared_runtime_checked: false,
  p2_p4_mutation_allowed: false,
  remaining_text_semantic_review: "open: objective display text was intentionally not changed in this no-prose stage",
}, null, 2));
if (report.failures.length > 0) process.exitCode = 1;
