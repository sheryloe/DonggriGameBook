import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type { Chapter, Choice, GameEvent, GameState } from "../apps/part1/src/types/game";
import { applyChoiceQuestReceipts, reconcileLegacyQuestReceipts } from "../apps/part1/src/utils/questReceipt";
import { closeChapterQuestLifecycle } from "../apps/part1/src/utils/questLifecycle";
import { getQuestStates } from "../apps/part1/src/utils/questState";

const root = process.cwd();
const chapter = JSON.parse(fs.readFileSync(path.join(root, "private", "content", "data", "chapters", "ch03.json"), "utf8")) as Chapter;

function state(): GameState {
  return {
    currentChapterId: "CH03", currentNodeId: null, currentEventId: null, currentScreenId: "EVENT", prologueSeen: true,
    stats: {}, flags: {}, inventory: [], day: 1, timeBlock: "새벽", elapsedHours: 12, chapterEnteredAt: { CH03: 0 },
    deadlineFlags: {}, failedQuestIds: [], missedQuestIds: [], questTerminalStates: {}, questResolutionReceipts: {}, questReceiptSchemaVersion: 3,
    restCount: 0, survivalLog: [], pendingDeadlineEvent: null, deadlineReturnScreen: null, deadlineReturnEventId: null,
    visitedNodes: [], completedEvents: [], chapterProgress: 0, fieldActionBudget: 0, battleState: null, failureState: null,
    saveSlots: {}, isInventoryOpen: false, isStatsOpen: false,
  };
}

const event = chapter.events.find((entry) => entry.event_id === "EV_CH03_BLACKOUT_REPAIR") as GameEvent;
assert.ok(event);
const successfulChoice = { ...(event.choices?.find((choice) => choice.choice_id === "ch03_blackout_fix") as Choice), quest_receipts: [
  { quest_track_id: "qt_ch03_side_power", outcome: "successful" as const },
  { quest_track_id: "qt_ch03_power", outcome: "successful" as const },
] };
const declinedChoice = { ...(event.choices?.find((choice) => choice.choice_id === "ch03_blackout_skip") as Choice), quest_receipts: [
  { quest_track_id: "qt_ch03_side_power", outcome: "declined" as const, legacy_when: ["flag:ch03_blackout_skipped"] },
  { quest_track_id: "qt_ch03_power", outcome: "declined" as const, legacy_when: ["flag:ch03_blackout_skipped"] },
] };

const successfulState = state();
Object.assign(successfulState, applyChoiceQuestReceipts(successfulState, event, successfulChoice, "CH03"));
assert.equal(successfulState.questResolutionReceipts.qt_ch03_side_power?.outcome, "successful");
assert.equal(successfulState.questResolutionReceipts.qt_ch03_power?.choiceId, "ch03_blackout_fix");
assert.equal(getQuestStates(chapter, successfulState).find((entry) => entry.quest.quest_track_id === "qt_ch03_power")?.status, "completed");

const declinedState = state();
declinedState.flags.quest_ch03_power_resolved = true;
Object.assign(declinedState, applyChoiceQuestReceipts(declinedState, event, declinedChoice, "CH03"));
assert.equal(getQuestStates(chapter, declinedState).find((entry) => entry.quest.quest_track_id === "qt_ch03_side_power")?.status, "declined", "explicit decline must beat a broad resolution flag");
const closedDeclined = closeChapterQuestLifecycle(chapter, declinedState);
assert.ok(!closedDeclined.missedQuestIds.includes("qt_ch03_side_power"), "declined receipt is already closed and must not become missed");

const noReceiptState = state();
noReceiptState.completedEvents = ["EV_CH03_BLACKOUT_REPAIR"];
assert.notEqual(getQuestStates(chapter, noReceiptState).find((entry) => entry.quest.quest_track_id === "qt_ch03_power")?.status, "completed", "completion_event alone must not complete a quest");

const progressChoice = { ...(event.choices?.[0] as Choice), quest_receipts: undefined };
assert.deepEqual(applyChoiceQuestReceipts(state(), event, progressChoice, "CH03").questResolutionReceipts, {}, "receipt-less progress choice stays non-terminal");

const legacyChapter = structuredClone(chapter);
const legacyEvent = legacyChapter.events.find((entry) => entry.event_id === event.event_id) as GameEvent;
legacyEvent.choices = [declinedChoice];
const legacyState = state();
legacyState.questReceiptSchemaVersion = 0;
legacyState.flags.ch03_blackout_skipped = true;
legacyState.flags.quest_ch03_power_resolved = true;
const reconciled = reconcileLegacyQuestReceipts([legacyChapter], legacyState);
assert.equal(reconciled.questResolutionReceipts.qt_ch03_side_power?.outcome, "declined", "legacy decline witness must beat objective fallback");
assert.equal(reconciled.questReceiptSchemaVersion, 3);

const runner = fs.readFileSync(path.join(root, "apps", "part1", "src", "engine", "eventRunner.ts"), "utf8");
const victoryEffects = runner.indexOf("event.combat?.victory_effects");
const combatReceipt = runner.indexOf("recordQuestReceipts(event, pendingChoice)");
const combatComplete = runner.indexOf("store.completeEvent(event.event_id)", combatReceipt);
assert.ok(victoryEffects >= 0 && combatReceipt > victoryEffects && combatComplete > combatReceipt, "combat receipt must be recorded after victory effects and before completion routing");
const choiceEffects = runner.indexOf("applyEffectsUntilFailure(choice.effects");
const directReceipt = runner.indexOf("recordQuestReceipts(event, choice)");
assert.ok(choiceEffects >= 0 && directReceipt > choiceEffects, "direct receipt must follow successful choice effects");

console.log("[part1-quest-resolution-receipts] PASS explicit=successful+declined multi-quest=true completion-event-fallback=false combat-victory-order=true migration=conservative");
