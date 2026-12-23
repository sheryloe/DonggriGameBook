// r278: is a locked card of the aimed path told beforehand? Plays Part 1 headless for each of the five paths (seeded cards; a third of the runs follow the map and card lines, a third pick at random, a third always take the card that costs the most trust) and reads the same lines the
// settlement and the map print (goalGateLine). When a scene opens in which every card that fills a condition the path still lacks is locked, each trust/reputation condition of the first such card must have been printed in an
// earlier chapter's settlement or on this chapter's map. Other kinds of locks are listed at the end so nothing is hidden.
// Usage: npx tsx tools/p1-lanes/measure/goal_gates_r278.ts [runs=12]
import fs from "node:fs";

const args = Object.fromEntries(process.argv.slice(2).map((entry) => entry.split("=")));
const goalFrom = args.goalFrom ?? "CH02";
const traceId = args.trace ?? null;
const visibleMode = args.visible ?? "phone";
const runs = Number(args.runs ?? 12);
let seed = 1;
const random = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
type Row = { locked: number; told: number; settlement: number; map: number };
const rows: Record<string, Row> = {};
const silent = new Map<string, number>();
const otherLocks = new Map<string, number>();
const elsewhere = new Map<string, number>();
let told: Array<{ where: string; chapter: string; text: string }> = [];
const seen = new Set<string>();
let coldRun = false;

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
const { deadlineLeadStep, requiredGoalStep, requiredObjectivesClosedByMove } = await import("../../../apps/part1/src/utils/deadlineEventPolicy");
const { getActiveDeadlines } = await import("../../../apps/part1/src/utils/survival");
const compass = await import("../../../apps/part1/src/components/EndingCompass");
const { choiceClosedFlags, choiceGoalShift, goalGateLine, goalGates, goalLineText, goalNextStep, goalPlaceOf, goalStateOf } = compass;
const { describeConditions } = await import("../../../apps/part1/src/engine/conditions");

// Pictures and sound are not part of the proof.
(contentLoader as any).preloadEventMedia = async () => undefined;
(contentLoader as any).preloadChapterEntryMedia = async () => undefined;
await contentLoader.loadAll();
for (const id of ["CH02", "CH03", "CH04", "CH05"]) await contentLoader.ensureChapter(id);
const matrix = contentLoader.getChapter("CH05")!.ending_matrix!;
const S = () => useGameStore.getState() as any;
const record = () => ({ stats: S().stats, flags: S().flags, inventory: S().inventory });
const healthy = () => { useGameStore.setState({ stats: { ...S().stats, injury: Math.min(20, Number(S().stats.injury ?? 0)), infection: Math.min(20, Number(S().stats.infection ?? 0)), contamination: Math.min(20, Number(S().stats.contamination ?? 0)), noise: Math.min(40, Number(S().stats.noise ?? 0)), stamina: 90, mental: 80 } } as any); };

