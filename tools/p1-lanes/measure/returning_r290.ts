// r290: headless whole runs with the real store and eventRunner (map moves press the real ChapterMapScreen buttons), writing down every scene that was shown: its visible blocks, the bag and the flags.
// Used for how often a choice splits, for reach of the returning scenes (r286_returning_scenes.json), and for the text checks over many runs.
// Usage: npx tsx tools/p1-lanes/measure/returning_r290.ts runs=200 roam=0.35 prefer=<choice ids, comma> avoid=<choice ids> out=<json> [seed=1]
//  prefer / avoid: a listed card is taken / left when it is open; every other scene takes a random open card. roam: how often a map step goes to a random open place instead of the next action.
import fs from "node:fs";
import { registerHooks } from "node:module";

registerHooks({ load: (url, context, next) => (/\.css(\?|$)/u.test(url) ? { format: "module", source: "export default {};", shortCircuit: true } : (() => {
  const loaded = next(url, context) as any;
  return /apps\/part1\/src\//u.test(url) && loaded.source ? { ...loaded, source: String(typeof loaded.source === "string" ? loaded.source : Buffer.from(loaded.source).toString("utf8")).replaceAll("import.meta.env.DEV", "false") } : loaded;
})()) });
const args = Object.fromEntries(process.argv.slice(2).map((entry) => { const at = entry.indexOf("="); return [entry.slice(0, at), entry.slice(at + 1)]; }));
const RUNS = Number(args.runs ?? 40), ROAM = Number(args.roam ?? 0.35), SEED = Number(args.seed ?? 1);
const PREFER = new Set(String(args.prefer ?? "").split(",").filter(Boolean)), AVOID = new Set(String(args.avoid ?? "").split(",").filter(Boolean));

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
const { selectPart1Ending } = await import("../../../apps/part1/src/utils/survival");
const { ChapterMapScreen } = await import("../../../apps/part1/src/screens/ChapterMapScreen");
const { filterVisibleSceneBlocks } = await import("../../../apps/part1/src/screens/EventScreen");
const { applyConditionalSceneLines } = await import("../../../apps/part1/src/utils/deadlineEventPolicy");
const React = (await import("react")).default as any;
const shallow = (await import("react-shallow-renderer" as string)) as any;
const Renderer = shallow.default?.createRenderer ?? shallow.createRenderer;
(contentLoader as any).preloadEventMedia = async () => undefined;
(contentLoader as any).preloadChapterEntryMedia = async () => undefined;
await contentLoader.loadAll();
for (const id of ["CH02", "CH03", "CH04", "CH05"]) await contentLoader.ensureChapter(id);
const S = () => useGameStore.getState() as any;
const realTimeout = globalThis.setTimeout;
g.setTimeout = ((fn: () => void, ms = 0) => { if (ms > 0 && ms <= 200) { fn(); return 0; } return realTimeout(noop, 0); }) as any;

type El = { type: any; props: any; ref?: any };
const flat = (node: any, out: El[] = []): El[] => {
  if (Array.isArray(node)) node.forEach((entry) => flat(entry, out));
  else if (node && typeof node === "object") { if (node.props) { out.push(node); flat(node.props.children, out); } else if (node.children) flat(node.children, out); }
  return out;
};
function draw(component: any) {
  const renderer = Renderer();
  const read = () => { renderer.render(React.createElement(component)); return flat(renderer.getRenderOutput()); };
  return { read, done: () => { try { renderer.unmount(); } catch { /* no effects ran */ } } };
}
let seed = 1;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const pickOf = <T,>(rows: T[]): T => rows[Math.floor(random() * rows.length)];
const calm = () => { useGameStore.setState({ stats: { ...S().stats, injury: Math.min(20, Number(S().stats.injury ?? 0)), infection: Math.min(20, Number(S().stats.infection ?? 0)), contamination: Math.min(20, Number(S().stats.contamination ?? 0)), noise: Math.min(40, Number(S().stats.noise ?? 0)), stamina: 90, mental: 80 } } as any); };
const mark = () => JSON.stringify([S().currentScreenId, S().currentNodeId, S().currentEventId, S().completedEvents.length, S().elapsedHours, S().fieldActionBudget, S().pendingTravel?.eventId]);
type Shown = { chapter: string; event: string; blocks: { id: string; lines: string[] }[]; items: Record<string, number>; flags: string[] };
type Run = { finished: boolean; end: string; ending: string | null; shown: Shown[]; picked: string[]; flags: string[]; state: any };

