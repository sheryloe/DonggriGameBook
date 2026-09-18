import fs from "node:fs";
import path from "node:path";

const repoRoot = path.resolve(import.meta.dirname, "..");
const read = (relativePath) => fs.readFileSync(path.join(repoRoot, relativePath), "utf8");
const parse = (relativePath) => JSON.parse(read(relativePath));

const sourceChapter = parse("private/content/data/chapters/ch03.json");
const runtimePack = parse("public/runtime-content/game-content-pack.json");
const eventScreen = read("apps/part1/src/screens/EventScreen.tsx");
const resolver = read("apps/part1/src/utils/encounterResolver.ts");
const encounterTest = read("scripts/test-part1-encounter-pattern-contract.ts");
const eventRunner = read("apps/part1/src/engine/eventRunner.ts");

function findEvent(chapter, eventId) {
  const events = chapter.events ?? Object.values(chapter.events_by_id ?? {});
  return events.find((entry) => entry.event_id === eventId) ?? null;
}

function hookGrantCount(chapter) {
  const event = findEvent(chapter, "EV_CH03_SERVICE_AMBUSH");
  return (event?.combat?.victory_effects ?? []).filter((effect) => effect.op === "grant_item" && effect.target === "item:itm_climbing_hook" && effect.value === 1).length;
}

function audit(input = { sourceChapter, runtimePack, eventScreen, resolver, encounterTest, eventRunner }) {
  const failures = [];
  if (hookGrantCount(input.sourceChapter) !== 1) failures.push("source_ch03_hook_grant_not_exactly_one");
  if (hookGrantCount(input.runtimePack.chapters.CH03) !== 1) failures.push("runtime_ch03_hook_grant_not_exactly_one");
  const vertical = findEvent(input.sourceChapter, "EV_CH03_VERTICAL_ROUTE");
  const outer = vertical?.choices?.find((choice) => choice.choice_id === "ch03_vertical_outer");
  if (!outer?.conditions?.includes("item:itm_climbing_hook>=1")) failures.push("ch03_outer_route_condition_missing");
  if (!input.eventRunner.includes('case "grant_item"')) failures.push("part1_grant_item_runtime_support_missing");
  if (!input.eventScreen.includes("Math.round(((trustDelta + 3) / 6) * 100)")) failures.push("trust_neutral_baseline_missing");
  if (!input.eventScreen.includes('relationshipTier("trust", trustDelta).status')) failures.push("trust_band_labels_missing");
  if (!input.eventScreen.includes("상호 신뢰 · {trustBand}")) failures.push("trust_band_not_rendered");
  if (!input.resolver.includes("const observationSeed =")) failures.push("context_observation_seed_missing");
  if (input.resolver.includes("for (const observationId of BASE_OBSERVATION_PATTERN_IDS)")) failures.push("two_fixed_observations_still_selected");
  if (!input.encounterTest.includes("must offer exactly one context observation")) failures.push("single_observation_test_missing");
  if (!input.resolver.includes("if (profile && isObserved)")) failures.push("boss_observation_gate_missing");
  return failures;
}

const hookSelfTest = process.argv.includes("--self-test-hook-regression");
const trustSelfTest = process.argv.includes("--self-test-trust-regression");
const observationSelfTest = process.argv.includes("--self-test-observation-regression");

if (hookSelfTest) {
  const regressed = structuredClone(sourceChapter);
  const event = findEvent(regressed, "EV_CH03_SERVICE_AMBUSH");
  event.combat.victory_effects = event.combat.victory_effects.filter((effect) => effect.target !== "item:itm_climbing_hook");
  const rejected = audit({ sourceChapter: regressed, runtimePack, eventScreen, resolver, encounterTest, eventRunner }).includes("source_ch03_hook_grant_not_exactly_one");
  if (!rejected) throw new Error("hook_regression_was_not_rejected");
  console.log("[P1 gameplay finish] PASS negative=hook-regression");
  process.exit(0);
}

if (trustSelfTest) {
  const regressed = eventScreen.replace("Math.round(((trustDelta + 3) / 6) * 100)", "trustDelta");
  const rejected = audit({ sourceChapter, runtimePack, eventScreen: regressed, resolver, encounterTest, eventRunner }).includes("trust_neutral_baseline_missing");
  if (!rejected) throw new Error("trust_regression_was_not_rejected");
  console.log("[P1 gameplay finish] PASS negative=trust-regression");
  process.exit(0);
}

if (observationSelfTest) {
  const regressed = resolver.replace("const observationSeed =", "const lostObservationSeed =");
  const rejected = audit({ sourceChapter, runtimePack, eventScreen, resolver: regressed, encounterTest, eventRunner }).includes("context_observation_seed_missing");
  if (!rejected) throw new Error("observation_regression_was_not_rejected");
  console.log("[P1 gameplay finish] PASS negative=observation-regression");
  process.exit(0);
}

const failures = audit();
console.log(JSON.stringify({ pass: failures.length === 0, failures, hookGrantCount: hookGrantCount(sourceChapter), trustNeutral: 50, baseObservationPerEncounter: 1, bossRequiresObservation: true }, null, 2));
if (failures.length > 0) process.exitCode = 1;
