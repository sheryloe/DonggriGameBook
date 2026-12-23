import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { Chapter, Item, LootTable } from "../apps/part1/src/types/game";
import { canAffordChoiceItemCosts, isItemEligibleForChapter, isMedicalSupply, requiredChoiceItemCosts, requiredItemIdsForChapter, resolveItemUseEffect, resolveWeightedLoot } from "../apps/part1/src/utils/itemSemantics";

const root = process.cwd();
const inventorySource = JSON.parse(fs.readFileSync(path.join(root, "private", "content", "data", "inventory.items.json"), "utf8")) as { items: Item[] };
const itemById = new Map(inventorySource.items.map((item) => [item.item_id, item]));
const chapter = JSON.parse(fs.readFileSync(path.join(root, "private", "content", "data", "chapters", "ch02.json"), "utf8")) as Chapter;
const lootSource = JSON.parse(fs.readFileSync(path.join(root, "private", "content", "data", "loot_tables.json"), "utf8")) as { loot_tables: LootTable[] };
const marketLoot = lootSource.loot_tables.find((table) => table.loot_table_id === "lt_ch02_market_water") as LootTable;

const proseOnlyMedical = {
  item_id: "test_prose_only",
  name_ko: "응급 붕대",
  category: "utility",
  rarity: "common",
  stackable: false,
  max_stack: 1,
  weight: 1,
  value: 0,
  introduced_in: "CH01",
  tags: ["medical"],
  description: "응급 처치와 오염 제거에 쓴다고 적혀 있다.",
} as Item;
assert.equal(resolveItemUseEffect(proseOnlyMedical), null, "name/description/tag must never invent an effect");

const activeUtility = {
  ...proseOnlyMedical,
  item_id: "test_active_utility",
  effects: [{ effect_type: "modify_stat:noise" as const, value: 10 }],
};
assert.equal(resolveItemUseEffect(activeUtility)?.consume, true, "active utility use must not be infinitely reusable");
assert.equal(resolveItemUseEffect({ ...activeUtility, use_mode: "persistent" })?.consume, false, "only explicit persistent mode avoids consumption");

const p1Items = inventorySource.items.filter((item) => isItemEligibleForChapter(item, "CH05"));
const activeP1Items = p1Items.filter((item) => (item.effects?.length ?? 0) > 0);
assert.ok(activeP1Items.length > 0);
for (const item of activeP1Items) {
  assert.ok(resolveItemUseEffect(item), `${item.item_id} declared effects must have an exact runtime meaning`);
}

const battery = resolveItemUseEffect(itemById.get("itm_battery_pack"));
assert.equal(battery?.statDeltas.battery_charge, 25);
const dirtyBandage = resolveItemUseEffect(itemById.get("itm_med_bandage_dirty"));
assert.equal(dirtyBandage?.statDeltas.injury, -15);
assert.equal(dirtyBandage?.statDeltas.contamination, 2);
const signalFlare = resolveItemUseEffect(itemById.get("itm_signal_flare"));
assert.equal(signalFlare?.statDeltas.noise, 18);
assert.equal(signalFlare?.consume, true);
assert.equal(isMedicalSupply(itemById.get("itm_battery_pack")), false, "battery must never unlock medical rest");
assert.equal(isMedicalSupply(itemById.get("itm_signal_flare")), false, "flare must never unlock medical rest");
assert.equal(isMedicalSupply(itemById.get("itm_bandage")), true, "declared medical healing supply must unlock medical rest");

const ammoCostChoice = {
  choice_id: "test_ammo_cost",
  label: "탄을 쓴다",
  conditions: [],
  effects: [{ op: "remove_item" as const, target: "item:itm_ammo_9mm", value: 4 }],
  next_event_id: null,
};
assert.equal(requiredChoiceItemCosts(ammoCostChoice).itm_ammo_9mm, 4);
assert.equal(canAffordChoiceItemCosts(ammoCostChoice, [{ item_id: "itm_ammo_9mm", quantity: 3 }]), false, "an authored item sink cannot be underpaid");
assert.equal(canAffordChoiceItemCosts(ammoCostChoice, [{ item_id: "itm_ammo_9mm", quantity: 4 }]), true);

