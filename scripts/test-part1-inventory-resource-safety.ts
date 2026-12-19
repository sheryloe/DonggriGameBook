import assert from "node:assert/strict";
import { addInventoryQuantity, applyContextualItemTransaction, exactSacrificeCandidate, inventoryCapacityTruth, normalizeEquippedItems, normalizeInventoryState, removeInventoryQuantity, resolveRuntimeLoadout, toggleEquippedItem } from "../apps/part1/src/utils/inventoryResourceSafety";
import type { Item } from "../apps/part1/src/types/game";

const items: Record<string, Item> = {
  itm_backpack_field_6: { item_id: "itm_backpack_field_6", name_ko: "six", category: "gear", subcategory: "backpack", rarity: "common", stackable: false, max_stack: 1, weight: 1, value: 0, introduced_in: "CH01", equip_slot: "backpack", stats: { slots: 6 }, description: "" },
  itm_backpack_salvage_10: { item_id: "itm_backpack_salvage_10", name_ko: "ten", category: "gear", subcategory: "backpack", rarity: "common", stackable: false, max_stack: 1, weight: 1, value: 0, introduced_in: "CH02", equip_slot: "backpack", stats: { slots: 10 }, description: "" },
  itm_service_pistol: { item_id: "itm_service_pistol", name_ko: "pistol", category: "weapon", rarity: "common", stackable: false, max_stack: 1, weight: 1, value: 1, introduced_in: "CH01", equip_slot: "main_hand", stats: { attack: 20, noise: 12 }, runtime_roles: [{ role_id: "main_hand", chance_bonus: 0.07, ammo_item_id: "itm_ammo_9mm" }], description: "" },
  itm_pipe_rusted: { item_id: "itm_pipe_rusted", name_ko: "pipe", category: "weapon", rarity: "common", stackable: false, max_stack: 1, weight: 1, value: 1, introduced_in: "CH01", equip_slot: "main_hand", stats: { attack: 10, noise: 2 }, runtime_roles: [{ role_id: "main_hand", chance_bonus: 0.035 }], description: "" },
  itm_ammo_9mm: { item_id: "itm_ammo_9mm", name_ko: "ammo", category: "ammo", rarity: "common", stackable: true, max_stack: 10, weight: 0.1, value: 1, introduced_in: "CH01", description: "" },
  itm_ration_bar: { item_id: "itm_ration_bar", name_ko: "ration", category: "consumable", rarity: "common", stackable: true, max_stack: 5, weight: 0.1, value: 2, introduced_in: "CH01", runtime_sacrificable: true, description: "" },
  itm_broadcast_log: { item_id: "itm_broadcast_log", name_ko: "log", category: "quest", rarity: "common", stackable: false, max_stack: 1, weight: 0.1, value: 0, introduced_in: "CH01", runtime_sacrificable: true, description: "" },
  itm_micro_fuse: { item_id: "itm_micro_fuse", name_ko: "fuse", category: "crafting", rarity: "common", stackable: true, max_stack: 5, weight: 0.1, value: 1, introduced_in: "CH01", description: "" },
  itm_salvage_apron_kevlar: { item_id: "itm_salvage_apron_kevlar", name_ko: "armor", category: "gear", subcategory: "body", rarity: "common", stackable: false, max_stack: 1, weight: 1, value: 1, introduced_in: "CH04", equip_slot: "body", stats: { cut_resist: 8 }, description: "" },
  itm_firstaid_kit_small: { item_id: "itm_firstaid_kit_small", name_ko: "medical", category: "consumable", subcategory: "medical", rarity: "common", stackable: true, max_stack: 3, weight: 0.2, value: 1, introduced_in: "CH01", effects: [{ effect_type: "heal", value: 25 }], tags: ["medical"], description: "" },
};
const lookup = (id: string) => items[id];

assert.equal(addInventoryQuantity([], "itm_ration_bar", Number.NaN), null);
assert.equal(addInventoryQuantity([], "itm_ration_bar", 0), null);
assert.equal(addInventoryQuantity([], "itm_ration_bar", 0.5), null);
assert.equal(removeInventoryQuantity([{ item_id: "itm_ration_bar", quantity: 1 }], "itm_ration_bar", -1), null);
assert.deepEqual(removeInventoryQuantity([{ item_id: "itm_ration_bar", quantity: 1 }], "itm_ration_bar", 9), []);
const normalized = normalizeInventoryState([{ item_id: "itm_util_flare", quantity: 1 }, { item_id: "itm_signal_flare", quantity: 2 }, { item_id: "itm_unknown", quantity: 1 }], lookup);
assert.deepEqual(normalized.inventory, [{ item_id: "itm_signal_flare", quantity: 3 }, { item_id: "itm_unknown", quantity: 1 }]);
assert.equal(normalized.quarantine.some((row) => row.code === "unknown_item" && row.itemId === "itm_unknown"), true);
assert.deepEqual(normalizeInventoryState({ broken: true }, lookup).inventory, []);

