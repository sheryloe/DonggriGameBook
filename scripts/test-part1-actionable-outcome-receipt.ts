import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { installPart1ContentFetchFixture } from "./lib/part1ContentFetchFixture";
import { beginLastChoiceTransaction, commitLastChoiceTransaction, stableHash } from "../apps/part1/src/utils/lastChoiceReceipt";
import { checkConditions, evaluateCondition } from "../apps/part1/src/engine/conditions";

const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => memory.set(key, value), removeItem: (key: string) => memory.delete(key), clear: () => memory.clear(), key: (index: number) => [...memory.keys()][index] ?? null, get length() { return memory.size; } } });
installPart1ContentFetchFixture();
const { contentLoader } = await import("../apps/part1/src/loaders/contentLoader");
const { useGameStore } = await import("../apps/part1/src/store/gameStore");
const { eventRunner } = await import("../apps/part1/src/engine/eventRunner");
await contentLoader.loadAll();
await Promise.all(["CH02", "CH03", "CH04", "CH05"].map((chapterId) => contentLoader.ensureChapter(chapterId)));
const chapterIds = ["CH01", "CH02", "CH03", "CH04", "CH05"];
const rows: any[] = [];
type FixtureState = { stats: Record<string, number>; flags: Record<string, boolean>; inventory: Array<{ item_id: string; quantity: number }> };
function setInventory(state: FixtureState, itemId: string, quantity: number): void {
  const found = state.inventory.find((item) => item.item_id === itemId);
  if (found) found.quantity = quantity;
  else state.inventory.push({ item_id: itemId, quantity });
}
function applyPrimitive(raw: string, state: FixtureState): void {
  const normalized = raw.trim();
  if (!normalized) return;
  if (normalized.startsWith("!")) {
    const key = normalized.slice(1).replace(/^(flag|item|loot|stat):/u, "");
    if (normalized.includes("item:") || normalized.includes("loot:")) setInventory(state, key, 0);
    else if (normalized.includes("stat:")) state.stats[key] = 0;
    else state.flags[key] = false;
    return;
  }
  const comparison = normalized.match(/^([A-Za-z0-9_.:-]+)\s*(<=|>=|==|=|<|>)\s*(-?\d+(?:\.\d+)?)$/u);
  if (comparison) {
    const [, rawKey, op, rawValue] = comparison;
    const key = rawKey.replace(/^(flag|item|loot|stat):/u, "");
    const target = Number(rawValue);
    const value = op === ">" ? target + 1 : op === "<" ? target - 1 : target;
    if (rawKey.startsWith("item:") || rawKey.startsWith("loot:")) setInventory(state, key, value);
    else if (rawKey.startsWith("flag:")) state.flags[key] = value !== 0;
    else state.stats[key] = value;
    return;
  }
  const key = normalized.replace(/^(flag|item|loot|stat):/u, "");
  if (normalized.startsWith("item:") || normalized.startsWith("loot:")) setInventory(state, key, 1);
  else if (normalized.startsWith("stat:")) state.stats[key] = 1;
  else state.flags[key] = true;
}
function satisfyConditions(conditions: string[] | undefined, initialState: FixtureState): FixtureState {
  let state: FixtureState = { stats: { ...initialState.stats }, flags: { ...initialState.flags }, inventory: initialState.inventory.map((item) => ({ ...item })) };
  for (const condition of conditions ?? []) {
    const options = String(condition).split("|").map((part) => part.trim()).filter(Boolean);
    let selected: FixtureState | null = null;
    for (const option of options) {
      const candidate: FixtureState = { stats: { ...state.stats }, flags: { ...state.flags }, inventory: state.inventory.map((item) => ({ ...item })) };
      applyPrimitive(option, candidate);
      if (evaluateCondition(option, candidate as any)) { selected = candidate; break; }
    }
    assert.ok(selected, "unsupported_target_condition:" + condition);
    state = selected;
  }
  assert.equal(checkConditions(conditions, state as any), true, "target_conditions_unsatisfied");
  return state;
}
for (const chapterId of chapterIds) {
  const chapter: any = contentLoader.getChapter(chapterId);
  assert.ok(chapter, chapterId + ":chapter_missing");
  const events = new Map(chapter.events.map((event: any) => [event.event_id, event]));
  for (const event of chapter.events) for (const choice of event.choices ?? []) {
    const outcome: any = events.get(choice.next_event_id);
    if (outcome?.event_type !== "outcome") continue;
    const outcomeChoice = outcome.choices?.[0];
    assert.ok(outcomeChoice, chapterId + ":" + outcome.event_id + ":outcome_choice_missing");
    assert.equal(outcome.choices.length, 1);
    assert.equal((outcome.on_enter_effects ?? []).length + (outcome.on_complete_effects ?? []).length + (outcomeChoice.effects ?? []).length, 0);
    const outcomeNext = outcomeChoice.next_event_id ?? outcome.next_event_id ?? null;
    const target: any = outcomeNext && !String(outcomeNext).startsWith("END_") ? events.get(outcomeNext) : null;
    rows.push({ chapter_id: chapterId, source_event_id: event.event_id, source_event_type: event.event_type, choice_id: choice.choice_id, outcome_event_id: outcome.event_id, outcome_choice_id: outcomeChoice.choice_id, outcome_next: outcomeNext, combat: Boolean(event.combat) || String(event.event_type).toLowerCase() === "battle" || String(event.event_type).toLowerCase() === "boss", targetEventConditions: target?.conditions ?? [], targetChoiceConditions: target?.choices?.[0]?.conditions ?? [], source: event, choice, outcome, outcomeChoice, target });
  }
}
const projection = rows.map(({ source, choice, outcome, outcomeChoice, target, targetEventConditions, targetChoiceConditions, ...row }) => row);
const projectionSha = createHash("sha256").update(JSON.stringify(projection)).digest("hex");
assert.equal(rows.length, 213);
assert.equal(new Set(rows.map((row) => row.chapter_id + "::" + row.outcome_event_id)).size, 213);
assert.equal(rows.filter((row) => row.combat).length, 6);
assert.equal(rows.filter((row) => row.targetEventConditions.length > 0).length, 44);
assert.equal(projectionSha, "87380cbf6c759c113e4f7b8ccc1d661cb64707aa80500f7d02a75ac0ea2141b7");
const initial: any = useGameStore.getState();
for (const [index, row] of rows.entries()) {
  const transaction = beginLastChoiceTransaction(row.chapter_id, row.source, row.choice);
  const receipt = commitLastChoiceTransaction(transaction, index + 1, index + 10, row.combat ? "combat_victory" : "immediate");
  const targetConditions = [...row.targetEventConditions, ...row.targetChoiceConditions];
  const fixture = satisfyConditions(targetConditions, { stats: { ...initial.stats }, flags: {}, inventory: [] });
  useGameStore.setState({ currentChapterId: row.chapter_id, currentNodeId: row.outcome.node_id, currentEventId: row.outcome_event_id, currentScreenId: "EVENT", stats: fixture.stats as any, flags: fixture.flags, inventory: fixture.inventory as any, completedEvents: [row.source_event_id], visitedNodes: [row.outcome.node_id], lastChoiceReceipt: receipt, lastChoiceSequence: index + 1, elapsedHours: index + 10, chapterEnteredAt: { [row.chapter_id]: index + 10 }, deadlineFlags: {}, pendingDeadlineEvent: null, deadlineReturnScreen: null, deadlineReturnEventId: null, pendingTravel: null, battleState: null, failureState: null, failedQuestIds: [], missedQuestIds: [], questTerminalStates: {}, questResolutionReceipts: {}, survivalLog: [] });
  const before: any = useGameStore.getState();
  assert.equal(checkConditions(targetConditions, before), true, row.outcome_event_id + ":target_fixture_invalid");
  const beforeHash = stableHash(before.lastChoiceReceipt);
  assert.equal(eventRunner.canSelectChoice(row.outcomeChoice), true, row.outcome_event_id + ":outcome_choice_locked");
  eventRunner.selectChoice(row.outcomeChoice);
  const after: any = useGameStore.getState();
  assert.equal(stableHash(after.lastChoiceReceipt), beforeHash, row.outcome_event_id + ":receipt_overwritten");
  assert.equal(after.lastChoiceSequence, before.lastChoiceSequence, row.outcome_event_id + ":sequence_changed");
  assert.equal(after.lastChoiceReceipt?.sourceEventId, row.source_event_id);
  assert.equal(after.lastChoiceReceipt?.choiceId, row.choice_id);
  assert.ok(after.completedEvents.includes(row.outcome_event_id), row.outcome_event_id + ":not_completed");
  assert.notEqual(after.currentEventId, row.outcome_event_id, row.outcome_event_id + ":did_not_route");
  if (row.outcome_next?.startsWith("END_")) assert.equal(after.currentScreenId, "RESULT", row.outcome_event_id + ":ending_route");
  else if (!row.outcome_next) assert.equal(after.currentScreenId, "CHAPTER_MAP", row.outcome_event_id + ":map_route");
  else if (row.target?.node_id && row.target.node_id !== row.outcome.node_id) {
    assert.equal(after.currentScreenId, "CHAPTER_MAP", row.outcome_event_id + ":travel_route");
    assert.equal(after.currentEventId, null, row.outcome_event_id + ":travel_event_clear");
    assert.equal(after.pendingTravel?.eventId, row.outcome_next, row.outcome_event_id + ":travel_event");
    assert.equal(after.pendingTravel?.targetNodeId, row.target.node_id, row.outcome_event_id + ":travel_node");
  } else assert.equal(after.currentEventId, row.outcome_next, row.outcome_event_id + ":next_route");
}
console.log(JSON.stringify({ pass: true, pairs: rows.length, outcomes: 213, combat_or_boss_pairs: 6, receipt_overwrites: 0, sequence_changes: 0, completion_failures: 0, routing_failures: 0, projection_sha256: projectionSha }));
