import assert from "node:assert/strict";
import type { Choice, GameEvent } from "../apps/part1/src/types/game";
import { installPart1ContentFetchFixture } from "./lib/part1ContentFetchFixture";

const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => memory.get(key) ?? null,
    setItem: (key: string, value: string) => memory.set(key, value),
    removeItem: (key: string) => memory.delete(key),
    clear: () => memory.clear(),
    key: (index: number) => [...memory.keys()][index] ?? null,
    get length() { return memory.size; },
  },
});

installPart1ContentFetchFixture();

const { contentLoader } = await import("../apps/part1/src/loaders/contentLoader");
const { useGameStore } = await import("../apps/part1/src/store/gameStore");
const { eventRunner } = await import("../apps/part1/src/engine/eventRunner");
await contentLoader.loadAll();
await Promise.all(["CH02", "CH03", "CH04", "CH05"].map((chapterId) => contentLoader.ensureChapter(chapterId)));
console.log("[part1-combat-choice-contract] content-loaded");

const baseStats = { ...useGameStore.getState().stats };
function resetFor(chapterId: string, event: GameEvent) {
  useGameStore.setState({
    currentChapterId: chapterId,
    currentNodeId: event.node_id,
    currentEventId: null,
    currentScreenId: "CHAPTER_MAP",
    stats: { ...baseStats },
    flags: {},
    inventory: [],
    visitedNodes: [],
    completedEvents: [],
    battleState: null,
    failureState: null,
    pendingTravel: null,
    pendingDeadlineEvent: null,
  });
}

function eventById(chapterId: string, eventId: string): GameEvent {
  const event = contentLoader.getChapter(chapterId)?.events.find((entry) => entry.event_id === eventId);
  assert.ok(event, `${chapterId}:${eventId} must exist`);
  return event;
}

const combatEvents: Array<{ chapterId: string; event: GameEvent }> = [];
for (const chapterId of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const chapter = contentLoader.getChapter(chapterId);
  assert.ok(chapter, `${chapterId} must load`);
  for (const event of chapter.events) {
    if (event.combat || event.event_type === "BATTLE" || event.event_type === "boss") combatEvents.push({ chapterId, event });
  }
}
const withChoices = combatEvents.filter(({ event }) => (event.choices?.length ?? 0) > 0);
const withoutChoices = combatEvents.filter(({ event }) => (event.choices?.length ?? 0) === 0);
assert.equal(combatEvents.length, 31, "P1 combat event inventory drift");
assert.equal(withChoices.length, 26, "choice-bearing combat event inventory drift");
assert.equal(withoutChoices.length, 5, "immediate combat event inventory drift");
assert.equal(withChoices.reduce((total, { event }) => total + event.choices.length, 0), 54, "authored combat choice inventory drift");
console.log("[part1-combat-choice-contract] inventory-verified");

for (const { chapterId, event } of withChoices) {
  resetFor(chapterId, event);
  eventRunner.triggerEvent(event.event_id);
  assert.equal(useGameStore.getState().currentScreenId, "EVENT", `${event.event_id} must expose choices before battle`);
  assert.equal(useGameStore.getState().battleState, null, `${event.event_id} must not auto-start battle`);
}
for (const { chapterId, event } of withoutChoices) {
  resetFor(chapterId, event);
  eventRunner.triggerEvent(event.event_id);
  assert.equal(useGameStore.getState().currentScreenId, "BATTLE", `${event.event_id} must start immediately`);
  assert.equal(useGameStore.getState().battleState?.sourceEventId, event.event_id);
}
console.log("[part1-combat-choice-contract] entry-modes-verified");

const boss = eventById("CH01", "EV_CH01_BOSS_BROADCAST");
const liveChoice = boss.choices.find((choice) => choice.choice_id === "ch01_boss_broadcast_live") as Choice;
resetFor("CH01", boss);
eventRunner.triggerEvent(boss.event_id);
eventRunner.selectChoice(liveChoice);
let state = useGameStore.getState();
assert.equal(state.currentScreenId, "BATTLE");
assert.equal(state.battleState?.pendingChoiceId, liveChoice.choice_id);
assert.equal(state.flags.chapter_01_escape_ready, undefined, "choice effect must wait for victory");
assert.equal(state.stats.noise, 0, "choice cost must wait for victory");
eventRunner.finishBattle(false);
state = useGameStore.getState();
assert.equal(state.flags.chapter_01_escape_ready, undefined, "defeat must discard pending choice effects");
assert.equal(state.stats.noise, 0, "defeat must not charge pending choice effects");

