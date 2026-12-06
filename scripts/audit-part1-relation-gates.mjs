#!/usr/bin/env node

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const mode = process.argv.find((arg) => arg.startsWith("--self-test-")) ?? null;
const gateSpecs = [
  ["CH01", "EV_CH01_SIGNAL_RELAY_DEFENSE", "ch01_signal_defense_hold", ["trust.npc_yoon_haein>=2"]],
  ["CH04", "EV_CH04_EXTRACTION_PREP", "ch04_extract_run", ["trust.npc_han_somyeong>=2"]],
  ["CH05", "EV_CH05_DATA_ACCESS", "ch05_data_broadcast", ["trust.npc_kim_ara>=2", "reputation.record_bureau>=3"]],
  ["CH04", "EV_CH04_SECURITY_BADGES", "ch04_badge_forge", ["reputation.under_market>=3"]],
  ["CH04", "EV_CH04_LINE_PREP", "ch04_line_people_first", ["reputation.jamsil_lower>=3"]],
  ["CH05", "EV_CH05_COOLING_MANIFOLD", "ch05_manifold_keep_two", ["reputation.munjeong_logistics>=3"]],
  ["CH05", "EV_CH05_BUNKER_RATIONS", "ch05_bunker_respect_line", ["reputation.pangyo_survivors>=3"]],
];
const producerGroups = [
  ["trust.npc_yoon_haein", [["ch01_brief_go", 1], ["ch01_writer_rescue", 1]], 2],
  ["trust.npc_han_somyeong", [["ch04_lobby_help", 2]], 2],
  ["trust.npc_kim_ara", [["ch05_ara_first", 2]], 2],
  ["reputation.record_bureau", [["ch04_cold_record", 4]], 3],
  ["reputation.under_market", [["ch02_market_trade", 2], ["ch02_ledger_take", 1]], 3],
  ["reputation.jamsil_lower", [["ch03_basement_support", 2], ["ch03_power_lower", 2]], 3],
  ["reputation.munjeong_logistics", [["ch04_cold_locals", 4]], 3],
  ["reputation.pangyo_survivors", [["ch05_data_limited", 3]], 3],
];

