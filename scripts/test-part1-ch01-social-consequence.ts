import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const memory = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => memory.set(key, value), removeItem: (key: string) => memory.delete(key), clear: () => memory.clear(), key: (index: number) => [...memory.keys()][index] ?? null, get length() { return memory.size; } } });
const runtimeRoot = path.resolve(root, "public", "runtime-content");
Object.defineProperty(globalThis, "fetch", { configurable: true, value: async (input: string | URL | Request) => {
  const rawUrl = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const pathname = new URL(rawUrl, "http://part1.test").pathname;
  const relative = pathname.replace(/^\/runtime-content\//u, "");
  const filePath = path.resolve(runtimeRoot, relative);
  if (!pathname.startsWith("/runtime-content/") || !filePath.startsWith(`${runtimeRoot}${path.sep}`) || !fs.existsSync(filePath)) {
    return new Response("not found", { status: 404, headers: { "content-type": "text/plain" } });
  }
  const body = fs.readFileSync(filePath, "utf8");
  return new Response(body, { status: 200, headers: { "content-type": "application/json" } });
} });
const { contentLoader } = await import("../apps/part1/src/loaders/contentLoader");
const { useGameStore } = await import("../apps/part1/src/store/gameStore");
const { eventRunner } = await import("../apps/part1/src/engine/eventRunner");
await contentLoader.loadAll();
const chapter = contentLoader.getChapter("CH01");
assert.ok(chapter);
const writerEvent = chapter.events.find((event) => event.event_id === "EV_CH01_WRITER_SAFEHOUSE");
const signalEvent = chapter.events.find((event) => event.event_id === "EV_CH01_ROOFTOP_SIGNAL");
const writerChoice = writerEvent?.choices?.find((choice) => choice.choice_id === "ch01_writer_safe_loot");
const signalChoice = signalEvent?.choices?.find((choice) => choice.choice_id === "ch01_signal_keep_broadcast");
assert.ok(writerEvent && signalEvent && writerChoice && signalChoice);
assert.equal(writerChoice.effects?.filter((effect) => effect.op === "set_flag" && effect.target === "flag:ch01_writer_testimony_shared" && effect.value === true).length, 1);
assert.equal(signalChoice.effects?.filter((effect) => effect.op === "add_reputation" && effect.target === "reputation.record_bureau" && effect.value === 1 && effect.meta?.if === "flag:ch01_writer_testimony_shared").length, 1);
const baseStats = { ...useGameStore.getState().stats, "reputation.record_bureau": 0 };
const reset = (flags: Record<string, boolean>, eventId: string) => useGameStore.setState({ currentChapterId: "CH01", currentNodeId: "YD-08", currentEventId: eventId, currentScreenId: "EVENT", stats: { ...baseStats }, flags: { ...flags }, inventory: [], visitedNodes: ["YD-08"], completedEvents: [], failureState: null });
reset({}, signalEvent.event_id);
eventRunner.selectChoice(signalChoice);
const controlReputation = Number(useGameStore.getState().stats["reputation.record_bureau"] ?? 0);
assert.equal(controlReputation, 1, "unconditional reputation baseline is incorrect without producer flag");
reset({ rescued_writer: true }, writerEvent.event_id);
assert.equal(eventRunner.canSelectChoice(writerChoice), true, "producer fixture does not satisfy rescued_writer precondition");
eventRunner.selectChoice(writerChoice);
assert.equal(useGameStore.getState().flags.ch01_writer_testimony_shared, true, "producer did not set testimony flag");
assert.equal(Number(useGameStore.getState().stats["trust.npc_yoon_haein"] ?? 0), 1, "producer trust consequence missing");
useGameStore.setState({ currentEventId: signalEvent.event_id, currentScreenId: "EVENT" });
eventRunner.selectChoice(signalChoice);
const treatmentReputation = Number(useGameStore.getState().stats["reputation.record_bureau"] ?? 0);
assert.equal(treatmentReputation, 2, "conditional reputation did not add to the unconditional baseline after producer");
assert.equal(treatmentReputation - controlReputation, 1, "paired-control conditional reputation differential is incorrect");
console.log("[part1-ch01-social-consequence] PASS producer=flag+trust baseline=1 treatment=2 differential=1");