const requiredIds = requiredItemIdsForChapter(chapter);
assert.ok(requiredIds.includes("itm_boat_fuel_can"));
const context = {
  seed: "CH02:EV_CH02_AGENCY:lt_ch02_market_water:0:0",
  chapterId: "CH02",
  requiredItemIds: requiredIds,
  inventory: [],
  itemLookup: (itemId: string) => itemById.get(itemId),
};
const first = resolveWeightedLoot(marketLoot, context);
const second = resolveWeightedLoot(marketLoot, context);
assert.deepEqual(first, second, "same state seed must reproduce exact weighted loot");
assert.ok(first.some((drop) => drop.item_id === "itm_boat_fuel_can"), "first eligible CH02 loot must make the boat-fuel gate reachable");
assert.ok(first.every((drop) => isItemEligibleForChapter(itemById.get(drop.item_id), "CH02")), "later-chapter loot must be filtered at runtime");

const artificial: LootTable = {
  loot_table_id: "weighted-proof",
  rolls: 1,
  entries: [
    { item_id: "high", weight: 100, qty_min: 1, qty_max: 1 },
    { item_id: "low", weight: 1, qty_min: 1, qty_max: 1 },
  ],
};
const artificialItems = new Map<string, Item>(["high", "low"].map((itemId) => [itemId, { ...proseOnlyMedical, item_id: itemId }]));
const lowIsReachable = Array.from({ length: 1000 }, (_, index) => resolveWeightedLoot(artificial, {
  seed: `weighted-${index}`,
  chapterId: "CH01",
  requiredItemIds: [],
  inventory: [],
  itemLookup: (itemId) => artificialItems.get(itemId),
})[0]?.item_id).includes("low");
assert.equal(lowIsReachable, true, "weighted selection must not collapse to weight-descending top-N");

const survivalSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "utils", "survival.ts"), "utf8");
assert.ok(!/bandage\|first\|aid\|medical/u.test(survivalSource), "description regex inference must stay removed");
const storeSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "store", "gameStore.ts"), "utf8");
const activeUseStart = storeSource.indexOf("useInventoryItem: (itemId)");
const activeUseEnd = storeSource.indexOf("useRuntimeRoleItem: (itemId)", activeUseStart);
const activeUseBlock = activeUseStart >= 0 && activeUseEnd > activeUseStart ? storeSource.slice(activeUseStart, activeUseEnd) : "";
assert.ok(activeUseBlock.includes("removeInventoryQuantity(state.inventory, normalizedItemId, 1)"), "medical/item use must contain an actual quantity decrement");
const safehouseSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "screens", "SafehouseScreen.tsx"), "utf8");
assert.ok(safehouseSource.includes("isMedicalSupply"), "safehouse UI and store must share the exact medical predicate");
assert.ok(!safehouseSource.includes("Boolean(getItemUseEffect"), "safehouse must not treat every active item as medical");
const runnerSource = fs.readFileSync(path.join(root, "apps", "part1", "src", "engine", "eventRunner.ts"), "utf8");
const victoryIndex = runnerSource.indexOf("event.combat?.victory_effects");
const enemyDropIndex = runnerSource.indexOf("this.grantEnemyDrops(battle.primaryEnemyId)");
assert.ok(enemyDropIndex > victoryIndex, "enemy drops must be consumed only after combat victory");

console.log(`[part1-item-runtime-contract] PASS p1_items=${p1Items.length} active_exact=${activeP1Items.length} boat_fuel_reachable=true weighted_seeded=true later_leak_blocked=true enemy_drops=true`);
