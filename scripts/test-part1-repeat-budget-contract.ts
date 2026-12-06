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
Object.defineProperty(globalThis, "Image", {
  configurable: true,
  value: class TestImage { src = ""; },
});

const { contentLoader } = await import("../apps/part1/src/loaders/contentLoader");
const { useGameStore } = await import("../apps/part1/src/store/gameStore");
const { eventRunner } = await import("../apps/part1/src/engine/eventRunner");
await contentLoader.loadAll();
Object.defineProperty(contentLoader, "preloadChapterAssets", {
  configurable: true,
  value: async () => {},
});

const chapter = contentLoader.getChapter("CH01");
assert.ok(chapter);
const repeatEvent = chapter.events.find((event) => event.event_id === "EV_CH01_CONCOURSE_CACHE") as GameEvent;
assert.ok(repeatEvent?.repeatable);
const choice = repeatEvent.choices.find((entry) => (entry.conditions?.length ?? 0) === 0) as Choice;
assert.ok(choice);

function resetWithBudget(fieldActionBudget: number, completedEvents: string[] = []) {
  useGameStore.setState({
    currentChapterId: "CH01",
    currentNodeId: repeatEvent.node_id,
    currentEventId: null,
    currentScreenId: "CHAPTER_MAP",
    flags: {},
    inventory: [],
    visitedNodes: [repeatEvent.node_id],
    completedEvents,
    fieldActionBudget,
    battleState: null,
    failureState: null,
    pendingDeadlineEvent: null,
  });
}

function playOnce() {
  eventRunner.triggerEvent(repeatEvent.event_id);
  assert.equal(useGameStore.getState().currentEventId, repeatEvent.event_id);
  eventRunner.selectChoice(choice);
}

resetWithBudget(2);
playOnce();
assert.equal(useGameStore.getState().fieldActionBudget, 2, "first completion must not consume repeat budget");
assert.ok(useGameStore.getState().completedEvents.includes(repeatEvent.event_id));

useGameStore.setState({ currentEventId: null, currentScreenId: "CHAPTER_MAP", currentNodeId: repeatEvent.node_id });
playOnce();
assert.equal(useGameStore.getState().fieldActionBudget, 1, "first repeat must consume one action");

useGameStore.setState({ currentEventId: null, currentScreenId: "CHAPTER_MAP", currentNodeId: repeatEvent.node_id });
playOnce();
assert.equal(useGameStore.getState().fieldActionBudget, 0, "second repeat must consume the last action");

useGameStore.setState({ currentEventId: null, currentScreenId: "CHAPTER_MAP", currentNodeId: repeatEvent.node_id });
eventRunner.triggerEvent(repeatEvent.event_id);
assert.notEqual(useGameStore.getState().currentEventId, repeatEvent.event_id, "exhausted repeat event must not reopen");
assert.equal(useGameStore.getState().fieldActionBudget, 0);

resetWithBudget(100, [repeatEvent.event_id]);
playOnce();
assert.equal(useGameStore.getState().fieldActionBudget, 1, "legacy placeholder 100 must clamp to authored max before spending");

await eventRunner.enterChapter("CH02");
assert.equal(useGameStore.getState().fieldActionBudget, 2, "chapter entry must initialize authored budget");

console.log("[part1-repeat-budget-contract] PASS first=free repeats=2 exhausted=closed legacy100=clamped chapter-entry=2");
