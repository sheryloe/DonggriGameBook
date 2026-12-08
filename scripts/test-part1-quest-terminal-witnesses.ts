import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { Chapter, Choice, GameEvent, GameState } from "../apps/part1/src/types/game";
import { installPart1ContentFetchFixture } from "./lib/part1ContentFetchFixture";

const root = process.cwd();
const sha256 = (value: unknown) => createHash("sha256").update(typeof value === "string" ? value : JSON.stringify(value)).digest("hex");
const authority = JSON.parse(fs.readFileSync(path.join(root, "private", "content", "data", "part1.quest-terminal-witness-authority.json"), "utf8"));

const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: {
  getItem: (key: string) => memory.get(key) ?? null,
  setItem: (key: string, value: string) => { memory.set(key, value); },
  removeItem: (key: string) => { memory.delete(key); },
  clear: () => memory.clear(),
} });
installPart1ContentFetchFixture(root);

const { contentLoader } = await import("../apps/part1/src/loaders/contentLoader");
await contentLoader.loadAll();
await Promise.all(["CH02", "CH03", "CH04", "CH05"].map((chapterId) => contentLoader.ensureChapter(chapterId)));
const { useGameStore } = await import("../apps/part1/src/store/gameStore");
const { eventRunner } = await import("../apps/part1/src/engine/eventRunner");
const { checkConditions } = await import("../apps/part1/src/engine/conditions");
const { getQuestStates } = await import("../apps/part1/src/utils/questState");
const { applyChoiceQuestReceipts } = await import("../apps/part1/src/utils/questReceipt");
const { PART1_DEADLINES } = await import("../apps/part1/src/utils/survival");

const chapters = Object.fromEntries(["CH01", "CH02", "CH03", "CH04", "CH05"].map((id) => [id, contentLoader.getChapter(id) as Chapter]));
const initialStats = { injury: 0, maxInjury: 100, infection: 0, maxInfection: 100, stamina: 100, maxStamina: 100, mental: 100, maxMental: 100, level: 1, exp: 0, noise: 0, contamination: 0, battery_charge: 100, filter_integrity: 100, heat: 0, temporary_resistance: 0, stagger: 0 };

function reset(chapterId: string): void {
  const chapter = chapters[chapterId];
  useGameStore.setState({
    currentChapterId: chapterId, currentNodeId: null, currentEventId: null, currentScreenId: "CHAPTER_MAP", prologueSeen: true,
    stats: { ...initialStats }, flags: {}, inventory: [], inventoryQuarantineDiagnostics: [], itemRuntimeReceipts: [], evidenceArchive: {},
    day: 1, timeBlock: "새벽", elapsedHours: 0, chapterEnteredAt: { [chapterId]: 0 }, deadlineFlags: {}, failedQuestIds: [], missedQuestIds: [],
    questTerminalStates: {}, questResolutionReceipts: {}, questReceiptSchemaVersion: 3, lastChoiceReceipt: null, lastChoiceSequence: 0,
    restCount: 0, survivalLog: ["fixture:start"], pendingDeadlineEvent: null, deadlineReturnScreen: null, deadlineReturnEventId: null, pendingTravel: null,
    visitedNodes: [], completedEvents: [], chapterProgress: 0, fieldActionBudget: chapter.field_action_budget, safehouseRestBudgets: {},
    battleState: null, failureState: null, saveSlots: {}, isInventoryOpen: false, isStatsOpen: false,
  });
}

function eventChoice(chapterId: string, eventId: string, choiceId: string): { event: GameEvent; choice: Choice } {
  const event = chapters[chapterId].events.find((entry) => entry.event_id === eventId);
  const choice = event?.choices?.find((entry) => entry.choice_id === choiceId);
  assert.ok(event, `missing event ${chapterId}:${eventId}`);
  assert.ok(choice, `missing choice ${chapterId}:${eventId}:${choiceId}`);
  return { event, choice };
}

function executeChoice(chapterId: string, eventId: string, choiceId: string, resolution = "choice"): void {
  const { event, choice } = eventChoice(chapterId, eventId, choiceId);
  assert.ok(checkConditions(event.conditions ?? [], useGameStore.getState()), `event conditions unreachable ${eventId}`);
  assert.ok(checkConditions(choice.conditions ?? [], useGameStore.getState()), `choice conditions unreachable ${eventId}:${choiceId}`);
  useGameStore.setState({ currentNodeId: event.node_id ?? null });
  eventRunner.triggerEvent(eventId);
  assert.equal(useGameStore.getState().currentEventId, eventId, `event runner did not enter ${eventId}`);
  assert.equal(eventRunner.canSelectChoice(choice), true, `choice runner rejected ${eventId}:${choiceId}`);
  eventRunner.selectChoice(choice);
  if (resolution === "victory") {
    assert.ok(useGameStore.getState().battleState?.active, `battle did not start ${eventId}:${choiceId}`);
    eventRunner.finishBattle(true);
  }
}