async function run(index: number): Promise<Run> {
  S().resetRun(); shelf.clear(); seed = SEED * 1000 + index * 7919;
  await eventRunner.enterChapter("CH01");
  const shown: Shown[] = [], picked: string[] = [];
  let last = "", same = 0;
  const flagsOf = () => Object.entries(S().flags).filter(([, value]) => value === true).map(([key]) => key);
  const end = (finished: boolean, why: string): Run => ({ finished, end: why, ending: null, shown, picked, flags: flagsOf(), state: null });
  for (let step = 0; step < 1500; step += 1) {
    const state = S();
    const chapter = contentLoader.getChapter(state.currentChapterId)! as any;
    const now = mark(); same = now === last ? same + 1 : 0; last = now;
    if (same > 12) return end(false, `멈춤 ${state.currentChapterId} ${state.currentNodeId} ${state.currentScreenId}`);
    if (state.currentScreenId === "FAILURE") return end(false, `사망 ${state.currentChapterId}`);
    if (state.currentScreenId === "RESULT") {
      if (state.currentChapterId === "CH05") {
        const verdict = selectPart1Ending(state, chapter.ending_matrix) as any;
        const { completedEvents, failedQuestIds, flags, stats, chapterEnteredAt, elapsedHours, inventory } = state;
        return { ...end(true, "끝"), ending: verdict.endingId, state: { completedEvents, failedQuestIds, flags, stats, chapterEnteredAt, elapsedHours, inventory } };
      }
      await eventRunner.nextChapter(); continue;
    }
    calm();
    if (state.currentScreenId === "PROLOGUE" || state.currentScreenId === "BRIEFING") { S().setScreen("CHAPTER_MAP"); eventRunner.enterNode(chapter.entry_node_id); continue; }
    if (state.currentScreenId === "BATTLE") { eventRunner.finishBattle(true); continue; }
    if (state.currentScreenId === "DEADLINE_CONSEQUENCE") { state.clearDeadlineEvent(); S().setScreen("CHAPTER_MAP"); continue; }
    if (state.currentScreenId === "EVENT") {
      const event = chapter.events.find((entry: any) => entry.event_id === state.currentEventId);
      const view = { stats: state.stats, flags: state.flags, inventory: state.inventory };
      const { blocks } = applyConditionalSceneLines(event.event_id, filterVisibleSceneBlocks(event.text?.scene_blocks ?? [], view), view);
      shown.push({ chapter: state.currentChapterId, event: event.event_id, blocks: blocks.map((block: any) => ({ id: block.block_id, lines: block.lines })), items: Object.fromEntries(state.inventory.map((entry: any) => [entry.item_id, entry.quantity])), flags: flagsOf() });
      const open = (event?.choices ?? []).filter((choice: any) => eventRunner.canSelectChoice(choice));
      if (!open.length) return end(false, `고를 카드 없음 ${state.currentEventId}`);
      const wanted = open.filter((choice: any) => PREFER.has(choice.choice_id));
      const left = open.filter((choice: any) => !AVOID.has(choice.choice_id));
      const card = wanted.length ? wanted[0] : pickOf(left.length ? left : open) as any;
      if (open.length > 1) picked.push(`${event.event_id}/${card.choice_id}`);
      eventRunner.selectChoice(card); continue;
    }
    if (state.currentScreenId === "SAFEHOUSE") { S().setScreen("CHAPTER_MAP"); continue; }
    if (state.currentScreenId === "CHAPTER_MAP") {
      const from = state.currentNodeId;
      const map = draw(ChapterMapScreen);
      const tree = map.read();
      const next = () => map.read().find((el) => el.type === "button" && el.props["data-map-do-next"] && !el.props.disabled);
      const places = tree.filter((el) => el.type === "button" && ((el.props["data-map-node-id"] && el.props["data-map-node-id"] !== from) || el.props["data-map-open-current"]) && !el.props.disabled);
      const roam = random() < ROAM && places.length > 0;
      const button = roam || same > 3 ? pickOf(places) ?? next() : next() ?? pickOf(places);
      if (!button) { map.done(); return end(false, `누를 것 없음 ${state.currentChapterId} ${from}`); }
      button.props.onClick?.({});
      if (mark() === now) {
        const again = map.read();
        const warning = again.find((el) => el.props["data-map-confirm-move"]) as any;
        if (warning) {
          if (warning.ref) warning.ref.current = { getBoundingClientRect: () => ({ top: 300, bottom: 340, height: 40 }) };
          (again.find((el) => el.type === "button" && el.props["data-map-node-id"] === warning.props["data-map-confirm-move"]) ?? next())?.props.onClick({});
        }
      }
      map.done();
      continue;
    }
    return end(false, `모르는 화면 ${state.currentScreenId}`);
  }
  return end(false, "너무 김");
}

const results: Run[] = [];
for (let index = 0; index < RUNS; index += 1) results.push(await run(index));
const why = new Map<string, number>();
for (const row of results) { const key = row.finished ? `끝 ${row.ending}` : row.end; why.set(key, (why.get(key) ?? 0) + 1); }
console.log(`판 ${RUNS} · 끝까지 ${results.filter((row) => row.finished).length}`);
console.log([...why].map(([key, count]) => `${key} ×${count}`).join("\n"));
if (args.out) fs.writeFileSync(args.out, JSON.stringify(results));
process.exit(0);
