import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server.browser";
import type { Chapter, GameState } from "../apps/part1/src/types/game";
import { installPart1ContentFetchFixture } from "./lib/part1ContentFetchFixture";

const root = process.cwd();
installPart1ContentFetchFixture(root);
const authority = JSON.parse(fs.readFileSync(path.join(root, "private", "content", "data", "part1.combat-reward-authority.json"), "utf8"));
const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => { memory.set(key, value); },
  removeItem: (key: string) => { memory.delete(key); },
  clear: () => memory.clear(),
} });

const { contentLoader } = await import("../apps/part1/src/loaders/contentLoader");
await contentLoader.loadAll();
const { useGameStore } = await import("../apps/part1/src/store/gameStore");
const { eventRunner } = await import("../apps/part1/src/engine/eventRunner");
const { CombatRewardReceiptView } = await import("../apps/part1/src/components/CombatRewardReceiptPanel");

const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
await Promise.all(chapterIds.map((id) => contentLoader.ensureChapter(id)));
const chapters = Object.fromEntries(chapterIds.map((id) => [id, contentLoader.getChapter(id) as Chapter]));
const initialStats = { injury: 0, maxInjury: 100, infection: 0, maxInfection: 100, stamina: 100, maxStamina: 100, mental: 100, maxMental: 100, level: 1, exp: 0, noise: 0, contamination: 0, battery_charge: 100, filter_integrity: 100, heat: 0, temporary_resistance: 0, stagger: 0 };

function reset(chapterId: string): void {
  memory.clear();
  const chapter = chapters[chapterId];
  useGameStore.setState({
    currentChapterId: chapterId, currentNodeId: null, currentEventId: null, currentScreenId: "CHAPTER_MAP", prologueSeen: true,
    stats: { ...initialStats }, flags: {}, inventory: [], inventoryQuarantineDiagnostics: [], itemRuntimeReceipts: [], evidenceArchive: {},
    day: 1, timeBlock: "새벽", elapsedHours: 0, chapterEnteredAt: { [chapterId]: 0 }, deadlineFlags: {}, failedQuestIds: [], missedQuestIds: [],
    questTerminalStates: {}, questResolutionReceipts: {}, questReceiptSchemaVersion: 3, lastChoiceReceipt: null, lastChoiceSequence: 0,
    lastCombatRewardReceipt: null, combatRewardSequence: 0, restCount: 0, survivalLog: ["fixture:start"], pendingDeadlineEvent: null, deadlineReturnScreen: null, deadlineReturnEventId: null,
    visitedNodes: [], completedEvents: [], chapterProgress: 0, fieldActionBudget: chapter.field_action_budget, safehouseRestBudgets: {},
    battleState: null, failureState: null, saveSlots: {}, isInventoryOpen: false, isStatsOpen: false,
  });
}

function start(row: any): void {
  useGameStore.setState({ currentNodeId: row.node_id, currentEventId: row.event_id });
  eventRunner.startBattle(row.encounter_table_id, { sourceEventId: row.event_id });
  const battle = useGameStore.getState().battleState;
  assert.ok(battle?.active, `battle did not start ${row.event_id}`);
  assert.ok(row.eligible_enemy_ids.includes(battle.primaryEnemyId), `enemy binding drift ${row.event_id}:${battle.primaryEnemyId}`);
}

const rewardRows = authority.battles.filter((row: any) => row.reward_effects.length > 0);
assert.equal(rewardRows.length, 28);
assert.equal(rewardRows.reduce((sum: number, row: any) => sum + row.reward_effects.length, 0), 51);
assert.equal(rewardRows.filter((row: any) => row.choice_mode === "immediate").length, 5);