const capacity = inventoryCapacityTruth([{ item_id: "itm_backpack_field_6", quantity: 1 }, { item_id: "itm_backpack_salvage_10", quantity: 1 }, { item_id: "itm_ration_bar", quantity: 11 }], lookup);
assert.equal(capacity.providerItemId, "itm_backpack_salvage_10");
assert.equal(capacity.capacitySlots, 10);
assert.equal(capacity.occupiedSlots, 5);

const withoutAmmo = resolveRuntimeLoadout([{ item_id: "itm_service_pistol", quantity: 1 }, { item_id: "itm_pipe_rusted", quantity: 1 }], lookup);
assert.equal(withoutAmmo.mainHand?.itemId, "itm_pipe_rusted");
const withAmmo = resolveRuntimeLoadout([{ item_id: "itm_service_pistol", quantity: 1 }, { item_id: "itm_pipe_rusted", quantity: 1 }, { item_id: "itm_ammo_9mm", quantity: 1 }], lookup);
assert.equal(withAmmo.mainHand?.itemId, "itm_service_pistol");
assert.equal(withAmmo.mainHand?.ammoItemId, "itm_ammo_9mm");
const combatInventory = [{ item_id: "itm_service_pistol", quantity: 1 }, { item_id: "itm_ammo_9mm", quantity: 1 }, { item_id: "itm_salvage_apron_kevlar", quantity: 1 }, { item_id: "itm_firstaid_kit_small", quantity: 1 }];
const equipped = { main_hand: "itm_service_pistol", body: "itm_salvage_apron_kevlar" };
const combatLoadout = resolveRuntimeLoadout(combatInventory, lookup, equipped);
assert.equal(combatLoadout.mainHand?.itemId, "itm_service_pistol");
assert.equal(combatLoadout.armorReduction, 2);
assert.deepEqual(combatLoadout.armorItemIds, ["itm_salvage_apron_kevlar"]);
assert.equal(combatLoadout.medicalItemId, "itm_firstaid_kit_small");
assert.ok(combatLoadout.medicalChance > 0);
assert.deepEqual(normalizeEquippedItems({ body: "itm_missing", main_hand: "itm_service_pistol" }, combatInventory, lookup), { main_hand: "itm_service_pistol" });
assert.deepEqual(toggleEquippedItem(equipped, combatInventory, "itm_salvage_apron_kevlar", lookup), { main_hand: "itm_service_pistol" });
assert.deepEqual(toggleEquippedItem({ main_hand: "itm_service_pistol" }, combatInventory, "itm_salvage_apron_kevlar", lookup), equipped);
assert.equal(exactSacrificeCandidate([{ item_id: "itm_broadcast_log", quantity: 1 }, { item_id: "itm_ration_bar", quantity: 1 }], lookup)?.itemId, "itm_ration_bar");

const baseState = { currentChapterId: "CH01", currentEventId: "EV_CH01_POWER_RELAY", inventory: [{ item_id: "itm_micro_fuse", quantity: 1 }], stats: { noise: 3 }, flags: {}, itemRuntimeReceipts: [] } as const;
const applied = applyContextualItemTransaction(baseState, "f17_ch01_precision_relay");
assert.deepEqual(applied?.inventory, []);
assert.equal(applied?.stats?.noise, 2);
assert.equal(applied?.flags?.f17_ch01_precision_relay_done, true);
assert.equal(applyContextualItemTransaction({ ...baseState, currentEventId: "EV_WRONG" }, "f17_ch01_precision_relay"), null);
assert.equal(applyContextualItemTransaction({ ...baseState, inventory: [] }, "f17_ch01_precision_relay"), null);
assert.equal(applyContextualItemTransaction({ ...baseState, flags: { f17_ch01_precision_relay_done: true } }, "f17_ch01_precision_relay"), null);

console.log("[part1-inventory-resource-safety] PASS normalization=true capacity=advisory roles=exact transactions=atomic");
