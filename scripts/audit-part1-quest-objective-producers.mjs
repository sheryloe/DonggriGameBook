import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const parse = (relativePath) => JSON.parse(readFileSync(resolve(ROOT, relativePath), "utf8"));
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const sourceChapters = Object.fromEntries(chapterIds.map((id, index) => [id, parse(`private/content/data/chapters/ch${String(index + 1).padStart(2, "0")}.json`)]));
const runtimePack = parse("public/runtime-content/game-content-pack.json");

function collectEffects(value, eventId, rows = []) {
  if (Array.isArray(value)) for (const child of value) collectEffects(child, eventId, rows);
  else if (value && typeof value === "object") {
    if (typeof value.op === "string" && typeof value.target === "string") rows.push({ event_id: eventId, op: value.op, target: value.target, value: value.value });
    for (const child of Object.values(value)) collectEffects(child, eventId, rows);
  }
  return rows;
}
function conditionHasProducer(condition, effects) {
  const part = String(condition).split("|")[0].trim();
  const match = part.match(/^((?:flag|item|loot|stat):[A-Za-z0-9_.-]+)(?:\s*(?:<=|>=|==|=|<|>)\s*.+)?$/u);
  if (!match) return true;
  const target = match[1];
  if (target.startsWith("flag:")) return effects.some((effect) => effect.op === "set_flag" && effect.target === target && effect.value === true);
  if (target.startsWith("item:") || target.startsWith("loot:")) return effects.some((effect) => ["grant_item", "grant_loot_table"].includes(effect.op) && effect.target === target && Number(effect.value) > 0);
  if (target.startsWith("stat:")) return effects.some((effect) => ["add_stat", "set_value"].includes(effect.op) && effect.target === target);
  return true;
}
function audit(input) {
  const failures = [];
  let objectiveDerived = 0;
  let conditions = 0;
  let producerWitnesses = 0;
  for (const chapterId of chapterIds) {
    const source = input.sourceChapters[chapterId];
    const runtime = input.runtimePack.chapters[chapterId];
    const effects = (source.events ?? []).flatMap((event) => collectEffects(event, event.event_id));
    const sourceObjectives = new Map((source.objectives ?? []).map((objective) => [objective.objective_id, objective]));
    const runtimeObjectives = new Map((runtime.objectives ?? []).map((objective) => [objective.objective_id, objective]));
    for (const quest of source.quest_tracks ?? []) {
      if (quest.completion_event_id) continue;
      objectiveDerived += 1;
      for (const objectiveId of quest.objective_ids ?? []) {
        const objective = sourceObjectives.get(objectiveId);
        const runtimeObjective = runtimeObjectives.get(objectiveId);
        if (!objective || !runtimeObjective) { failures.push(`${chapterId}:${quest.quest_track_id}:${objectiveId}:objective_missing`); continue; }
        if (JSON.stringify(objective.complete_when) !== JSON.stringify(runtimeObjective.complete_when)) failures.push(`${chapterId}:${objectiveId}:source_runtime_condition_drift`);
        for (const condition of objective.complete_when ?? []) {
          conditions += 1;
          if (!conditionHasProducer(condition, effects)) failures.push(`${chapterId}:${quest.quest_track_id}:${condition}:producer_missing`);
          else producerWitnesses += 1;
        }
      }
    }
  }
  if (objectiveDerived !== 10 || conditions !== 12) failures.push(`inventory:${objectiveDerived}:${conditions}`);
  return { failures, objectiveDerived, conditions, producerWitnesses };
}

const input = { sourceChapters: structuredClone(sourceChapters), runtimePack: structuredClone(runtimePack) };
let fixture = null;
if (process.argv.includes("--self-test-missing-producer")) {
  fixture = "missing-producer";
  const event = input.sourceChapters.CH01.events.find((row) => row.event_id === "EV_CH01_PATROL_AMBUSH");
  event.combat.victory_effects = event.combat.victory_effects.filter((effect) => effect.target !== "flag:ch01_patrol_cleared");
} else if (process.argv.includes("--self-test-condition-drift")) {
  fixture = "condition-drift";
  input.sourceChapters.CH03.objectives.find((row) => row.objective_id === "obj_ch03_05").complete_when = ["flag:missing_fixture"];
} else if (process.argv.includes("--self-test-runtime-drift")) {
  fixture = "runtime-drift";
  input.runtimePack.chapters.CH04.objectives.find((row) => row.objective_id === "obj_ch04_05").complete_when = ["flag:runtime_fixture"];
}
const report = audit(input);
if (fixture) {
  if (report.failures.length === 0) throw new Error(`fixture_not_rejected:${fixture}`);
  console.log(JSON.stringify({ pass: true, expected_rejected: true, fixture, detected: report.failures }, null, 2));
  process.exit(0);
}
console.log(JSON.stringify({ pass: report.failures.length === 0, failures: report.failures, objective_derived_quests: report.objectiveDerived, objective_conditions: report.conditions, producer_witnesses: report.producerWitnesses, recursive_effect_sources: ["choice.effects", "on_enter_effects", "on_complete_effects", "combat.victory_effects", "combat.defeat_effects"] }, null, 2));
if (report.failures.length > 0) process.exitCode = 1;
