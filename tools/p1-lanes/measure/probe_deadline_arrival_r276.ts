// r276: at which hour after entering a chapter does a run open the scene each deadline waits for? Real eventRunner and store, headless, every deadline lifted to 999 h in memory so late arrivals are seen too.
// Policies: guide = follow the map's required-goal step, cards at random; goal = the same with one of the five aimed endings and its card lines; beeline = walk straight to the deadline's place with the quickest cards.
// araFirst = in CH05 walk to Kim Ara (PG-06) first, because the relay scene is not listed at the server hall: only the lobby card 「중계실로 직행한다」 or Kim Ara's scene leads to it.
// Fights are settled as won (1 h each) and nobody rests, so real runs are later than this, never earlier.
// Usage: npx tsx tools/p1-lanes/measure/probe_deadline_arrival_r276.ts [runs=40]
import fs from "node:fs";

const args = Object.fromEntries(process.argv.slice(2).map((entry) => entry.split("=")));
const RUNS = Number(args.runs ?? 40);

const shelf = new Map<string, string>();
const storage = { getItem: (key: string) => shelf.get(key) ?? null, setItem: (key: string, value: string) => { shelf.set(key, String(value)); }, removeItem: (key: string) => { shelf.delete(key); }, clear: () => shelf.clear(), key: (index: number) => [...shelf.keys()][index] ?? null, get length() { return shelf.size; } };
(globalThis as any).localStorage = storage;
(globalThis as any).window = Object.assign(globalThis, { localStorage: storage, addEventListener: () => undefined, removeEventListener: () => undefined, dispatchEvent: () => true, matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }), location: { href: "http://local/", origin: "http://local", search: "", pathname: "/" } });
(globalThis as any).document = { hidden: true, visibilityState: "hidden", addEventListener: () => undefined, removeEventListener: () => undefined };
Object.defineProperty(globalThis, "navigator", { value: { onLine: true, userAgent: "headless" }, configurable: true });
(globalThis as any).fetch = async (url: string) => {
  const pathName = String(url).replace(/^https?:\/\/[^/]+/u, "").split("?")[0];
  const file = `public${pathName}`;
  if (!fs.existsSync(file)) return new Response("", { status: 404 });
  return new Response(fs.readFileSync(file), { status: 200 });
};

const { contentLoader } = await import("../../../apps/part1/src/loaders/contentLoader");
const { eventRunner } = await import("../../../apps/part1/src/engine/eventRunner");
const { useGameStore } = await import("../../../apps/part1/src/store/gameStore");
const { checkConditions } = await import("../../../apps/part1/src/engine/conditions");
const { selectPart1Ending } = await import("../../../apps/part1/src/utils/survival");
const { findReachableMapPath } = await import("../../../apps/part1/src/utils/chapterMapLayout");
const { requiredGoalStep } = await import("../../../apps/part1/src/utils/deadlineEventPolicy");
const compass = await import("../../../apps/part1/src/components/EndingCompass");
const { choiceClosedFlags, choiceGoalShift, endingMissedChoiceLines, goalNextStep, goalPlaceOf, goalStateOf } = compass;

// Pictures and sound are not part of the proof.
(contentLoader as any).preloadEventMedia = async () => undefined;
(contentLoader as any).preloadChapterEntryMedia = async () => undefined;
await contentLoader.loadAll();
for (const id of ["CH02", "CH03", "CH04", "CH05"]) await contentLoader.ensureChapter(id);
const matrix = contentLoader.getChapter("CH05")!.ending_matrix!;
const S = () => useGameStore.getState() as any;
const record = () => ({ stats: S().stats, flags: S().flags, inventory: S().inventory });
const healthy = () => { useGameStore.setState({ stats: { ...S().stats, injury: Math.min(20, Number(S().stats.injury ?? 0)), infection: Math.min(20, Number(S().stats.infection ?? 0)), contamination: Math.min(20, Number(S().stats.contamination ?? 0)), noise: Math.min(40, Number(S().stats.noise ?? 0)), stamina: 90, mental: 80 } } as any); };

type Card = { choice: any; shift: ReturnType<typeof choiceGoalShift> };
function cards(event: any, goal: string | null): Card[] {
  return (event.choices ?? []).filter((choice: any) => eventRunner.canSelectChoice(choice)).map((choice: any) => ({
    choice,
    shift: goal ? choiceGoalShift(matrix, goal, record(), choice.effects ?? [], goalPlaceOf(S()), { closedFlags: choiceClosedFlags(event, choice, S().stats, S().flags, S().inventory), ifWon: Boolean(event.combat) && choice.resolution_mode !== "bypass" }) : null,
  }));
}


