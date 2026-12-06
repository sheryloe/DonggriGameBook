import assert from "node:assert/strict";
import { installPart1ContentFetchFixture } from "./lib/part1ContentFetchFixture";

const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => memory.set(key, value), removeItem: (key: string) => memory.delete(key), clear: () => memory.clear(), key: (index: number) => [...memory.keys()][index] ?? null, get length() { return memory.size; } } });
installPart1ContentFetchFixture();
Object.defineProperty(globalThis, "Image", { configurable: true, value: class TestImage { src = ""; } });

const { contentLoader } = await import("../apps/part1/src/loaders/contentLoader");
const { useGameStore, PART1_SAVE_KEY } = await import("../apps/part1/src/store/gameStore");
const { eventRunner } = await import("../apps/part1/src/engine/eventRunner");
const { isRestEligibleNode } = await import("../apps/part1/src/utils/survival");
await contentLoader.loadAll();

const chapter = contentLoader.getChapter("CH01");
assert.ok(chapter);
// Arriving at a rest-eligible node shows the safehouse first and keeps the objective pending by design (eventRunner
// enterNode), so the arrival contract is exercised on an ordinary node. The first such event used to be the briefing on
// YD-01, which later became a rest node — that drift made this test fail from then on.
const targetEvent = chapter.events.find((event) => event.node_id && (event.choices?.length ?? 0) > 0 && (event.conditions?.length ?? 0) === 0
  && !isRestEligibleNode("CH01", chapter.nodes.find((node) => node.node_id === event.node_id)));
assert.ok(targetEvent);

function shortestPath(targetNodeId: string): string[] | null {
  for (const start of chapter!.nodes) {
    if (start.node_id === targetNodeId) continue;
    const queue: string[][] = [[start.node_id]];
    const seen = new Set([start.node_id]);
    while (queue.length) {
      const path = queue.shift()!;
      const node = chapter!.nodes.find((entry) => entry.node_id === path.at(-1));
      for (const connection of node?.connections ?? []) {
        if ((connection.requires?.length ?? 0) > 0 || seen.has(connection.to)) continue;
        const next = [...path, connection.to];
        if (connection.to === targetNodeId && next.length >= 3) return next;
        seen.add(connection.to);
        queue.push(next);
      }
    }
  }
  return null;
}

const path = shortestPath(targetEvent.node_id);
assert.ok(path, "need an unconditional multi-edge route fixture");
const startNode = chapter.nodes.find((node) => node.node_id === path[0])!;
useGameStore.setState({ currentChapterId: "CH01", currentNodeId: startNode.node_id, currentEventId: "SOURCE_EVENT", currentScreenId: "EVENT", visitedNodes: [startNode.node_id], completedEvents: [], flags: {}, pendingTravel: null, pendingDeadlineEvent: null, failureState: null, battleState: null, elapsedHours: 0, stats: { ...useGameStore.getState().stats, noise: 0, contamination: 0, infection: 0 } });

eventRunner.triggerEvent(targetEvent.event_id);
let state = useGameStore.getState();
assert.equal(state.currentNodeId, startNode.node_id, "cross-node event must not teleport");
assert.equal(state.currentScreenId, "CHAPTER_MAP");
assert.deepEqual(state.pendingTravel, { chapterId: "CH01", eventId: targetEvent.event_id, targetNodeId: targetEvent.node_id, sourceEventId: "SOURCE_EVENT" });

const invalidNode = chapter.nodes.find((node) => node.node_id !== startNode.node_id && !startNode.connections.some((connection) => connection.to === node.node_id));
assert.ok(invalidNode);
eventRunner.enterNode(invalidNode.node_id);
assert.equal(useGameStore.getState().currentNodeId, startNode.node_id, "non-edge movement must be rejected");
assert.equal(useGameStore.getState().pendingTravel?.eventId, targetEvent.event_id, "rejected move must preserve objective");

for (let index = 1; index < path.length - 1; index += 1) {
  eventRunner.enterNode(path[index]);
  state = useGameStore.getState();
  assert.equal(state.currentNodeId, path[index]);
  assert.equal(state.currentScreenId, "CHAPTER_MAP");
  assert.equal(state.pendingTravel?.eventId, targetEvent.event_id, "intermediate edge must preserve objective");
}

await Promise.resolve();
const persisted = JSON.parse(memory.get(PART1_SAVE_KEY) ?? "null");
assert.equal(persisted.version, 8);
assert.equal(persisted.state.pendingTravel.eventId, targetEvent.event_id, "pending travel must persist over reload");

eventRunner.enterNode(path.at(-1)!);
state = useGameStore.getState();
assert.equal(state.currentNodeId, targetEvent.node_id);
assert.equal(state.pendingTravel, null, "arrival must clear objective");
assert.equal(state.currentEventId, targetEvent.event_id, "arrival must open the exact pending event");
assert.equal(state.currentScreenId, "EVENT");

console.log(`[part1-map-travel-contract] PASS path=${path.join("->")} edges=${path.length - 1} invalid-edge=blocked persisted=v8 arrival=${targetEvent.event_id}`);
