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

type El = { type: any; props: any; ref?: any };
const flat = (node: any, out: El[] = []): El[] => {
  if (Array.isArray(node)) node.forEach((entry) => flat(entry, out));
  else if (node && typeof node === "object") { if (node.props) { out.push(node); flat(node.props.children, out); } else if (node.children) flat(node.children, out); }
  return out;
};
const text = (node: any): string => Array.isArray(node) ? node.map(text).join("") : node && typeof node === "object" ? text(node.props?.children ?? node.children) : node === null || node === undefined || typeof node === "boolean" ? "" : String(node);
function draw(component: any) {
  const renderer = Renderer();
  const read = () => { renderer.render(React.createElement(component)); return flat(renderer.getRenderOutput()); };
  return { read, done: () => { try { renderer.unmount(); } catch { /* no effects ran */ } } };
}

let seed = 1;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const healthy = () => { useGameStore.setState({ stats: { ...S().stats, injury: Math.min(20, Number(S().stats.injury ?? 0)), infection: Math.min(20, Number(S().stats.infection ?? 0)), contamination: Math.min(20, Number(S().stats.contamination ?? 0)), noise: Math.min(40, Number(S().stats.noise ?? 0)), stamina: 90, mental: 80 } } as any); };
const mark = () => JSON.stringify([S().currentScreenId, S().currentNodeId, S().currentEventId, S().completedEvents.length, S().elapsedHours, S().fieldActionBudget, S().pendingTravel?.eventId]);
const record = () => ({ stats: S().stats, flags: S().flags, inventory: S().inventory });
const shiftOf = (goal: string, event: any, choice: any) => choiceGoalShift(matrix, goal, record(), choice.effects ?? [], goalPlaceOf(S()), { closedFlags: choiceClosedFlags(event, choice, S().stats, S().flags, S().inventory), ifWon: Boolean(event.combat) && choice.resolution_mode !== "bypass" });

