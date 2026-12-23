// r270: plays Part 1 headless with the real eventRunner and store, once per aimed ending, and checks that following the lines the screens print reaches that ending.
// Policy: on a scene take a card whose line says 「가까워짐」 (else one without a line, else 「맞바뀜」, a 「멀어짐」 card only when nothing else can be pressed); on the map go to the place the 「노리는 길」 row names, else follow the game's own next step.
// Fights are settled as won and injury, infection, stamina and noise are kept safe: this proves the route advice, not the fights. Everything the policy reads is what RouteGoalPanel and EventScreen draw (goalNextStep, choiceGoalShift).
// Usage: npx tsx tools/p1-lanes/measure/proof_route_goal_r270.ts [goalFrom=CH02] [trace=<endingId>] [visible=wide|phone]
import fs from "node:fs";

const args = Object.fromEntries(process.argv.slice(2).map((entry) => entry.split("=")));
const goalFrom = args.goalFrom ?? "CH02";
const traceId = args.trace ?? null;
const visibleMode = args.visible ?? "phone";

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

async function run(goal: string | null, useGoal: boolean) {
  S().resetRun(); shelf.clear();
  const log: string[] = [];
  const stats = { closerTaken: 0, fartherTaken: 0, fartherForced: 0, closerSeen: 0, places: 0 };
  const perChapter: string[] = [];
  await eventRunner.enterChapter("CH01");
  const dead = new Set<string>();
  let nodeTries = "";
  let same = 0;
  for (let step = 0; step < 1500; step += 1) {
    const state = S();
    const chapter = contentLoader.getChapter(state.currentChapterId)!;
    if (args.path && useGoal && state.currentChapterId === args.path) log.push(`. ${state.currentScreenId} ${state.currentNodeId} ${state.currentEventId} target ${state.pendingTravel?.targetNodeId ?? "-"} ${state.pendingTravel?.eventId ?? ""} | ${state.survivalLog.at(-1)?.slice(0, 90)}`);
    const active = useGoal && goal && state.currentChapterId >= goalFrom ? goal : null;
    const mark = `${state.currentScreenId}|${state.currentNodeId}|${state.currentEventId}|${state.completedEvents.length}|${state.fieldActionBudget}`;
    same = mark === nodeTries ? same + 1 : 0; nodeTries = mark;
    if (same > 12) { log.push(`STUCK ${mark}`); break; }
    if (state.currentScreenId === "FAILURE") { log.push(`FAILURE ${JSON.stringify(state.failureState?.title)}`); break; }
    if (state.currentScreenId === "RESULT") {
      const g = goal ? goalStateOf(matrix, goal, record(), goalPlaceOf(state, true)) : null;
      perChapter.push(g ? `${g.met}/${g.total}${g.closed ? "닫힘" : ""}` : "-");
      if (state.currentChapterId === "CH05") break;
      await eventRunner.nextChapter(); dead.clear(); continue;
    }
    healthy();
    if (state.currentScreenId === "PROLOGUE" || state.currentScreenId === "BRIEFING") { S().setScreen("CHAPTER_MAP"); eventRunner.enterNode(chapter.entry_node_id); continue; }
    if (state.currentScreenId === "BATTLE") { eventRunner.finishBattle(true); continue; }
    if (state.currentScreenId === "DEADLINE_CONSEQUENCE") {
      const screen = state.deadlineReturnScreen ?? "CHAPTER_MAP"; const eventId = state.deadlineReturnEventId; state.clearDeadlineEvent();
      if (eventId) { S().setScreen("CHAPTER_MAP"); eventRunner.triggerEvent(eventId); } else S().setScreen(screen); continue;
    }
    if (state.currentScreenId === "EVENT") {
      const event = chapter.events.find((entry) => entry.event_id === state.currentEventId) as any;
      const list = cards(event, active);
      if (list.length === 0) { log.push(`NO CARD ${event?.event_id}`); break; }
      const closer = list.filter((card) => card.shift?.verdict === "closer").sort((a, b) => b.shift!.met - a.shift!.met);
      const neutral = list.filter((card) => !card.shift);
      const mixed = list.filter((card) => card.shift?.verdict === "mixed");
      const picked = closer[0] ?? neutral[0] ?? mixed[0] ?? list[0];
      if (list.length > 1 && closer.length) stats.closerSeen += 1;
      if (picked.shift?.verdict === "closer") stats.closerTaken += 1;
      if (picked.shift?.verdict === "farther") { if (list.length > 1) stats.fartherTaken += 1; else stats.fartherForced += 1; }
      if (list.some((card) => card.shift)) log.push(`${state.currentChapterId} ${event.title} ▸ ${picked.choice.label} [${picked.shift?.text ?? "줄 없음"}] (${list.map((card) => card.shift?.verdict ?? "-").join(",")})`);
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
      // fall through to the map below
    }
    if (S().currentScreenId === "CHAPTER_MAP") {
      const here = S().currentNodeId;
      const pass = (requires: string[] | undefined) => checkConditions(requires ?? [], S());
      const done = S().completedEvents.length;
      const go = (nodeId: string, why: string): boolean => {
        const path = findReachableMapPath(chapter.nodes, here, nodeId, pass);
        const next = nodeId === here ? here : path[1];
        if (!next || dead.has(`${nodeId}:${done}:${why}`)) return false;
        if (nodeId === here || same > 6) dead.add(`${nodeId}:${done}:${why}`);
        if (why === "goal") stats.places += 1;
        eventRunner.enterNode(next); return true;
      };
      if (!here) { eventRunner.enterNode(chapter.entry_node_id); continue; }
      const node = chapter.nodes.find((entry) => entry.node_id === here)!;
      const target = S().pendingTravel?.chapterId === S().currentChapterId ? S().pendingTravel.targetNodeId : null;
      if (active) {
        const open = new Set<string>([here, ...(node.connections ?? []).filter((connection) => pass(connection.requires)).map((connection) => connection.to), ...(target ? [target] : [])]);
        const visible = visibleMode === "phone" ? open : new Set(chapter.nodes.map((entry) => entry.node_id));
        const advice = goalNextStep(matrix, active, record(), goalPlaceOf(S()), visible);
        const hit = advice?.nodeIds.find((nodeId) => {
          if (nodeId === here && !eventRunner.openableEvents(chapter, node as any).some((entry) => !S().completedEvents.includes(entry.event_id))) return false;
          return go(nodeId, "goal");
        });
        if (hit) continue;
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
  }
  const state = S();
  const finished = state.currentScreenId === "RESULT" && state.currentChapterId === "CH05";
  const verdict = finished ? selectPart1Ending(state, matrix) : null;
  const goalState = goal ? goalStateOf(matrix, goal, record(), goalPlaceOf(state, true)) : null;
  const split = goal && verdict && verdict.endingId !== goal ? endingMissedChoiceLines((id) => contentLoader.getChapter(id) as any, goalState!.unmet, state) : [];
  const unread = state.completedEvents.length;
  return { finished, verdict, log, stats, perChapter, goalState, split, unread };
}

console.log(`policy: goal chosen at ${goalFrom === "CH02" ? "the CH01 settlement" : goalFrom}, map places as ${visibleMode}`);
let missed = 0;
const plain = await run(null, false);
console.log(`no goal, first card: ${plain.verdict?.title ?? "UNFINISHED"} (${plain.verdict?.basis ?? plain.log.at(-1)}) scenes ${plain.unread}`);
for (const rule of matrix) {
  const control = await run(rule.ending_id, false);
  const aimed = await run(rule.ending_id, true);
  const hit = aimed.verdict?.endingId === rule.ending_id && aimed.verdict.basis === "conditions";
  if (!hit) missed += 1;
  console.log(`${hit ? "REACHED" : "MISSED "} goal ${rule.title} -> ${aimed.verdict?.title ?? "UNFINISHED"} (${aimed.verdict?.basis ?? "-"}) | per chapter ${aimed.perChapter.join(" ")} | closer ${aimed.stats.closerTaken}, farther taken ${aimed.stats.fartherTaken}, forced ${aimed.stats.fartherForced}, place moves ${aimed.stats.places} | same play without the goal: ${control.verdict?.title ?? "UNFINISHED"}`);
  if (!hit) { console.log(`   unmet: ${aimed.goalState?.needs.join(" · ")} rival ${aimed.goalState?.rival}`); aimed.split.forEach((line) => console.log(`   ${line}`)); if (!aimed.finished) console.log("   ", aimed.log.slice(-3).join("\n    ")); }
  if (traceId === rule.ending_id || traceId === "all") aimed.log.forEach((line) => console.log(`     ${line}`));
}
console.log(missed === 0 ? "proof_route_goal_r270 PASS 5/5" : `proof_route_goal_r270 FAIL missed ${missed}`);
process.exit(missed === 0 ? 0 : 1);
