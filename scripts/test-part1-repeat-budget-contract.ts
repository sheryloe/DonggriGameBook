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

// r260: a finished repeat search (p85) must not hide an unfinished scene of the same place (p80/p60), and walking into a place with only the finished search left must not open it.
const serverHall = await contentLoader.ensureChapter("CH05");
const purge = serverHall.events.find((event) => event.event_id === "EV_CH05_SERVER_PURGE") as GameEvent;
const hall = serverHall.nodes.find((node) => node.node_id === purge.node_id)!;
const neighbor = serverHall.nodes.find((node) => node.connections.some((edge) => edge.to === hall.node_id))!;
function enterHall(from: string, completedEvents: string[]) {
  useGameStore.setState({ currentChapterId: "CH05", currentNodeId: from, currentEventId: null, currentScreenId: "CHAPTER_MAP", visitedNodes: [from, hall.node_id], completedEvents, flags: {}, fieldActionBudget: 2, pendingTravel: null, pendingDeadlineEvent: null, battleState: null, failureState: null });
  eventRunner.enterNode(hall.node_id);
}
for (const from of [hall.node_id, neighbor.node_id]) {
  enterHall(from, [purge.event_id]);
  assert.equal(useGameStore.getState().currentEventId, "EV_CH05_DATA_ACCESS", "unfinished scene opens before the finished search");
}
const onlySearch = [purge.event_id, "EV_CH05_DATA_ACCESS", "EV_CH05_DATA_SANITIZE"];
enterHall(neighbor.node_id, onlySearch);
assert.equal(useGameStore.getState().currentScreenId, "CHAPTER_MAP", "walking in must not start a repeat search");
assert.equal(useGameStore.getState().currentNodeId, hall.node_id);
assert.equal(useGameStore.getState().fieldActionBudget, 2);
eventRunner.enterNode(hall.node_id);
assert.equal(useGameStore.getState().currentEventId, purge.event_id, "a second press opens the repeat search");

console.log("[part1-repeat-budget-contract] PASS first=free repeats=2 exhausted=closed legacy100=clamped chapter-entry=2");