function stateProjection(state: GameState, questId: string): unknown {
  return {
    quest_id: questId, receipt: state.questResolutionReceipts[questId] ?? null, terminal: state.questTerminalStates[questId] ?? null,
    failed: state.failedQuestIds.includes(questId), missed: state.missedQuestIds.includes(questId), deadline: state.deadlineFlags[questId] ?? null,
    screen: state.currentScreenId, flags: Object.entries(state.flags).filter(([, value]) => value).map(([key]) => key).sort(),
    inventory: state.inventory.map((entry) => [entry.item_id, entry.quantity]).sort(), completed_events: [...state.completedEvents].sort(),
    elapsed_hours: state.elapsedHours,
  };
}

function questStatus(chapterId: string, questId: string): string | undefined {
  return getQuestStates(chapters[chapterId], useGameStore.getState()).find((row) => row.quest.quest_track_id === questId)?.status;
}

const executionRecords: unknown[] = [];
for (const witness of authority.successful_witnesses) {
  reset(witness.chapter_id);
  const before = sha256(stateProjection(useGameStore.getState(), witness.quest_id));
  for (const step of witness.producer_chain) {
    executeChoice(witness.chapter_id, step.event_id, step.choice_id, step.resolution);
    assert.ok(checkConditions(step.produces, useGameStore.getState()), `producer failed ${witness.quest_id}:${step.event_id}`);
  }
  executeChoice(witness.chapter_id, witness.event_id, witness.choice_id, witness.execution_surface === "event_runner_victory" ? "victory" : "choice");
  const state = useGameStore.getState();
  assert.equal(state.questResolutionReceipts[witness.quest_id]?.outcome, "successful", `successful receipt ${witness.quest_id}`);
  assert.equal(questStatus(witness.chapter_id, witness.quest_id), "completed", `completed status ${witness.quest_id}`);
  executionRecords.push({ witness_id: witness.witness_id, witness_payload_sha256: witness.witness_payload_sha256, before_state_sha256: before, after_state_sha256: sha256(stateProjection(state, witness.quest_id)) });
}

for (const witness of authority.policy_failure_witnesses) {
  reset(witness.chapter_id);
  const before = sha256(stateProjection(useGameStore.getState(), witness.quest_id));
  if (witness.failure_policy === "mission_failure") {
    const triggerEvent = chapters[witness.chapter_id].events.find((event) => event.event_id === witness.trigger.event_id);
    assert.ok(triggerEvent, `failure trigger event missing ${witness.trigger.event_id}`);
    useGameStore.setState({ currentNodeId: triggerEvent.node_id ?? null });
    eventRunner.triggerEvent(witness.trigger.event_id);
    assert.ok(useGameStore.getState().battleState?.active, `failure battle did not start ${witness.quest_id}`);
    useGameStore.getState().updateStat("injury", 94);
    eventRunner.finishBattle(false);
  } else if (witness.failure_policy === "deadline") {
    const deadline = PART1_DEADLINES.find((entry) => entry.questId === witness.quest_id);
    assert.ok(deadline, `deadline missing ${witness.quest_id}`);
    useGameStore.getState().advanceTime(deadline.hoursAfterChapterEntry, `fixture deadline ${witness.quest_id}`);
  } else {
    eventRunner.completeChapter();
  }
  const state = useGameStore.getState();
  assert.equal(state.questTerminalStates[witness.quest_id]?.status, witness.terminal_kind, `terminal kind ${witness.quest_id}`);
  assert.equal(state.questTerminalStates[witness.quest_id]?.reason, witness.failure_policy, `terminal reason ${witness.quest_id}`);
  assert.equal(questStatus(witness.chapter_id, witness.quest_id), witness.terminal_kind, `terminal status view ${witness.quest_id}`);
  executionRecords.push({ witness_id: witness.witness_id, witness_payload_sha256: witness.witness_payload_sha256, before_state_sha256: before, after_state_sha256: sha256(stateProjection(state, witness.quest_id)) });
}

const declineRecords: unknown[] = [];
for (const witness of authority.declined_truth_paths) {
  reset(witness.chapter_id);
  const { event, choice } = eventChoice(witness.chapter_id, witness.event_id, witness.choice_id);
  const before = useGameStore.getState();
  const once = applyChoiceQuestReceipts(before, event, choice, witness.chapter_id);
  const afterOnce = { ...before, ...once } as GameState;
  const twice = applyChoiceQuestReceipts(afterOnce, event, choice, witness.chapter_id);
  assert.deepEqual(twice.questResolutionReceipts, once.questResolutionReceipts, `decline idempotence ${witness.quest_id}:${witness.choice_id}`);
  assert.equal(once.questResolutionReceipts[witness.quest_id]?.outcome, "declined", `decline truth ${witness.quest_id}:${witness.choice_id}`);
  declineRecords.push({ quest_id: witness.quest_id, choice_id: witness.choice_id, witness_payload_sha256: witness.witness_payload_sha256, state_sha256: sha256(once) });
}

assert.equal(executionRecords.length, 54);
assert.equal(declineRecords.length, 11);
console.log(JSON.stringify({ schema: "donggrol.part1.quest_terminal_witness_execution.v1", pass: true, fixture_executable: executionRecords.length, browser_route_claimed: 0, successful: 27, policy_failure: 27, declined_truth_idempotence: declineRecords.length, execution_sha256: sha256(executionRecords), decline_sha256: sha256(declineRecords) }, null, 2));