/** Judged apart from the screens: scenes at a place that can open now and hold a pickable card that comes closer to the path (the line printed on the card itself). */
function pathScenes(goal: string, nodeId: string): string[] {
  const chapter = contentLoader.getChapter(S().currentChapterId) as any;
  return chapter.events.filter((event: any) => event.node_id === nodeId && !S().completedEvents.includes(event.event_id) && eventRunner.canOpenEvent(event.event_id)
    && (event.choices ?? []).some((choice: any) => eventRunner.canSelectChoice(choice) && ["closer", "mixed"].includes(shiftOf(goal, event, choice)?.verdict))).map((event: any) => event.event_id);
}
const openScenes = (nodeId: string): string[] => (contentLoader.getChapter(S().currentChapterId) as any).events.filter((event: any) => event.node_id === nodeId && !S().completedEvents.includes(event.event_id) && eventRunner.canOpenEvent(event.event_id)).map((event: any) => event.event_id);
const restNode = (nodeId: string) => ["YD-01", "NR-05", "JS-02", "MJ-03", "PG-06"].includes(nodeId);
function requiredLeft(): number {
  const chapter = contentLoader.getChapter(S().currentChapterId) as any;
  return chapter.objectives.filter((entry: any) => entry.required && !isQuestObjectiveComplete(entry, S())).length;
}
/** The scenes at a place that belong to the word the button used. */
function scenesFor(word: string, goal: string, nodeId: string): string[] {
  const chapter = contentLoader.getChapter(S().currentChapterId) as any;
  if (word === "노리는 길") return pathScenes(goal, nodeId);
  if (word === "노리는 길 준비") {
    // Read apart from the screens: a scene here whose cards or flags lead on (four scenes at most) to a scene with a card that comes closer.
    const closerLater = new Set(chapter.events.filter((event: any) => !S().completedEvents.includes(event.event_id) && (event.choices ?? []).some((choice: any) => ["closer", "mixed"].includes(shiftOf(goal, event, choice)?.verdict))).map((event: any) => event.event_id));
    return openScenes(nodeId).filter((id) => {
      let ids = [id]; const flags = new Set<string>();
      for (let depth = 0; depth < 5; depth += 1) {
        const events = ids.map((entry) => chapter.events.find((event: any) => event.event_id === entry)).filter(Boolean);
        for (const event of events) for (const effect of [...(event.on_enter_effects ?? []), ...(event.on_complete_effects ?? []), ...(event.choices ?? []).flatMap((choice: any) => choice.effects ?? [])]) if (effect.op === "set_flag") flags.add(String(effect.target).replace(/^flag:/u, ""));
        ids = events.flatMap((event: any) => [event.next_event_id, ...(event.choices ?? []).map((choice: any) => choice.next_event_id)]).filter(Boolean);
        if (ids.some((entry) => closerLater.has(entry))) return true;
      }
      return chapter.events.some((event: any) => closerLater.has(event.event_id) && (event.conditions ?? []).some((condition: string) => flags.has(condition.replace(/^flag:/u, "").split("|")[0])));
    });
  }
  if (word.startsWith("필수 목표")) {
    const direct = requiredObjectiveEventIdsAt(chapter, nodeId, S(), (id: string) => eventRunner.canOpenEvent(id));
    // A scene that only opens the way to a goal counts as well (the map's own look-back, unchanged since r267).
    return direct.length ? direct : requiredGoalStep(chapter, nodeId, S(), (id: string) => eventRunner.canOpenEvent(id), null)?.here ? openScenes(nodeId) : [];
  }
  if (word === "기한 우선") return getActiveDeadlines(S(), S().currentChapterId).flatMap((row: any) => { const route = deadlineApproach(chapter, nodeId, S(), row).route; return route && !route.late && route.stepNodeId === nodeId && route.firstEventId ? [route.firstEventId] : []; });
  return openScenes(nodeId);
}
/** keep=<dir> like=<save.json>: the first record of each kind of line, as a save the browser can open. */
const kept = new Set<string>();
const rooms = { seen: 0 };
const like = args.like ? JSON.parse(fs.readFileSync(args.like, "utf8")) : null;
function keep(kind: string, goal: string) {
  if (!args.keep || !like || kept.has(kind)) return;
  kept.add(kind); fs.mkdirSync(args.keep, { recursive: true });
  const state = Object.fromEntries(Object.keys(like.state).map((key) => [key, S()[key]]));
  fs.writeFileSync(`${args.keep}/${kind.replace(/\s/gu, "_")}.${goal}.save.json`, JSON.stringify({ ...like, state }));
}
type Row = { runs: number; finished: number; reached: number; followed: number; missed: string[]; back: number; noScene: number; noMark: number; falseRequired: number; presses: number; ends: Map<string, number>; notes: Map<string, number> };
const rows: Record<string, Row> = {};
const traces: string[] = [];

