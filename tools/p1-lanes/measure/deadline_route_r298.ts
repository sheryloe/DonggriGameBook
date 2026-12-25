// r298: what the deadline search answers from a saved map. Usage: npx tsx deadline_route_r298.ts files=<save>[,<save>] [events=<id>,<id>] (bootstrap copied from band_goal_r297.ts)
// r297: a headless player who aims at one path and only presses what the map and the safehouse say next. Same drawing as band_sim_r285.ts (the real screens in react-shallow-renderer, the real store and eventRunner).
// Counts, over five paths x seeds: (1) a road walked back at once with no scene opened in between, (2) the button named a reason and the place has no open scene for it, or the safehouse does not mark it, (3) 「필수 목표」 said while no required goal is left.
// Cards: seeds 0,1 mod 3 take the card that comes closer to the path, else a random one; seed 2 mod 3 takes random cards. Fights count as won and the body numbers are kept calm, so all five chapters are seen.
// Usage: npx tsx tools/p1-lanes/measure/band_goal_r297.ts [runs=40] [before=1] [goal=<ending id>] [out=<json>] [trace=<run>] [save=<json> steps=8]
//   before=1 plays the screens as committed (git show HEAD:...) with the same seeds.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { registerHooks } from "node:module";
import { transformSync } from "esbuild";

const args = Object.fromEntries(process.argv.slice(2).map((entry) => entry.split("=")));
const RUNS = Number(args.runs ?? 40), TRACE = args.trace === undefined ? -1 : Number(args.trace), BEFORE = args.before === "1";
const CHANGED = ["screens/ChapterMapScreen.tsx", "screens/SafehouseScreen.tsx", "components/EndingCompass.tsx", "utils/deadlineEventPolicy.ts"];
registerHooks({ load: (url, context, next) => {
  if (/\.css(\?|$)/u.test(url)) return { format: "module", source: "export default {};", shortCircuit: true };
  const clean = (source: string) => source.replaceAll("import.meta.env.DEV", "false");
  const old = BEFORE ? CHANGED.find((name) => url.split("?")[0].endsWith(`apps/part1/src/${name}`)) : undefined;
  if (old) return { format: "module", shortCircuit: true, source: clean(transformSync(execFileSync("git", ["show", `HEAD:apps/part1/src/${old}`], { encoding: "utf8", maxBuffer: 1 << 26 }), { loader: old.endsWith("x") ? "tsx" : "ts", format: "esm", jsx: "automatic" }).code) };
  const loaded = next(url, context) as any;
  return /apps\/part1\/src\//u.test(url) && loaded.source ? { ...loaded, source: clean(typeof loaded.source === "string" ? loaded.source : Buffer.from(loaded.source).toString("utf8")) } : loaded;
} });

const shelf = new Map<string, string>();
const storage = { getItem: (key: string) => shelf.get(key) ?? null, setItem: (key: string, value: string) => { shelf.set(key, String(value)); }, removeItem: (key: string) => { shelf.delete(key); }, clear: () => shelf.clear(), key: (index: number) => [...shelf.keys()][index] ?? null, get length() { return shelf.size; } };
const noop = () => undefined;
const list = { add: noop, remove: noop, contains: () => false, toggle: noop };
const host = { nodeType: 1, classList: list, style: { setProperty: noop, removeProperty: noop }, dataset: {}, appendChild: noop, setAttribute: noop, removeAttribute: noop, scrollHeight: 0 };
const g = globalThis as any;
g.localStorage = storage;
g.window = Object.assign(globalThis, {
  localStorage: storage, addEventListener: noop, removeEventListener: noop, dispatchEvent: () => true, innerHeight: 800, innerWidth: 390, scrollY: 0, scrollBy: noop, scrollTo: noop,
  matchMedia: (query: string) => ({ matches: /max-width: (480|1199)px/u.test(query), addEventListener: noop, removeEventListener: noop }), requestAnimationFrame: () => 0, cancelAnimationFrame: noop,
  location: { href: "http://local/", origin: "http://local", search: "", pathname: "/" },
});
g.document = { baseURI: "http://local/", hidden: true, visibilityState: "hidden", addEventListener: noop, removeEventListener: noop, querySelector: () => null, querySelectorAll: () => [], elementFromPoint: () => null, getElementById: () => null, createElement: () => ({ ...host }), body: host, documentElement: host, head: host };
g.getComputedStyle = () => ({ position: "static", getPropertyValue: () => "" });
Object.defineProperty(globalThis, "navigator", { value: { onLine: true, userAgent: "headless" }, configurable: true });
g.fetch = async (url: string) => {
  const file = `public${String(url).replace(/^https?:\/\/[^/]+/u, "").split("?")[0]}`;
  return fs.existsSync(file) ? new Response(fs.readFileSync(file), { status: 200 }) : new Response("", { status: 404 });
};