resetFor("CH01", boss);
eventRunner.triggerEvent(boss.event_id);
eventRunner.selectChoice(liveChoice);
const persistedDuringBattle = JSON.parse(memory.get("donggri-part1-survival-save-v1") ?? "{}");
assert.equal(persistedDuringBattle.state?.battleState, null, "pending battle state must not persist");
assert.equal(persistedDuringBattle.state?.currentScreenId, "CHAPTER_MAP", "hydrated battle screen must fail closed to map");
eventRunner.finishBattle(true);
state = useGameStore.getState();
assert.equal(state.flags.chapter_01_escape_ready, true);
assert.equal(state.flags.ch01_boss_down, true);
assert.equal(state.stats.noise, 3);
assert.equal(state.stats.injury, 2);
assert.equal(state.currentEventId, "EV_CH01_BOSS_BROADCAST_OUTCOME_LIVE", "selected next event must win over the first-choice fallback");
const afterFirstFinish = JSON.stringify({ stats: state.stats, flags: state.flags, inventory: state.inventory, completedEvents: state.completedEvents });
eventRunner.finishBattle(true);
state = useGameStore.getState();
assert.equal(JSON.stringify({ stats: state.stats, flags: state.flags, inventory: state.inventory, completedEvents: state.completedEvents }), afterFirstFinish, "second finish must be a no-op");

const stairAmbush = eventById("CH03", "EV_CH03_STAIR_AMBUSH");
const showroomBypass = stairAmbush.choices.find((choice) => choice.choice_id === "ch03_skip_showroom") as Choice;
assert.equal(showroomBypass.resolution_mode, "bypass");
assert.ok(showroomBypass.consequence_text?.includes("누적 부담 1과 소음 2"));
resetFor("CH03", stairAmbush);
eventRunner.triggerEvent(stairAmbush.event_id);
eventRunner.selectChoice(showroomBypass);
state = useGameStore.getState();
assert.equal(state.battleState, null, "bypass must not start the skipped combat");
assert.equal(state.currentScreenId, "CHAPTER_MAP", "cross-node bypass follow-up must return to map");
assert.equal(state.currentEventId, null);
assert.deepEqual(state.pendingTravel, {
  chapterId: "CH03",
  eventId: "EV_CH03_POWER_ROUTING",
  targetNodeId: "JS-05",
  sourceEventId: "EV_CH03_STAIR_AMBUSH",
});
assert.equal(state.stats["route.strain"], Number(baseStats["route.strain"] ?? 0) + 1);
assert.equal(state.stats.noise, Number(baseStats.noise ?? 0) + 2);
assert.equal(state.flags.ch03_stair_cleared, undefined, "bypass must not apply combat victory effects");
assert.ok(state.completedEvents.includes(stairAmbush.event_id));
const bypassConsequenceIndex = state.survivalLog.findLastIndex((line) => line.includes(showroomBypass.consequence_text ?? ""));
const bypassTimeIndex = state.survivalLog.findLastIndex((line) => line.includes(`선택: ${showroomBypass.label}`));
assert.ok(bypassConsequenceIndex >= 0 && bypassConsequenceIndex < bypassTimeIndex, "bypass consequence must be recorded before the time log");
eventRunner.enterNode("JS-04");
state = useGameStore.getState();
// WI-157 (2026-09-15): a detour node opens its own events but never consumes the deferred follow-up.
assert.notEqual(state.currentEventId, "EV_CH03_POWER_ROUTING", "intermediate edge must not open the deferred follow-up");
assert.equal(state.pendingTravel?.targetNodeId, "JS-05", "intermediate edge must preserve the deferred follow-up");
useGameStore.getState().setEvent(null);
useGameStore.getState().setScreen("CHAPTER_MAP");
eventRunner.enterNode("JS-05");
state = useGameStore.getState();
assert.equal(state.currentScreenId, "EVENT", "valid edge arrival must open the deferred follow-up");
assert.equal(state.currentEventId, "EV_CH03_POWER_ROUTING");
assert.equal(state.pendingTravel, null);

console.log("[part1-combat-choice-contract] PASS events=31 choice-bearing=26 immediate=5 authored-choices=54 victory=once defeat=zero hydration=zero bypass=immediate");