async function run(goal: string, index: number, save?: any): Promise<void> {
  const row = (rows[goal] ??= { runs: 0, finished: 0, reached: 0, followed: 0, missed: [], back: 0, noScene: 0, noMark: 0, falseRequired: 0, presses: 0, ends: new Map(), notes: new Map() });
  const lines: string[] = [];
  const count = (key: "back" | "noScene" | "noMark" | "falseRequired", reason: string) => { const why = key === "noScene" ? `${reason} #${index}` : reason; row[key] += 1; row.notes.set(`${key} ${why}`, (row.notes.get(`${key} ${why}`) ?? 0) + 1); lines.push(`   !! ${key} ${why}`); };
  let turned = 0;
  const finish = (why: string) => { row.ends.set(why, (row.ends.get(why) ?? 0) + 1); if (save || (TRACE === index)) traces.push(`--- ${goal} ${index} ${why}`, ...lines); };
  row.runs += 1;
  S().resetRun(); shelf.clear(); seed = 1000 + index * 7919;
  if (save) { useGameStore.setState(save); writeRouteGoal(goal); }
  else { await eventRunner.enterChapter("CH01"); writeRouteGoal(goal); }
  let last = "", same = 0;
  /** The road just walked, forgotten once a scene opens. */
  let walked: { from: string; to: string } | null = null;
  let promise: { word: string; nodeId: string; title: string } | null = null;
  const exits = new Map<string, number>();
  const limit = save ? Number(args.steps ?? 8) : 1200;
  for (let step = 0; step < limit; step += 1) {
    const state = S();
    const chapter = contentLoader.getChapter(state.currentChapterId)! as any;
    const now = mark(); same = now === last ? same + 1 : 0; last = now;
    if (same > 8) return finish(`멈춤 ${state.currentChapterId} ${state.currentNodeId} ${state.currentScreenId}`);
    if (state.currentScreenId === "FAILURE") return finish(`사망 ${state.currentChapterId}`);
    if (state.currentScreenId === "RESULT") {
      walked = null; promise = null; exits.clear();
      if (state.currentChapterId === "CH05") { row.finished += 1; if (String(state.endingId ?? "") === goal || goalStateOf(matrix, goal, record(), goalPlaceOf(state, true))?.unmet.length === 0) { row.reached += 1; if (index % 3 !== 2) row.followed += 1; } else if (index % 3 !== 2) row.missed.push(`#${index} ${goalStateOf(matrix, goal, record(), goalPlaceOf(state, true))?.unmet.join(",")}`); return finish("끝"); }
      await eventRunner.nextChapter(); continue;
    }
    if (!save) healthy();
    if (state.currentScreenId === "PROLOGUE" || state.currentScreenId === "BRIEFING") { S().setScreen("CHAPTER_MAP"); eventRunner.enterNode(chapter.entry_node_id); continue; }
    if (state.currentScreenId === "BATTLE") { eventRunner.finishBattle(true); continue; }
    if (state.currentScreenId === "DEADLINE_CONSEQUENCE") { state.clearDeadlineEvent(); S().setScreen("CHAPTER_MAP"); promise = null; continue; }
    const here = String(state.currentNodeId ?? "");
    if (state.currentScreenId === "EVENT") {
      const event = chapter.events.find((entry: any) => entry.event_id === state.currentEventId);
      // The promise was read against the place before its first scene opened; nothing is asked of a chained scene.
      walked = null; promise = null; exits.clear();
      const open = (event?.choices ?? []).filter((choice: any) => eventRunner.canSelectChoice(choice));
      if (!open.length) return finish(`고를 카드 없음 ${state.currentEventId}`);
      const closer = index % 3 === 2 ? [] : open.map((choice: any) => ({ choice, shift: shiftOf(goal, event, choice) })).filter((entry: any) => entry.shift?.verdict === "closer").sort((a: any, b: any) => b.shift.met - a.shift.met);
      const calm = open.filter((choice: any) => shiftOf(goal, event, choice)?.verdict !== "farther");
      const pool = index % 3 === 2 || !calm.length ? open : calm;
      const card = closer[0]?.choice ?? pool[Math.floor(random() * pool.length)];
      lines.push(`${state.currentChapterId} ${state.elapsedHours}h ${here} [${event.title}] ${card.label}`);
      eventRunner.selectChoice(card); continue;
    }
    if (state.currentScreenId === "SAFEHOUSE") {
      const view = draw(SafehouseScreen);
      const tree = view.read();
      const lead = tree.find((el) => el.props["data-safehouse-deadline-actions"]);
      const inside = lead ? flat(lead.props.children) : [];
      const word = text(inside.find((el) => el.type === "small"));
      const button = inside.find((el) => el.type === "button");
      if (/필수 목표/u.test(text(tree)) || /필수 목표/u.test(word)) { if (requiredLeft() === 0) count("falseRequired", `은신처 ${here}`); }
      if (/노리는 길/u.test(word)) keep(`은신처 ${here} ${word}`, goal);
      if (promise && promise.nodeId === here) {
        const wanted = promise.word === "기한 우선" ? /기한 의뢰|필수 목표/u : new RegExp(promise.word.replace(" 준비", ""), "u");
        if (!wanted.test(word)) count("noMark", `은신처 ${here} 「${promise.word}」`);
        promise = null;
      }
      const times = (exits.get(here) ?? 0) + 1;
      const first = tree.find((el) => el.type === "button" && el.props["data-safehouse-event-id"]);
      // A person who is sent back into the same room opens something there.
      const press = button ?? (times > 2 ? first : undefined) ?? tree.find((el) => el.type === "button" && text(el).includes("지도로 나가기"));
      if (press !== button && press !== first) exits.set(here, times);
      lines.push(`${state.currentChapterId} ${state.elapsedHours}h ${here} 은신처: ${word ? `[${word}] ` : ""}${text(press)}`);
      press?.props.onClick(); view.done(); continue;
    }
    if (state.currentScreenId === "CHAPTER_MAP") {
      if (!state.currentNodeId) { eventRunner.enterNode(chapter.entry_node_id); continue; }
      const view = draw(ChapterMapScreen);
      const tree = view.read();
      const title = text(flat(tree.find((el) => el.props.id === "map-next-action")).find((el) => el.type === "strong"));
      const detail = text(tree.find((el) => el.props["data-map-next-detail"]));
      const labels = tree.filter((el) => el.type === "small" && el.props.className === "map-node-state").map(text);
      for (const line of labels) if (/현재 위치 · 필수 목표/u.test(line) && requiredLeft() > 0 && scenesFor("필수 목표", goal, here).length === 0) count("falseRequired", `지도 ${here} 「${line}」 (남은 목표와 무관한 곳)`);
      const priced = tree.filter((el) => el.props["data-map-node-research-price"]).map(text).filter((line) => line.includes("필수 목표 관련"));
      if (requiredLeft() === 0) for (const line of [title, detail, ...labels, ...priced]) if (/필수 목표/u.test(line) && !/마쳤|아님|필수 목표 밖/u.test(line)) count("falseRequired", `지도 ${here} 「${line.slice(0, 26)}」`);
      const button = tree.find((el) => el.type === "button" && el.props["data-map-do-next"] && !el.props.disabled);
      if (!button) { view.done(); return finish(`누를 것 없음 ${state.currentChapterId} ${here}: ${title}`); }
      const kind = button.props["data-map-do-next"], toNode = button.props["data-map-do-next-node"] ?? here;
      // The reason the button gives. A place that is only on the way says so (「경유」).
      const word = /^(노리는 길 준비|노리는 길|필수 목표 준비|필수 목표|기한 우선)/u.exec(title)?.[1] ?? (/노리는 길/u.test(detail) ? "노리는 길" : /필수 목표와 관련/u.test(detail) ? "필수 목표" : /「.+」까지 이어/u.test(detail) ? "기한 우선" : null);
      const isWay = /경유/u.test(title);
      const before = { word, title };
      if (word?.startsWith("노리는 길")) keep(`지도 ${word} ${kind === "move" ? isWay ? "경유" : "이동" : restNode(here) ? "은신처" : "이곳"}`, goal);
      const clocks = word === "기한 우선" ? getActiveDeadlines(S(), S().currentChapterId).flatMap((entry: any) => [entry.deadline.completionEventId, deadlineApproach(chapter, here, S(), entry).route?.firstEventId]) : [];
      const wantedThere = word?.startsWith("노리는 길") ? pathScenes(goal, toNode) : [];
      const reached = (opened: string | null) => opened !== null && (clocks.includes(opened) || wantedThere.includes(opened));
      // The room of the same place, drawn beside the map without being entered: the scene the map names for the path leads there under the same words, and the path never leads there while the map puts something else first.
      if (restNode(here) && S().currentChapterId !== "CH01") {
        const room = draw(SafehouseScreen); const lead = room.read().find((el) => el.props["data-safehouse-deadline-actions"]); room.done();
        const inside = lead ? flat(lead.props.children) : [], roomWord = text(inside.find((el) => el.type === "small")), scene = text(inside.find((el) => el.type === "button"));
        const roomLeads = /노리는 길/u.test(roomWord), mapLeads = Boolean(word?.startsWith("노리는 길")) && kind !== "move";
        if (mapLeads) rooms.seen += 1;
        if (mapLeads && (!roomLeads || (kind === "scene" && !title.includes(scene)))) count("noMark", `은신처와 지도가 다름 ${here} 「${title.slice(0, 24)}」 / [${roomWord}] ${scene}`);
        else if (roomLeads && !mapLeads && !/^(도착|별도 사건|이동 시)/u.test(title)) count("noMark", `은신처만 길을 앞세움 ${here} 「${title.slice(0, 24)}」`);
      }
      row.presses += 1;
      if (word && !isWay && kind !== "move" && (kind === "open" || kind === "scene") && scenesFor(word, goal, here).length === 0) count("noScene", `${here} 「${title.slice(0, 26)}」`);
      button.props.onClick?.({});
      if (mark() === now) {
        const again = view.read();
        const warning = again.find((el) => el.props["data-map-confirm-move"]) as any;
        if (warning) { if (warning.ref) warning.ref.current = { getBoundingClientRect: () => ({ top: 300, bottom: 340, height: 40 }) }; again.find((el) => el.type === "button" && el.props["data-map-do-next"] && !el.props.disabled)?.props.onClick({}); }
      }
      view.done();
      const to = String(S().currentNodeId ?? "");
      lines.push(`${state.currentChapterId} ${state.elapsedHours}h ${here} 지도: ${title} (${labels.join("/")}) -> ${to === here ? S().currentScreenId : to}`);
      if (to !== here) {
        if (walked && walked.from === to && walked.to === here) { count("back", `${state.currentChapterId} ${[here, to].sort().join("↔")}`); turned += 1; if (turned >= 40) return finish(`끝없이 맴돎 ${state.currentChapterId} #${index}`); }
        walked = { from: here, to };
        promise = before.word && !isWay && to === toNode ? { word: before.word, nodeId: to, title } : null;
        const opened = S().currentScreenId === "EVENT" ? S().currentEventId : null;
        if (promise && !reached(opened) && !scenesFor(promise.word, goal, to).length) count("noScene", `${to} 「${title.slice(0, 26)}」${opened ? " (다른 사건 열림)" : ""}`);
        if (args.debug && promise && !reached(opened) && !scenesFor(promise.word, goal, to).length) lines.push(`   ?? ${opened} 떠나기 전 [${wantedThere}] 지금 ${JSON.stringify(goalStateOf(matrix, goal, record(), goalPlaceOf(S())))} 열린 사건 ${openScenes(to)}`);
        if (opened) promise = null;
      } else if (before.word && !isWay && S().currentScreenId === "SAFEHOUSE") promise = { word: before.word, nodeId: here, title };
      continue;
    }
    return finish(`모르는 화면 ${state.currentScreenId}`);
  }
  finish(save ? "걸음 끝" : "너무 김");
}

