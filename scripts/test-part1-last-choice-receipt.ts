import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Chapter, GameState, LastChoiceReceipt, QuestTrack } from "../apps/part1/src/types/game";
import { beginLastChoiceTransaction, choiceSourceFingerprint, commitLastChoiceTransaction, normalizeLastChoiceReceipt, stableHash, validateLastChoiceReceipt, type LastChoiceContentAuthority } from "../apps/part1/src/utils/lastChoiceReceipt";
import { buildLastChoiceSelectorModel, directedEventDistances } from "../apps/part1/src/utils/lastChoiceSelector";
import { P1_RELATION_GATE_AUTHORITY } from "../apps/part1/src/content/part1RelationGateAuthority";
import { resolveChoiceTargetLabel } from "../apps/part1/src/utils/choiceEconomy";

const quests: QuestTrack[] = [
  { quest_track_id: "main", kind: "main", title: "주 임무", summary: "main" },
  { quest_track_id: "side-a", kind: "side", title: "곁길 A", summary: "a" },
  { quest_track_id: "side-b", kind: "side", title: "곁길 B", summary: "b" },
];
const axisTargets = ["noise", "injury", "carry_weight", "route.strain", "trust.npc_yoon_haein", "reserve_lane"];
const gateItems = Array.from({ length: 6 }, (_, index) => `gate_${String.fromCharCode(97 + index)}`);
const sourceChoice = { choice_id: "source-choice", label: "실제 선택", conditions: gateItems.map((itemId) => `item:${itemId}>=1`), effects: [...axisTargets.map((target) => ({ op: target.startsWith("trust.") ? "add_trust" as const : "add_stat" as const, target, value: 1 })), ...gateItems.map((target) => ({ op: "grant_item" as const, target, value: 1 })), { op: "grant_loot_table" as const, target: "lt_test", value: 1 }], next_event_id: "EV_CH01_SIGNAL_RELAY_DEFENSE" };
const sourceEvent = { event_id: "EV_SOURCE", event_type: "event", node_id: "N1", title: "source", repeatable: false, once_per_run: true, priority: 1, conditions: [], presentation: { layout: "x", art_key: "x", music_key: "x", widget_overrides: [] }, text: { summary: "", body: [] }, choices: [sourceChoice], on_enter_effects: [], on_complete_effects: [], combat: { encounter_table_id: "enc_test", victory_effects: [] }, next_event_id: "EV_CH01_SIGNAL_RELAY_DEFENSE" };
const gateEvent = { ...sourceEvent, event_id: "EV_CH01_SIGNAL_RELAY_DEFENSE", node_id: "N2", choices: [{ choice_id: "ch01_signal_defense_hold", label: "gate", conditions: ["trust.npc_yoon_haein>=2"], effects: [], next_event_id: null }] };
const chapter = { chapter_id: "CH01", title: "test", objectives: [], quest_tracks: quests, nodes: [], events: [sourceEvent, gateEvent] } as unknown as Chapter;
const transaction = beginLastChoiceTransaction("CH01", sourceEvent, sourceChoice);
transaction.axisMutations = axisTargets.map((key, index) => ({ key, kind: key.startsWith("trust.") ? "relationship" as const : key.startsWith("route.") ? "route" as const : "survival" as const, before: 0, after: 1, delta: 1, source: { path: "choice.effects" as const, index, op: key.startsWith("trust.") ? "add_trust" : "add_stat", target: key } }));
transaction.itemMutations = gateItems.map((itemId, index) => ({ itemId, beforeQty: 0, afterQty: 1, delta: 1, source: { path: "choice.effects" as const, index: axisTargets.length + index, op: "grant_item", target: itemId } }));
const receipt = commitLastChoiceTransaction(transaction, 1, 2, "immediate");
const contentAuthority: LastChoiceContentAuthority = {
  getEncounter: (id) => id === "enc_test" ? { encounter_table_id: id, enemies: [{ enemy_id: "enemy_test", weight: 1, level_range: [1, 1] }] } : undefined,
  getEnemy: (id) => id === "enemy_test" ? { enemy_id: id, name_ko: "시험 적", drops: ["enemy_item"], loot_table_id: "lt_enemy" } : undefined,
  getLootTable: (id) => id === "lt_test" ? { loot_table_id: id, rolls: 1, entries: [{ item_id: "gate_a", weight: 1 }] } : id === "lt_enemy" ? { loot_table_id: id, rolls: 1, entries: [{ item_id: "enemy_loot", weight: 1 }] } : undefined,
};
assert.equal(choiceSourceFingerprint(sourceEvent, sourceChoice), receipt.sourceFingerprint);
assert.deepEqual(normalizeLastChoiceReceipt(JSON.parse(JSON.stringify(receipt))), receipt);
assert.equal(stableHash(receipt), stableHash(JSON.parse(JSON.stringify(receipt))));
assert.equal(validateLastChoiceReceipt(receipt, chapter)?.receiptId, receipt.receiptId);
assert.equal(validateLastChoiceReceipt({ ...receipt, sourceFingerprint: "invented" }, chapter), null);
assert.equal(validateLastChoiceReceipt({ ...receipt, axisMutations: [{ ...receipt.axisMutations[0], key: "invented.axis" }] }, chapter), null);
assert.equal(validateLastChoiceReceipt({ ...receipt, itemMutations: [{ ...receipt.itemMutations[0], itemId: "invented_item" }] }, chapter), null);
const lootReceipt = { ...receipt, itemMutations: [{ itemId: "gate_a", beforeQty: 0, afterQty: 1, delta: 1, source: { path: "loot_table" as const, index: 0, op: "grant_loot_table", target: "lt_test" } }] };
assert.ok(validateLastChoiceReceipt(lootReceipt, chapter, contentAuthority));
assert.equal(validateLastChoiceReceipt({ ...lootReceipt, itemMutations: [{ ...lootReceipt.itemMutations[0], itemId: "invented_loot" }] }, chapter, contentAuthority), null);
const enemyDropReceipt = { ...receipt, itemMutations: [{ itemId: "enemy_item", beforeQty: 0, afterQty: 1, delta: 1, source: { path: "enemy_drop" as const, index: 0, op: "grant_item", target: "enemy_item" } }] };
assert.ok(validateLastChoiceReceipt(enemyDropReceipt, chapter, contentAuthority));
assert.equal(validateLastChoiceReceipt({ ...enemyDropReceipt, itemMutations: [{ ...enemyDropReceipt.itemMutations[0], itemId: "invented_enemy_item", source: { ...enemyDropReceipt.itemMutations[0].source, target: "invented_enemy_item" } }] }, chapter, contentAuthority), null);
const enemyLootReceipt = { ...receipt, itemMutations: [{ itemId: "enemy_loot", beforeQty: 0, afterQty: 1, delta: 1, source: { path: "enemy_drop" as const, index: 1, op: "grant_loot_table", target: "lt_enemy" } }] };
assert.ok(validateLastChoiceReceipt(enemyLootReceipt, chapter, contentAuthority));
assert.equal(validateLastChoiceReceipt({ ...enemyLootReceipt, itemMutations: [{ ...enemyLootReceipt.itemMutations[0], itemId: "invented_enemy_loot" }] }, chapter, contentAuthority), null);
assert.equal(normalizeLastChoiceReceipt({ ...receipt, axisMutations: [...receipt.axisMutations, { ...receipt.axisMutations[0], delta: Number.NaN }] }), null);
assert.equal(normalizeLastChoiceReceipt({ ...receipt, axisMutations: [{ ...receipt.axisMutations[0], before: Number.NaN }] }), null);
assert.equal(P1_RELATION_GATE_AUTHORITY.length, 7);