const ahead = () => ["CH01", "CH02", "CH03", "CH04", "CH05"].filter((id) => id >= S().currentChapterId).map((id) => contentLoader.getChapter(id) as any);
/** The gate line as the screen draws it: the settlement looks at every later chapter, the map at what this chapter can still raise. */
function hear(goal: string, where: "settlement" | "map") {
  const gates = goalGates(matrix, goal, record() as any, goalPlaceOf(S(), where === "settlement"), ahead());
  const text = where === "settlement" ? goalGateLine(gates, null) : goalGateLine(gates, S().currentChapterId, true);
  if (text && told.at(-1)?.text !== text) told.push({ where, chapter: S().currentChapterId, text });
  if (where === "settlement") return;
  // The path row itself: on a phone it names only the places one road away.
  const chapter = contentLoader.getChapter(S().currentChapterId) as any;
  const node = chapter.nodes.find((entry: any) => entry.node_id === S().currentNodeId);
  const visible = new Set<string>([S().currentNodeId, ...(node?.connections ?? []).filter((connection: any) => checkConditions(connection.requires ?? [], S())).map((connection: any) => connection.to)]);
  // The row gives way to a deadline that leads 「다음 행동」 (r279), so it says nothing here then.
  const required = requiredGoalStep(chapter, S().currentNodeId, S(), (id) => eventRunner.canOpenEvent(id), S().pendingTravel?.targetNodeId ?? null);
  if (deadlineLeadStep(chapter, S().currentNodeId, S(), getActiveDeadlines(S(), S().currentChapterId) as any, required?.stepNodeId ?? null, (nodeId: string) => requiredObjectivesClosedByMove(chapter, S().currentNodeId, nodeId, S()))) return;
  const line = goalLineText(matrix, goal, record() as any, goalPlaceOf(S()), visible);
  if (line && told.at(-1)?.text !== line) told.push({ where, chapter: S().currentChapterId, text: line });
}
/** The scene is open: is every card that fills a condition the path lacks locked, and was the number said before? */
function check(goal: string, event: any) {
  const key = event.event_id;
  if (seen.has(key)) return; seen.add(key);
  const state = goalStateOf(matrix, goal, record() as any, goalPlaceOf(S()));
  if (!state || state.closed) return;
  const parts = state.unmet.flatMap((condition: string) => condition.split("|"));
  const serves = (choice: any) => (choice.effects ?? []).some((effect: any) => parts.some((part: string) => part === `${effect.target}=${effect.value}` || (part.startsWith("flag:") && effect.op === "set_flag" && effect.target === part.slice(5))));
  const serving = (event.choices ?? []).filter(serves);
  if (serving.length === 0 || serving.some((choice: any) => eventRunner.canSelectChoice(choice))) return;
  const waits = (serving[0].conditions ?? []).filter((condition: string) => !checkConditions([condition], S()));
  for (const condition of waits) {
    if (!/^(?:trust|reputation)\./u.test(condition)) { const name = `${S().currentChapterId} ${key} ${condition}`; otherLocks.set(name, (otherLocks.get(name) ?? 0) + 1); continue; }
    // Not a block: a scene that can be opened right now holds a free card with the same value. Counted and printed on its own line.
    const chapter = contentLoader.getChapter(S().currentChapterId) as any;
    const parts2 = parts.filter((part: string) => serving[0].effects.some((effect: any) => part === `${effect.target}=${effect.value}`));
    const spare = chapter.events.find((other: any) => other.event_id !== key && !S().completedEvents.includes(other.event_id) && eventRunner.canOpenEvent(other.event_id) && findReachableMapPath(chapter.nodes, S().currentNodeId, other.node_id, (requires: any) => checkConditions(requires ?? [], S())).length > 0
      && (other.choices ?? []).some((choice: any) => eventRunner.canSelectChoice(choice) && (choice.effects ?? []).some((effect: any) => parts2.includes(`${effect.target}=${effect.value}`))));
    if (spare) { const name = `${goal} ${S().currentChapterId} ${key} ${condition} → ${spare.event_id}`; elsewhere.set(name, (elsewhere.get(name) ?? 0) + 1); continue; }
    const row = (rows[goal] ??= { locked: 0, told: 0, settlement: 0, map: 0 });
    row.locked += 1;
    const words = describeConditions([condition]);
    const hits = told.filter((entry) => entry.text.includes(words) && (entry.where === "map" ? entry.chapter === S().currentChapterId : entry.chapter < S().currentChapterId));
    if (hits.length) row.told += 1; else { const name = `${goal} ${S().currentChapterId} ${key} ${condition}`; silent.set(name, (silent.get(name) ?? 0) + 1); }
    if (hits.some((entry) => entry.where === "settlement")) row.settlement += 1;
    if (hits.some((entry) => entry.where === "map")) row.map += 1;
  }
}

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
      if (goal) hear(goal, "settlement");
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
      void mixed;
      if (goal) check(goal, event);
      const warmth = (card: Card) => (card.choice.effects ?? []).reduce((sum: number, effect: any) => sum + (/^(?:trust|reputation)\./u.test(String(effect.target)) ? Number(effect.value ?? 0) * (/^sub/u.test(String(effect.op)) ? -1 : 1) : 0), 0);
      const cold = coldRun ? [...list].sort((left, right) => warmth(left) - warmth(right))[0] : null;
      const picked = cold ?? (useGoal ? closer[0] ?? neutral[Math.floor(random() * neutral.length)] : null) ?? list[Math.floor(random() * list.length)];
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
      if (goal && state.currentChapterId >= goalFrom) hear(goal, "map");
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
  void log; void perChapter;
}

for (const rule of matrix) for (let index = 0; index < runs; index += 1) { seed = index * 7919 + 17; seen.clear(); told = []; coldRun = index % 3 === 2; await run(rule.ending_id, index % 3 === 0); }
// What the five paths can run into at all, read with every trust at 0 from the start of chapter 2.
S().resetRun(); await eventRunner.enterChapter("CH02");
for (const rule of matrix) { const gates = goalGates(matrix, rule.ending_id, { stats: {}, flags: {}, inventory: {} } as any, goalPlaceOf(S()), ahead()); console.log(`신뢰 0일 때 걸리는 조건 · ${rule.ending_id}: ${gates.map((gate: any) => `${gate.chapterId} ${gate.condition} (올릴 곳 ${gate.raiseIn.join(",")})`).join(" · ") || "없음"}`); }
console.log("노리는 길 | 잠긴 채 열린 조건 | 앞에서 알림 | 앞 장 정산 | 그 장 지도");
for (const rule of matrix) { const row = rows[rule.ending_id] ?? { locked: 0, told: 0, settlement: 0, map: 0 }; console.log(`${rule.ending_id} | ${row.locked} | ${row.told} | ${row.settlement} | ${row.map}`); }
for (const [name, count] of silent) console.log(`  말하지 않음 ${count} · ${name}`);
for (const [name, count] of elsewhere) console.log(`  다른 열린 장면에 같은 카드 ${count} · ${name}`);
for (const [name, count] of otherLocks) console.log(`  다른 잠금 ${count} · ${name}`);
const locked = Object.values(rows).reduce((sum, row) => sum + row.locked, 0);
console.log(silent.size === 0 && locked > 0 ? `goal_gates_r278 PASS ${locked}/${locked}` : `goal_gates_r278 FAIL locked ${locked} silent ${[...silent.values()].reduce((sum, count) => sum + count, 0)}`);
process.exit(silent.size === 0 && locked > 0 ? 0 : 1);