const said: string[] = [];
const print = console.log.bind(console);
console.log = (line: string) => { said.push(line); print(line); };
const goals = matrix.map((rule) => rule.ending_id as string).filter((id) => !args.goal || id === args.goal);
if (args.save) { const raw = JSON.parse(fs.readFileSync(args.save, "utf8")); for (const goal of goals) await run(goal, 0, raw.state ?? raw); }
else for (const goal of goals) for (let index = args.only === undefined ? 0 : Number(args.only); index < (args.only === undefined ? RUNS : Number(args.only) + 1); index += 1) await run(goal, index);
console.log(`${BEFORE ? "고치기 전(HEAD)" : "지금 소스"} · 길마다 ${args.save ? 1 : RUNS}판`);
console.log("노리는 길 | 끝까지 | 그 길 조건 채움(길을 따른 판) | 누른 수 | 사건 없이 되돌아감 | 이유의 사건 없음 | 은신처 표시 없음 | 거짓 필수");
for (const [goal, row] of Object.entries(rows)) {
  console.log(`${goal} | ${row.finished}/${row.runs} | ${row.reached}(${row.followed}) | ${row.presses} | ${row.back} | ${row.noScene} | ${row.noMark} | ${row.falseRequired}`);
}
for (const [goal, row] of Object.entries(rows)) if (row.missed.length) console.log(`  길을 따랐는데 못 채움 ${goal}: ${row.missed.join(" · ")}`);
console.log(`  은신처가 있는 곳에서 노리는 길이 앞선 횟수 ${rooms.seen}`);
const merged = new Map<string, number>();
for (const row of Object.values(rows)) { for (const [why, n] of row.notes) merged.set(why, (merged.get(why) ?? 0) + n); for (const [why, n] of row.ends) if (why !== "끝") merged.set(`끝 ${why}`, (merged.get(`끝 ${why}`) ?? 0) + n); }
console.log([...merged].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([why, n]) => `  ${n} × ${why}`).join("\n"));
if (traces.length) console.log(traces.join("\n"));
if (args.out) fs.writeFileSync(args.out.replace(/json$/u, "txt"), said.join("\n"));
if (args.out) fs.writeFileSync(args.out, JSON.stringify(Object.fromEntries(Object.entries(rows).map(([goal, row]) => [goal, { ...row, ends: Object.fromEntries(row.ends), notes: Object.fromEntries(row.notes) }])), null, 1));
process.exit(0);