const { contentLoader } = await import("../../../apps/part1/src/loaders/contentLoader");
const { eventRunner } = await import("../../../apps/part1/src/engine/eventRunner");
const { useGameStore } = await import("../../../apps/part1/src/store/gameStore");
const { isQuestObjectiveComplete } = await import("../../../apps/part1/src/utils/questState");
const { getActiveDeadlines } = await import("../../../apps/part1/src/utils/survival") as any;
const { deadlineApproach, requiredGoalStep, requiredObjectiveEventIdsAt } = await import("../../../apps/part1/src/utils/deadlineEventPolicy") as any;
const { writeRouteGoal } = await import("../../../apps/part1/src/utils/runClock") as any;
const { choiceClosedFlags, choiceGoalShift, goalPlaceOf, goalStateOf } = await import("../../../apps/part1/src/components/EndingCompass") as any;
const { ChapterMapScreen } = await import("../../../apps/part1/src/screens/ChapterMapScreen");
const { SafehouseScreen } = await import("../../../apps/part1/src/screens/SafehouseScreen");
const React = (await import("react")).default as any;
const shallow = (await import("react-shallow-renderer" as string)) as any;
const Renderer = shallow.default?.createRenderer ?? shallow.createRenderer;
(contentLoader as any).preloadEventMedia = async () => undefined;
(contentLoader as any).preloadChapterEntryMedia = async () => undefined;
await contentLoader.loadAll();
for (const id of ["CH02", "CH03", "CH04", "CH05"]) await contentLoader.ensureChapter(id);
const matrix = contentLoader.getChapter("CH05")!.ending_matrix as any[];
const S = () => useGameStore.getState() as any;
const realTimeout = globalThis.setTimeout;
g.setTimeout = ((fn: () => void, ms = 0) => { if (ms > 0 && ms <= 200) { fn(); return 0; } return realTimeout(noop, 0); }) as any;


const { readFileSync } = fs;
const policy = await import("../../../apps/part1/src/utils/deadlineEventPolicy") as any;
for (const file of String(args.files).split(",")) {
  const s = JSON.parse(readFileSync(file, "utf8")).state;
  useGameStore.setState(s);
  const chapter = contentLoader.getChapter(s.currentChapterId)!;
  const here = s.currentNodeId;
  console.log("==", file.split("/").pop(), here, chapter.nodes.find((n: any) => n.node_id === here)?.name, "travel", s.pendingTravel?.eventId, s.pendingTravel?.targetNodeId);
  const node = chapter.nodes.find((n: any) => n.node_id === here) as any;
  console.log(" listed", node.event_ids.join(","), "| roads", node.connections.map((c: any) => c.to + ":" + c.cost?.time + (c.requires?.length ? "?" + c.requires : "")).join(" "));
  console.log(" openable", eventRunner.openableEvents(chapter, node).map((e: any) => e.event_id + "/" + e.priority + "/" + e.title + "->" + e.next_event_id + (s.completedEvents.includes(e.event_id) ? "(done)" : "")).join(" ; "));
  for (const row of getActiveDeadlines(S(), s.currentChapterId)) {
    console.log(" deadline", row.deadline.label, row.deadline.completionEventId, row.hoursLeft, JSON.stringify(deadlineApproach(chapter, here, S(), row)));
    for (const road of node.connections) console.log("   via", road.to, JSON.stringify(policy.deadlineEventRoute(chapter, here, S(), row.deadline.completionEventId, { via: road.to })));
  }
}
if (args.events) for (const id of String(args.events).split(",")) for (const chapter of [contentLoader.getChapter("CH01")!]) { const e = chapter.events.find((x: any) => x.event_id === id) as any; console.log(JSON.stringify({ id, t: e?.title, node: e?.node_id, type: e?.event_type, cond: e?.conditions, next: e?.next_event_id, ch: e?.choices?.map((c: any) => [c.label, c.conditions, c.next_event_id, c.effects?.map((x: any) => x.op + ":" + x.target).join("|")]) })); }
process.exit(0);