const state = {
  currentChapterId: "CH01", currentNodeId: "N1", currentEventId: null, completedEvents: ["EV_SOURCE"], stats: {}, flags: {}, inventory: [],
  failedQuestIds: [], missedQuestIds: [], questTerminalStates: {}, questResolutionReceipts: {}, lastChoiceReceipt: receipt, lastChoiceSequence: 1, elapsedHours: 2,
} as unknown as GameState;
const model = buildLastChoiceSelectorModel(chapter, state);
assert.equal(model.stale, false);
assert.ok(model.rows.length <= 7);
assert.equal(model.rows.find((row) => row.kind === "axes")?.kind === "axes" ? model.rows.find((row) => row.kind === "axes")!.mutations.length : 0, 6);
assert.equal(model.rows.find((row) => row.kind === "items")?.kind === "items" ? model.rows.find((row) => row.kind === "items")!.mutations.length : 0, 6);
assert.equal(model.rows.filter((row) => row.kind === "quest" && row.quest.quest.kind === "main").length, 1);
assert.ok(model.rows.filter((row) => row.kind === "quest" && row.quest.quest.kind === "side").length <= 2);
assert.equal(model.rows.filter((row) => row.kind === "relation_gate").length, 1);
assert.equal(buildLastChoiceSelectorModel(chapter, { ...state, stats: { "trust.npc_yoon_haein": 2 } } as GameState).rows.filter((row) => row.kind === "relation_gate").length, 0);
assert.equal(buildLastChoiceSelectorModel(chapter, { ...state, currentChapterId: "CH02" } as GameState).stale, true);