const { PART1_DEADLINES } = await import("../../../apps/part1/src/utils/survival");
const { resolveChoiceTimeCost } = await import("../../../apps/part1/src/utils/choiceEconomy");
const limits = new Map(PART1_DEADLINES.map((entry: any) => [entry.questId, entry.hoursAfterChapterEntry]));
for (const entry of PART1_DEADLINES as any[]) entry.hoursAfterChapterEntry = 999;
const isDone = (questId: string) => Boolean(S().questTerminalStates?.[questId]) || (S().completedQuestIds ?? []).includes(questId);

let seed = 1;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
type Policy = "guide" | "goal" | "beeline" | "araFirst";

async function run(policy: Policy, goal: string | null, at: Map<string, number>, trail?: string[]) {
  S().resetRun(); shelf.clear();
  await eventRunner.enterChapter("CH01");
  const dead = new Set<string>();
  let last = "", same = 0;
  for (let step = 0; step < 1500; step += 1) {
    const state = S();
    const chapter = contentLoader.getChapter(state.currentChapterId)!;
    const hour = Number(state.elapsedHours) - Number(state.chapterEnteredAt?.[state.currentChapterId] ?? state.elapsedHours);
    const wanted = (PART1_DEADLINES as any[]).filter((entry) => entry.chapterId === state.currentChapterId && !at.has(entry.questId));
    const active = policy === "goal" && goal && state.currentChapterId >= "CH02" ? goal : null;
    const mark = `${state.currentScreenId}|${state.currentNodeId}|${state.currentEventId}|${state.completedEvents.length}|${state.fieldActionBudget}`;
    same = mark === last ? same + 1 : 0; last = mark;
    if (same > 12 || state.currentScreenId === "FAILURE") return false;
    if (state.currentScreenId === "RESULT") { if (state.currentChapterId === "CH05") return true; await eventRunner.nextChapter(); dead.clear(); continue; }
    healthy();
    if (state.currentScreenId === "PROLOGUE" || state.currentScreenId === "BRIEFING") { S().setScreen("CHAPTER_MAP"); eventRunner.enterNode(chapter.entry_node_id); continue; }
    if (state.currentScreenId === "BATTLE") { if (state.currentChapterId === "CH05") trail?.push(`${hour}h fight`); eventRunner.finishBattle(true); continue; }
    if (state.currentScreenId === "DEADLINE_CONSEQUENCE") { state.clearDeadlineEvent(); S().setScreen("CHAPTER_MAP"); continue; }
    if (state.currentScreenId === "EVENT") {
      const event = chapter.events.find((entry) => entry.event_id === state.currentEventId) as any;
      const hit = wanted.find((entry) => entry.completionEventId === event?.event_id);
      if (hit) at.set(hit.questId, hour);
      const list = cards(event, active);
      if (list.length === 0) return false;
      const closer = list.filter((card) => card.shift?.verdict === "closer");
      const calm = list.filter((card) => card.shift?.verdict !== "farther");
      const pool = closer.length ? closer : calm.length ? calm : list;
      const quick = Math.min(...list.map((card) => resolveChoiceTimeCost(event, card.choice)));
      const from = (policy === "beeline" || policy === "araFirst" && state.currentChapterId === "CH05") && wanted.length ? list.filter((card) => resolveChoiceTimeCost(event, card.choice) === quick) : pool;
      const picked = from[Math.floor(random() * from.length)];
      if (state.currentChapterId === "CH05") trail?.push(`${hour}h ${state.currentNodeId} ${event.title} (${resolveChoiceTimeCost(event, picked.choice)}h)`);
      eventRunner.selectChoice(picked.choice); continue;
    }
    if (state.currentScreenId === "SAFEHOUSE") {
      const node = chapter.nodes.find((entry) => entry.node_id === state.currentNodeId);
      const pending = state.pendingTravel;
      if (pending?.chapterId === state.currentChapterId && pending.targetNodeId === state.currentNodeId && eventRunner.canOpenEvent(pending.eventId)) { S().setPendingTravel(null); eventRunner.triggerEvent(pending.eventId); continue; }
      const first = eventRunner.openableEvents(chapter, node as any).find((entry) => !state.completedEvents.includes(entry.event_id));
      if (first) { eventRunner.triggerEvent(first.event_id); continue; }
      if (chapter.exit_node_ids?.includes(state.currentNodeId)) { eventRunner.completeChapter(); continue; }
      S().setScreen("CHAPTER_MAP"); dead.add(`${state.currentNodeId}:${state.completedEvents.length}`);
    }
    if (S().currentScreenId !== "CHAPTER_MAP") continue;
    const here = S().currentNodeId;
    const pass = (requires: string[] | undefined) => checkConditions(requires ?? [], S());
    const done = S().completedEvents.length;
    const go = (nodeId: string, why: string): boolean => {
      const path = findReachableMapPath(chapter.nodes, here, nodeId, pass);
      const next = nodeId === here ? here : path[1];
      if (!next || dead.has(`${nodeId}:${done}:${why}`)) return false;
      if (nodeId === here || same > 6) dead.add(`${nodeId}:${done}:${why}`);
      if (S().currentChapterId === "CH05") trail?.push(`${hour}h map -> ${next} (${why} ${nodeId})`);
      eventRunner.enterNode(next); return true;
    };
    if (!here) { eventRunner.enterNode(chapter.entry_node_id); continue; }
    const node = chapter.nodes.find((entry) => entry.node_id === here)!;
    const target = S().pendingTravel?.chapterId === S().currentChapterId ? S().pendingTravel.targetNodeId : null;
    if (policy === "beeline" && wanted.length) {
      const places = wanted.map((entry) => chapter.events.find((event) => event.event_id === entry.completionEventId)?.node_id).filter(Boolean) as string[];
      if (places.some((nodeId) => go(nodeId, "deadline"))) continue;
    }
    if (policy === "araFirst" && state.currentChapterId === "CH05" && wanted.length) {
      if (S().pendingTravel?.eventId === "EV_CH05_ARC_RELAY" ? go("PG-05", "deadline") : go("PG-06", "ara")) continue;
    }
    if (active) {
      const open = new Set<string>([here, ...(node.connections ?? []).filter((connection) => pass(connection.requires)).map((connection) => connection.to), ...(target ? [target] : [])]);
      const advice = goalNextStep(matrix, active, record(), goalPlaceOf(S()), open);
      if (advice?.nodeIds.some((nodeId) => (nodeId !== here || eventRunner.openableEvents(chapter, node as any).some((entry) => !S().completedEvents.includes(entry.event_id))) && go(nodeId, "goal"))) continue;
    }
    const required = requiredGoalStep(chapter as any, here, S(), (id) => eventRunner.canOpenEvent(id), target);
    if (target && go(target, "rail")) continue;
    if (required && go(required.stepNodeId, "required")) continue;
    const other = chapter.nodes.filter((entry) => eventRunner.openableEvents(chapter, entry as any).some((event) => !S().completedEvents.includes(event.event_id)) && (entry.node_id === here || findReachableMapPath(chapter.nodes, here, entry.node_id, pass).length > 0));
    if (other.some((entry) => go(entry.node_id, "open"))) continue;
    if (chapter.exit_node_ids?.some((nodeId: string) => go(nodeId, "exit"))) continue;
    if (S().pendingTravel) { S().setPendingTravel(null); continue; }
    eventRunner.completeChapter();
  }
  return false;
}