for (const row of rewardRows) {
  reset(row.chapter_id);
  start(row);
  const persistedDuringBattle = JSON.parse(memory.get("donggri-part1-survival-save-v1") ?? "{}");
  assert.equal(persistedDuringBattle.state?.battleState, null, `battle persisted ${row.event_id}`);
  assert.equal(persistedDuringBattle.state?.lastCombatRewardReceipt, null, `abandon receipt leaked ${row.event_id}`);
  eventRunner.finishBattle(true);
  let state = useGameStore.getState();
  const receipt = state.lastCombatRewardReceipt;
  assert.ok(receipt, `victory receipt missing ${row.event_id}`);
  assert.equal(receipt.sourceEventId, row.event_id);
  assert.equal(receipt.encounterTableId, row.encounter_table_id);
  assert.equal(receipt.bossId, row.boss_id);
  assert.equal(receipt.effects.length, row.reward_effects.length);
  assert.equal(receipt.sequence, 1);
  receipt.effects.forEach((effect, index) => {
    assert.equal(effect.effectIndex, index);
    assert.equal(effect.effectFingerprint.replace("fnv1a32:", "").length, 8);
    assert.notEqual(effect.beforeStateHash, effect.afterStateHash, `reward did not mutate state ${row.event_id}:${index}`);
    if (index > 0) assert.equal(effect.beforeStateHash, receipt.effects[index - 1].afterStateHash, `reward hash chain broke ${row.event_id}:${index}`);
  });
  assert.ok(receipt.effects.at(-1)?.afterStateHash, `final authored reward hash missing ${row.event_id}`);
  if (state.battleState?.active) {
    assert.notEqual(state.battleState.sourceEventId, row.event_id, `same battle remained active ${row.event_id}`);
    useGameStore.getState().endBattle();
    state = useGameStore.getState();
  }
  const afterFirstFinish = JSON.stringify({ stats: state.stats, flags: state.flags, inventory: state.inventory, completedEvents: state.completedEvents, receipt: state.lastCombatRewardReceipt, sequence: state.combatRewardSequence });
  eventRunner.finishBattle(true);
  state = useGameStore.getState();
  assert.equal(JSON.stringify({ stats: state.stats, flags: state.flags, inventory: state.inventory, completedEvents: state.completedEvents, receipt: state.lastCombatRewardReceipt, sequence: state.combatRewardSequence }), afterFirstFinish, `duplicate finish farmed ${row.event_id}`);

  reset(row.chapter_id);
  start(row);
  eventRunner.finishBattle(false);
  state = useGameStore.getState();
  assert.equal(state.lastCombatRewardReceipt, null, `defeat receipt leaked ${row.event_id}`);
  assert.equal(state.combatRewardSequence, 0, `defeat sequence advanced ${row.event_id}`);
  assert.equal(state.inventory.length, 0, `defeat granted inventory ${row.event_id}`);
  for (const effect of row.reward_effects) if (effect.op === "set_flag") assert.equal(state.flags[effect.target], undefined, `defeat granted flag ${row.event_id}`);

  reset(row.chapter_id);
  start(row);
  useGameStore.getState().endBattle();
  state = useGameStore.getState();
  assert.equal(state.lastCombatRewardReceipt, null, `abandon receipt leaked ${row.event_id}`);
  assert.equal(state.combatRewardSequence, 0, `abandon sequence advanced ${row.event_id}`);
}

for (const row of authority.battles.filter((entry: any) => entry.excluded_empty_reward)) {
  reset(row.chapter_id);
  start(row);
  eventRunner.finishBattle(true);
  assert.equal(useGameStore.getState().lastCombatRewardReceipt, null, `empty battle fabricated receipt ${row.event_id}`);
}

reset(rewardRows[0].chapter_id);
start(rewardRows[0]);
eventRunner.finishBattle(true);
const liveReceipt = useGameStore.getState().lastCombatRewardReceipt!;
const markup = renderToStaticMarkup(React.createElement(CombatRewardReceiptView, { receipt: liveReceipt }));
assert.match(markup, /aria-live="polite"/);
assert.match(markup, /data-testid="part1-combat-reward-receipt"/);
assert.equal((markup.match(/data-combat-reward-row=/g) ?? []).length, liveReceipt.effects.length);
for (const raw of [liveReceipt.sourceEventId, liveReceipt.encounterTableId, liveReceipt.bossId, liveReceipt.primaryEnemyId, ...liveReceipt.effects.map((row) => row.target)].filter(Boolean)) {
  assert.ok(!markup.includes(String(raw)), `raw id leaked to UI: ${raw}`);
}

console.log("[part1-combat-reward-runtime] PASS victories=28 effects=51 defeat=zero abandon=zero duplicate=zero immediate=5 empty=3 ui=aria-live raw-ids=zero");