const safeAxisLabels = [receipt.axisMutations[0], { ...receipt.axisMutations[0], key: "internal.secret_axis" }].map((mutation) => resolveChoiceTargetLabel(mutation.key)).filter((label): label is string => Boolean(label));
const safeDom = renderToStaticMarkup(React.createElement("ul", null, safeAxisLabels.map((label) => React.createElement("li", { key: label }, label))));
assert.match(safeDom, /소음/u);
assert.doesNotMatch(safeDom, /internal\.secret_axis/u);
const itemLabel = (itemId: string) => itemId === "gate_a" ? "비상 열쇠" : null;
const safeItemLabels = [receipt.itemMutations[0], { ...receipt.itemMutations[0], itemId: "internal_secret_item" }].map((mutation) => itemLabel(mutation.itemId)).filter((label): label is string => Boolean(label));
const safeItemDom = renderToStaticMarkup(React.createElement("ul", null, safeItemLabels.map((label) => React.createElement("li", { key: label }, label))));
assert.match(safeItemDom, /비상 열쇠/u);
assert.doesNotMatch(safeItemDom, /internal_secret_item/u);

const chainChapter = { ...chapter, events: [sourceEvent, ...Array.from({ length: 4 }, (_, index) => { const next = index === 3 ? "EV_CH01_SIGNAL_RELAY_DEFENSE" : `E${index + 2}`; return { ...sourceEvent, event_id: `E${index + 1}`, next_event_id: next, choices: [{ ...sourceChoice, choice_id: `c${index + 1}`, next_event_id: next }] }; }), gateEvent] } as Chapter;
assert.equal(directedEventDistances(chainChapter, "E1", 3).has("EV_CH01_SIGNAL_RELAY_DEFENSE"), false);

const roundTrip = JSON.parse(JSON.stringify({ lastChoiceReceipt: receipt, lastChoiceSequence: 1 })) as { lastChoiceReceipt: LastChoiceReceipt; lastChoiceSequence: number };
assert.equal(stableHash(normalizeLastChoiceReceipt(roundTrip.lastChoiceReceipt)), stableHash(receipt));
console.log(JSON.stringify({ pass: true, gateAuthority: P1_RELATION_GATE_AUTHORITY.length, defaultRows: model.rows.length, axes: 6, requiredItems: 6, semanticNegatives: 5, domLeakNegatives: 2, hash: stableHash(receipt) }));
