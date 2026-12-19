import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { Choice, GameEvent, GameState, Objective } from "../apps/part1/src/types/game";
import { resolveChoiceTimeCost, resolveChoiceEffectChips } from "../apps/part1/src/utils/choiceEconomy";
import { isQuestObjectiveComplete } from "../apps/part1/src/utils/questState";
import { ensureChapterSafehouseRestBudget, getSafehouseRestAvailability, initializeLegacySafehouseRestBudgets, normalizeSafehouseRestBudgets } from "../apps/part1/src/utils/safehouseRest";

const readJson = (relativePath: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), relativePath), "utf8"));
const pack = readJson("public/runtime-content/game-content-pack.json");
const ch01 = readJson("private/content/data/chapters/ch01.json");
const ch02 = readJson("private/content/data/chapters/ch02.json");
const all = Object.values(pack.chapters).slice(0, 5).flatMap((chapter: any) => chapter.events.flatMap((event: any) => event.choices.map((choice: any) => ({ event, choice }))));

assert.equal(all.filter(({ event }: any) => event.event_type === "outcome" && resolveChoiceTimeCost(event, event.choices[0]) === 0).length, 213);

const market = all.find(({ choice }: any) => choice.choice_id === "ch02_market_rob");
assert.deepEqual(resolveChoiceEffectChips(market.choice).filter((chip) => chip.tone === "cost").map((chip) => chip.value), ["-2", "-2", "+5", "-1", "+1"]);

const emptyEffectState: Pick<GameState, "stats" | "flags" | "inventory"> = { stats: {}, flags: {}, inventory: [] };
const broadcast = ch01.events.flatMap((event: GameEvent) => event.choices).find((choice: Choice) => choice.choice_id === "ch01_signal_keep_broadcast") as Choice;
const baseReputationChips = resolveChoiceEffectChips(broadcast, emptyEffectState).filter((chip) => chip.label === "기록국 평판");
const testimonyReputationChips = resolveChoiceEffectChips(broadcast, { ...emptyEffectState, flags: { ch01_writer_testimony_shared: true } }).filter((chip) => chip.label === "기록국 평판");
assert.deepEqual(baseReputationChips.map((chip) => chip.value), ["+1"]);
assert.deepEqual(testimonyReputationChips.map((chip) => chip.value), ["+1", "+1"]);

const extraction = ch02.events.find((event: GameEvent) => event.event_id === "EV_CH02_EXTRACTION") as GameEvent;
const finish = extraction.choices.find((choice: Choice) => choice.choice_id === "ch02_finish") as Choice;
const itemLabel = (target: string) => target === "itm_backpack_salvage_10" ? "회수 배낭" : null;
assert.equal(resolveChoiceEffectChips(finish, emptyEffectState, itemLabel).some((chip) => chip.label === "회수 배낭"), false);
assert.equal(resolveChoiceEffectChips(finish, { ...emptyEffectState, stats: { "trust.npc_jung_noah": 1 } }, itemLabel).some((chip) => chip.label === "회수 배낭" && chip.value === "+1"), true);

const writerObjectives = ch01.objectives.filter((objective: Objective) => ["obj_ch01_03", "obj_ch01_side_writer"].includes(objective.objective_id)) as Objective[];
const objectiveState = (flags: Record<string, boolean>) => ({ completedEvents: [], stats: {}, flags, inventory: [] });
for (const objective of writerObjectives) {
  assert.equal(isQuestObjectiveComplete(objective, objectiveState({ rescued_writer: true })), true);
  assert.equal(isQuestObjectiveComplete(objective, objectiveState({ left_writer: true })), true);
  assert.equal(isQuestObjectiveComplete(objective, objectiveState({})), false);
}

const medical = { item_id: "med", name_ko: "의료", category: "consumable", subcategory: "medical", effects: [{ effect_type: "heal", value: 10 }], rarity: "common", stackable: true, max_stack: 9, weight: 1, value: 1, introduced_in: "CH01", description: "" } as any;
const base = { currentChapterId: "CH01", safehouseRestBudgets: { CH01: 2 }, pendingDeadlineEvent: null, inventory: [{ item_id: "med", quantity: 1 }] } as Pick<GameState, "currentChapterId" | "safehouseRestBudgets" | "pendingDeadlineEvent" | "inventory">;
assert.equal(getSafehouseRestAvailability("medical", base, () => medical).allowed, true);
assert.equal(getSafehouseRestAvailability("medical", { ...base, inventory: [] }, () => medical).reason, "사용할 의료 물자 1개가 필요합니다.");
assert.equal(getSafehouseRestAvailability("short", { ...base, safehouseRestBudgets: { CH01: 0 } }, () => medical).allowed, false);
assert.equal(getSafehouseRestAvailability("short", { ...base, pendingDeadlineEvent: {} as any }, () => medical).allowed, false);
assert.deepEqual(normalizeSafehouseRestBudgets({ CH01: 100, CH02: -1, CH03: Infinity, CH99: 2 }), { CH01: 2, CH02: 0, CH03: 0 });
assert.equal(getSafehouseRestAvailability("short", { ...base, safehouseRestBudgets: { CH01: Infinity } }, () => medical).allowed, false);
assert.ok(resolveChoiceEffectChips({ effects: [{ op: "add_stat", target: "unknown.internal", value: -1 }] } as any).every((chip) => !chip.label.includes("unknown")));
assert.deepEqual(initializeLegacySafehouseRestBudgets("CH03"), { CH03: 2 });
assert.deepEqual(ensureChapterSafehouseRestBudget({ CH03: 0 }, "CH03"), { CH03: 0 });
assert.deepEqual(ensureChapterSafehouseRestBudget({ CH03: 0 }, "CH04"), { CH03: 0, CH04: 2 });

console.log("[part1-choice-resource-repeat-safety-contract] PASS outcome=213 market-costs=5 conditional-reputation=1-or-2 conditional-backpack=false-or-true writer-objectives=rescue-or-leave rest-budget=2");