function sha(value) { return crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex"); }
function loadChapter(number) { return JSON.parse(fs.readFileSync(path.join(root, "private", "content", "data", "chapters", `ch${String(number).padStart(2, "0")}.json`), "utf8")); }
function findChoice(chapter, eventId, choiceId) {
  const event = chapter.events.find((entry) => entry.event_id === eventId);
  return { event, choice: event?.choices?.find((entry) => entry.choice_id === choiceId) };
}
function walkChoices(chapters) {
  const choices = new Map();
  for (const chapter of chapters.values()) for (const event of chapter.events) for (const choice of event.choices ?? []) choices.set(choice.choice_id, choice);
  return choices;
}

function parseCallArguments(source, functionName) {
  const calls = [];
  const needle = `${functionName}(`;
  let cursor = 0;
  while ((cursor = source.indexOf(needle, cursor)) >= 0) {
    const lineStart = source.lastIndexOf("\n", cursor) + 1;
    if (source.slice(lineStart, cursor).includes("private ")) { cursor += needle.length; continue; }
    const args = [];
    let current = "";
    let depth = 1;
    let quote = null;
    let escaped = false;
    let index = cursor + needle.length;
    for (; index < source.length && depth > 0; index += 1) {
      const char = source[index];
      if (quote) {
        current += char;
        if (escaped) escaped = false;
        else if (char === "\\") escaped = true;
        else if (char === quote) quote = null;
        continue;
      }
      if (char === '"' || char === "'" || char === "`") { quote = char; current += char; continue; }
      if (char === "(") { depth += 1; current += char; continue; }
      if (char === ")") {
        depth -= 1;
        if (depth === 0) { if (current.trim() || args.length) args.push(current.trim()); break; }
        current += char;
        continue;
      }
      if (char === "," && depth === 1) { args.push(current.trim()); current = ""; continue; }
      current += char;
    }
    if (depth !== 0) throw new Error(`unterminated_call:${functionName}:${cursor}`);
    calls.push(args);
    cursor = index;
  }
  return calls;
}

const chapters = new Map([1, 2, 3, 4, 5].map((number) => [`CH${String(number).padStart(2, "0")}`, loadChapter(number)]));
const runtime = JSON.parse(fs.readFileSync(path.join(root, "public", "runtime-content", "game-content-pack.json"), "utf8"));
let runner = fs.readFileSync(path.join(root, "apps", "part1", "src", "engine", "eventRunner.ts"), "utf8");
const store = fs.readFileSync(path.join(root, "apps", "part1", "src", "store", "gameStore.ts"), "utf8");
const utility = fs.readFileSync(path.join(root, "apps", "part1", "src", "utils", "relationshipLedger.ts"), "utf8");
const component = fs.readFileSync(path.join(root, "apps", "part1", "src", "components", "RelationshipLedger.tsx"), "utf8");
if (mode === "--self-test-missing-gate") {
  const [, eventId, choiceId, conditions] = gateSpecs[0];
  const { choice } = findChoice(chapters.get("CH01"), eventId, choiceId);
  choice.conditions = choice.conditions.filter((condition) => condition !== conditions[0]);
}
if (mode === "--self-test-soft-lock") {
  const [, eventId, choiceId] = gateSpecs[0];
  const { event } = findChoice(chapters.get("CH01"), eventId, choiceId);
  for (const choice of event.choices.filter((entry) => entry.choice_id !== choiceId)) choice.conditions = ["trust.npc_yoon_haein>=999"];
}
if (mode === "--self-test-repeat-regression") runner = runner.replace("if (suppressRelationship && isRelationshipEffectOp(effect.op)) return;", "");

if (mode === "--self-test-missing-suppress-arg") runner = runner.replace("this.applyEffectsUntilFailure(event.on_enter_effects ?? [], wasRepeatAttempt)", "this.applyEffectsUntilFailure(event.on_enter_effects ?? [])");
if (mode === "--self-test-defeat-call-drift") runner = runner.replace("this.applyEffectsUntilFailure(event.combat?.defeat_effects ?? [], wasRepeatAttempt, undefined, \"combat.defeat_effects\")", "this.applyEffectsUntilFailure(event.combat?.defeat_effects ?? [], false, undefined, \"combat.defeat_effects\")");

const failures = [];
for (const [chapterId, eventId, choiceId, requiredConditions] of gateSpecs) {
  const { event, choice } = findChoice(chapters.get(chapterId), eventId, choiceId);
  if (!event || !choice) { failures.push(`gate_surface_missing:${choiceId}`); continue; }
  for (const condition of requiredConditions) if (!choice.conditions?.includes(condition)) failures.push(`gate_condition_missing:${choiceId}:${condition}`);
  if (!(choice.condition_label && choice.condition_hint && choice.current_label)) failures.push(`gate_copy_missing:${choiceId}`);
  const alternatives = event.choices.filter((entry) => entry.choice_id !== choiceId);
  if (!alternatives.some((entry) => (entry.conditions ?? []).length === 0)) failures.push(`unconditional_alternative_missing:${choiceId}`);
}

const choices = walkChoices(chapters);
for (const [target, producerRows, threshold] of producerGroups) {
  let sum = 0;
  for (const [choiceId, value] of producerRows) {
    const choice = choices.get(choiceId);
    const effect = choice?.effects?.find((entry) => (entry.op === "add_trust" || entry.op === "add_reputation") && entry.target === target && Number(entry.value) === value);
    if (!effect) failures.push(`producer_missing:${choiceId}:${target}`); else sum += value;
  }
  if (sum < threshold) failures.push(`producer_threshold_short:${target}:${sum}<${threshold}`);
}

const hanBug = choices.get("ch01_security_to_writer")?.effects?.some((effect) => effect.op === "add_trust" && effect.target === "trust.npc_han_somyeong");
if (hanBug) failures.push("han_preintro_trust_effect_present");
const writerChoice = choices.get("ch01_security_to_writer");
if (writerChoice?.preview !== "복도 안쪽 기침 소리를 따라 강민재 쪽 락커를 먼저 확인해 잠실 아래층 평판이 1 오른다. 문을 천으로 받쳐 닫자 금속 반향도 줄어든다." || writerChoice?.gain_label !== "잠실 아래층 평판 1") failures.push("han_preintro_copy_not_repaired");
for (const [chapterId, eventId, , ,] of gateSpecs.filter((entry) => ["EV_CH01_SIGNAL_RELAY_DEFENSE", "EV_CH04_EXTRACTION_PREP", "EV_CH05_DATA_ACCESS"].includes(entry[1]))) {
  const { event } = findChoice(chapters.get(chapterId), eventId, gateSpecs.find((entry) => entry[1] === eventId)[2]);
  if ((event?.npc_ids ?? []).length === 0) failures.push(`npc_ids_missing:${eventId}`);
}
for (const [chapterId, eventId, choiceId, requiredConditions] of gateSpecs) {
  const sourceSurface = findChoice(chapters.get(chapterId), eventId, choiceId);
  const runtimeSurface = findChoice(runtime.chapters[chapterId], eventId, choiceId);
  const project = ({ event, choice }) => ({ conditions: choice?.conditions ?? null, condition_label: choice?.condition_label ?? null, condition_hint: choice?.condition_hint ?? null, current_label: choice?.current_label ?? null, npc_ids: event?.npc_ids ?? null });
  if (sha(project(sourceSurface)) !== sha(project(runtimeSurface))) failures.push(`runtime_gate_drift:${choiceId}`);
  for (const condition of requiredConditions) if (!runtimeSurface.choice?.conditions?.includes(condition)) failures.push(`runtime_gate_missing:${choiceId}:${condition}`);
}
const runtimeHanBug = findChoice(runtime.chapters.CH01, "EV_CH01_SECURITY_CLEAR", "ch01_security_to_writer").choice?.effects?.some((effect) => effect.op === "add_trust" && effect.target === "trust.npc_han_somyeong");
if (runtimeHanBug) failures.push("runtime_han_preintro_trust_effect_present");
const runtimeWriterChoice = findChoice(runtime.chapters.CH01, "EV_CH01_SECURITY_CLEAR", "ch01_security_to_writer").choice;
if (runtimeWriterChoice?.preview !== writerChoice?.preview || runtimeWriterChoice?.gain_label !== writerChoice?.gain_label) failures.push("runtime_han_preintro_copy_drift");

for (const dropped of ["ch02_escape_boat", "ch03_negotiate_both", "ch05_relay_lock"]) {
  const choice = choices.get(dropped);
  if ((choice?.conditions ?? []).some((condition) => /^(?:trust|reputation)\./u.test(condition))) failures.push(`dropped_gate_present:${dropped}`);
}
const repeatCalls = parseCallArguments(runner, "applyEffectsUntilFailure");
const repeatApplySites = repeatCalls.length;
const repeatSuppressSecondArgSites = repeatCalls.filter((args) => args[1] === "wasRepeatAttempt").length;
const defeatCall = repeatCalls.find((args) => args[0] === "event.combat?.defeat_effects ?? []");
const defeatFailurePathWired = Boolean(defeatCall && defeatCall.length === 4 && defeatCall[1] === "wasRepeatAttempt" && defeatCall[2] === "undefined" && defeatCall[3] === '"combat.defeat_effects"');
const relationshipSkipWired = runner.includes("isRelationshipEffectOp") && runner.includes("if (suppressRelationship && isRelationshipEffectOp(effect.op)) return;");
if (!relationshipSkipWired || repeatApplySites !== 7 || repeatSuppressSecondArgSites !== 7 || !defeatFailurePathWired) failures.push("repeat_relationship_mute_wiring_missing");
if (!store.includes("clampRelationshipValue") || !store.includes("normalizeRelationshipStats") || !store.includes("stats: normalizeRelationshipStats")) failures.push("relationship_clamp_wiring_missing");
if (utility.includes("|| Number(stats[axis.key]") || !utility.includes("chapterNumber(axis.introducedIn) <= current")) failures.push("preintro_visibility_guard_missing");
if (component.includes("entry.score >= 0") || !component.includes("현장에서 확인된 관계")) failures.push("raw_score_ui_present");
if ((chapters.get("CH05").ending_matrix ?? []).some((rule) => (rule.conditions ?? []).some((condition) => /^(?:trust|reputation)\./u.test(condition)))) failures.push("ending_relation_dependency_added");

const expectedRejected = Boolean(mode);
const pass = expectedRejected ? failures.length > 0 : failures.length === 0;
process.stdout.write(`${JSON.stringify({ pass, expected_rejected: expectedRejected || undefined, self_test: mode?.replace(/^--/u, "") ?? undefined, failures, gates: gateSpecs.length, dropped_gates: 3, relation_effects_after_repair: [...chapters.values()].flatMap((chapter) => JSON.stringify(chapter).match(/"op":"add_(?:trust|reputation)"/gu) ?? []).length, repeat_apply_sites: repeatApplySites, repeat_suppress_second_arg_sites: repeatSuppressSecondArgSites, defeat_failure_path_wired: defeatFailurePathWired, relationship_skip_wired: relationshipSkipWired }, null, 2)}\n`);
if (!pass) process.exitCode = 1;