const table = new Map<string, Map<string, (number | null)[]>>();
const trails: Record<string, { hour: number; lines: string[] }> = {};
for (const policy of ["guide", "goal", "beeline", "araFirst"] as Policy[]) {
  const rows = new Map<string, (number | null)[]>(); table.set(policy, rows);
  let finished = 0;
  for (let index = 0; index < RUNS; index += 1) {
    seed = 1000 + index * 7919;
    const at = new Map<string, number>(); const lines: string[] = [];
    if (await run(policy, matrix[index % matrix.length].ending_id, at, lines)) finished += 1;
    for (const id of limits.keys()) rows.set(id, [...(rows.get(id) ?? []), at.get(id) ?? null]);
    const relay = at.get("qt_ch05_relay");
    if (relay !== undefined && relay < (trails[policy]?.hour ?? Infinity)) trails[policy] = { hour: relay, lines };
  }
  console.log(`${policy}: ${finished}/${RUNS} runs reached the ending screen`);
}
console.log("\nquest | policy | limit | opened | min | median | max | in time at limit");
for (const [id, limit] of limits) for (const [policy, rows] of table) {
  const seen = rows.get(id)!.filter((hour): hour is number => hour !== null).sort((a, b) => a - b);
  console.log(`${id} | ${policy} | ${limit}h | ${seen.length}/${RUNS} | ${seen[0] ?? "-"} | ${seen[Math.floor(seen.length / 2)] ?? "-"} | ${seen.at(-1) ?? "-"} | ${seen.filter((hour) => hour < Number(limit)).length}/${RUNS}`);
}
console.log("\nqt_ch05_relay, runs in time by limit");
for (const [policy, rows] of table) console.log(`${policy}: ${[14, 15, 16, 17, 18, 19, 20, 22, 24].map((limit) => `${limit}h ${rows.get("qt_ch05_relay")!.filter((hour) => hour !== null && hour < limit).length}`).join(" · ")} (of ${RUNS})`);
for (const [policy, best] of Object.entries(trails)) console.log(`\nquickest ${policy} (${best.hour}h)\n  ${best.lines.slice(0, best.lines.findIndex((line) => line.includes("릴레이 정리")) + 1 || 25).join("\n  ")}`);
process.exit(0);
