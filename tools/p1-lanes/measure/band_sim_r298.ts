// r281: a headless player who only presses what the map says next. The real ChapterMapScreen and SafehouseScreen are drawn (react-shallow-renderer) and their own onClick handlers are called, with the real store and eventRunner.
// Map: the 「다음 행동」 button ([data-map-do-next]). A build without it (r280): its bar does nothing, so the gold place or 「이곳 사건 열기」 is pressed instead and the dead press is counted.
// Safehouse: the first scene of the lead section, else the travel target, else out to the map. Scenes: the first open card (cards=random: any open card). Fights count as won (1 h). heal=on keeps the body numbers calm so all five chapters are seen.
// r284: fight=habit|top|random|risky plays the fights card by card with the real resolver and store (habit answers the announced move, risky takes the heaviest failure and the most harmful scene card).
// rest=on|off uses the map's rest button, the safehouse rests and the medical items; src=<root> plays another copy of the app source.
// r298 copy: before=1 plays the screens as committed (git show HEAD:..., as band_goal_r297.ts does) with the same seeds; the replaced files are printed on stderr.
// Usage: npx tsx tools/p1-lanes/measure/band_sim_r298.ts [before=1] [runs=40] [cards=first|random] [heal=on|off] [out=<json>] [trace=<run>]
import fs from "node:fs";
import { registerHooks } from "node:module";
import { execFileSync } from "node:child_process";
import { transformSync } from "esbuild";
const CHANGED = ["screens/ChapterMapScreen.tsx", "screens/SafehouseScreen.tsx", "components/EndingCompass.tsx", "utils/deadlineEventPolicy.ts"];

registerHooks({ load: (url, context, next) => (/\.css(\?|$)/u.test(url) ? { format: "module", source: "export default {};", shortCircuit: true } : (() => {
  const old = process.argv.includes("before=1") ? CHANGED.find((name) => url.split("?")[0].endsWith(`apps/part1/src/${name}`)) : undefined;
  if (old) { console.error("committed", old); return { format: "module", shortCircuit: true, source: transformSync(execFileSync("git", ["show", `HEAD:apps/part1/src/${old}`], { encoding: "utf8", maxBuffer: 1 << 26 }), { loader: old.endsWith("x") ? "tsx" : "ts", format: "esm", jsx: "automatic" }).code.replaceAll("import.meta.env.DEV", "false") }; }
  const loaded = next(url, context) as any;
  return /apps\/part1\/src\//u.test(url) && loaded.source ? { ...loaded, source: String(typeof loaded.source === "string" ? loaded.source : Buffer.from(loaded.source).toString("utf8")).replaceAll("import.meta.env.DEV", "false") } : loaded;
})()) });
const args = Object.fromEntries(process.argv.slice(2).map((entry) => entry.split("=")));
const RUNS = Number(args.runs ?? 40), CARDS = args.cards ?? "first", HEAL = args.heal !== "off", TRACE = args.trace === undefined ? -1 : Number(args.trace), FIGHT = args.fight ?? "won", REST = args.rest === "on", SRC = args.src ?? new URL("../../../apps/part1/src", import.meta.url).href;

const shelf = new Map<string, string>();
const storage = { getItem: (key: string) => shelf.get(key) ?? null, setItem: (key: string, value: string) => { shelf.set(key, String(value)); }, removeItem: (key: string) => { shelf.delete(key); }, clear: () => shelf.clear(), key: (index: number) => [...shelf.keys()][index] ?? null, get length() { return shelf.size; } };
const noop = () => undefined;
const list = { add: noop, remove: noop, contains: () => false, toggle: noop };
const host = { nodeType: 1, classList: list, style: { setProperty: noop, removeProperty: noop }, dataset: {}, appendChild: noop, setAttribute: noop, removeAttribute: noop, scrollHeight: 0 };
const g = globalThis as any;
g.localStorage = storage;
// The signal cut is a 180 ms timer; it runs at once here. Longer timers are dropped.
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
const { PART1_DEADLINES } = await import("../../../apps/part1/src/utils/survival");
const { ChapterMapScreen } = await import("../../../apps/part1/src/screens/ChapterMapScreen");
const { SafehouseScreen } = await import("../../../apps/part1/src/screens/SafehouseScreen");
const R = await import(`${SRC}/utils/encounterResolver`) as any;
const { getItemUseEffect } = await import(`${SRC}/utils/survival`) as any;
const { itemUseHelpsNow } = await import(`${SRC}/utils/itemUseAvailability`) as any;
const { getSafehouseRestAvailability, REST_OPTIONS } = await import(`${SRC}/utils/safehouseRest`) as any;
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
const text = (node: any): string => Array.isArray(node) ? node.map(text).join("") : node && typeof node === "object" ? text(node.props?.children ?? node.children) : node === null || node === undefined || typeof node === "boolean" ? "" : String(node);
/** Draws one screen; `press` runs a handler and draws again (the confirm step is component state). */
function draw(component: any) {
  const renderer = Renderer();
  const read = () => { renderer.render(React.createElement(component)); return flat(renderer.getRenderOutput()); };
  return { read, done: () => { try { renderer.unmount(); } catch { /* no effects ran */ } } };
}

let seed = 1;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const healthy = () => { useGameStore.setState({ stats: { ...S().stats, injury: Math.min(20, Number(S().stats.injury ?? 0)), infection: Math.min(20, Number(S().stats.infection ?? 0)), contamination: Math.min(20, Number(S().stats.contamination ?? 0)), noise: Math.min(40, Number(S().stats.noise ?? 0)), stamina: 90, mental: 80 } } as any); };
const mark = () => JSON.stringify([S().currentScreenId, S().currentNodeId, S().currentEventId, S().completedEvents.length, S().elapsedHours, S().fieldActionBudget, S().pendingTravel?.eventId]);

const heal = () => {
  for (let guard = 0; guard < 6; guard += 1) {
    const state = S();
    if (Number(state.stats.injury ?? 0) < 35 && Number(state.stats.infection ?? 0) < 35) return;
    const item = state.inventory.find((entry: any) => { const effect = getItemUseEffect(contentLoader.getItem(entry.item_id)); return entry.quantity > 0 && effect && itemUseHelpsNow(state.stats, effect, true); });
    if (!item || !state.useInventoryItem(item.item_id)) return;
  }
};
/** One fight, the way BattleScreen plays it: draw, choose, resolve, apply; a fatal roll loses the fight. */
function playFight(note: (line: string) => void): void {
  const chapterId = S().currentChapterId, nodeId = S().currentNodeId, eventId = S().currentEventId;
  const battle = S().battleState, { encounter } = contentLoader.getPrimaryEnemy(battle.enemyGroupId) as any;
  const isBoss = encounter?.threat_level === "boss", human = battle.encounterKind === "human";
  const key = `${chapterId} ${nodeId} ${eventId} ${battle.enemyGroupId}`.toLowerCase();
  let observed = false, breath = false; const used: Record<string, number> = {};
  const from = { injury: S().stats.injury, infection: S().stats.infection };
  for (let round = 0; round < 60; round += 1) {
    const state = S(), stats = state.stats, now = state.battleState;
    const max = now.maxThreatPressure, pressurePercent = now.threatPressure / max * 100, stamina = Math.max(0, Number(stats.stamina ?? 0));
    const loadout = R.survivalLoadoutBonus(state.inventory, (id: string) => contentLoader.getItem(id), state.equippedItems);
    const read = observed || R.encounterReadByRounds(used);
    const base = { chapterId, enemyGroupId: battle.enemyGroupId, isBoss, isHumanThreat: human, observedBonus: read ? R.OBSERVED_CHANCE_BONUS : 0, noise: Number(stats.noise ?? 0), pressurePercent, injury: Number(stats.injury ?? 0), infection: Number(stats.infection ?? 0), loadout, stamina, usedPatterns: used };
    const move = R.threatMoveFor(base);
    const hand = R.orderOfferedPatterns(R.ensureAffordableEncounterPatterns(R.pickEncounterPatterns(chapterId, "x", read, loadout, key, base.injury, base.infection, R.inBossSecondPhase({ isBoss, pressurePercent }), move), stamina), used);
    const context = { ...base, sureFloor: R.handSureFloor(hand, base) };
    const open = hand.filter((card: any) => R.canAffordEncounterPattern(card, stamina)).map((card: any) => { const preview = R.previewEncounterPattern(card, context); const miss = preview.failure; return { card, preview, chance: preview.chance, harm: miss.fatalChance * 100 + Math.max(0, miss.statDeltas.injury ?? 0) + Math.max(0, miss.statDeltas.infection ?? 0) }; });
    if (!open.length) {
      if (breath) { finish(false); return; }
      breath = true; state.updateStat("stamina", R.boundedRecoveryGain(stamina, 100, false)); state.updateThreatPressure(Math.max(0, Math.min(6, max - now.threatPressure))); continue;
    }
    const best = (rows: any[], of: (row: any) => number) => rows.reduce((a, b) => of(b) > of(a) ? b : a, rows[0]);
    const answers = open.filter((row: any) => R.threatMoveAnswered(row.card, move) || R.bossSecondMoveCard?.(row.card, context));
    const mend = REST && base.injury >= 45 ? open.find((row: any) => row.card.id === "wrap_wound") : undefined;
    const pick = FIGHT === "random" ? open[Math.floor(random() * open.length)] : FIGHT === "risky" ? best(open, (row) => row.harm) : FIGHT === "top" ? best(open, (row) => row.chance) : mend ?? (answers.length ? best(answers, (row) => row.chance) : best(open, (row) => -row.harm));
    const result = R.resolveEncounterPattern(pick.card, context, { outcome: random(), relief: random(), fatal: random() });
    used[pick.card.id] = (used[pick.card.id] ?? 0) + 1;
    S().updateThreatPressure(-result.pressureRelief);
    for (const [stat, delta] of Object.entries(result.statDeltas)) if (delta) S().updateStat(stat, delta, { sourceType: "combat_exposure", chapterId, nodeId, eventId });
    if (result.consumeSacrifice && loadout.sacrificeItemId) S().removeInventoryItem(loadout.sacrificeItemId, 1);
    if (result.consumeAmmo && loadout.mainHandAmmoItemId) S().removeInventoryItem(loadout.mainHandAmmoItemId, 1);
    if (result.consumeMedical && loadout.medicalItemId) S().removeInventoryItem(loadout.medicalItemId, 1);
    if (pick.card.observedAfterUse && result.outcome !== "failure") observed = true;
    if (S().currentScreenId === "FAILURE" || !S().battleState) return;
    if (result.fatal) { finish(false); return; }
    if (S().battleState.threatPressure <= 0) { finish(true); return; }
  }
  finish(false);
  function finish(won: boolean) {
    if (won) S().updateStat("stamina", R.winBreatherGain(Number(S().stats.stamina ?? 0), Number(S().stats.maxStamina ?? 100)));
    note(`교전 ${won ? "이김" : "짐"}${isBoss ? "(보스)" : ""} 부상 ${from.injury}→${S().stats.injury} 감염 ${from.infection}→${S().stats.infection}`);
    fights.n += 1; if (!won) fights.lost += 1;
    eventRunner.finishBattle(won);
  }
}
const fights = { n: 0, lost: 0 };
const bodies: Record<string, { injury: number[]; infection: number[] }> = {};
const hurtOf = (choice: any) => (choice.effects ?? []).reduce((sum: number, effect: any) => sum + (["injury", "infection", "contamination"].includes(String(effect.target ?? "").replace(/^stats\./u, "")) ? Number(effect.value ?? 0) || 0 : 0), 0);
type Outcome = { finished: boolean; end: string; at: Record<string, number>; pressed: number; dead: number; confirms: number; trips: Record<string, number>; goals: Record<string, string>; lines: string[]; steps: number };
async function run(index: number): Promise<Outcome> {
  S().resetRun(); shelf.clear(); seed = 1000 + index * 7919;
  if (index > 0) S().setPrologueChoice?.(null);
  await eventRunner.enterChapter("CH01");
  const at: Record<string, number> = {}, trips: Record<string, number> = {}, goals: Record<string, string> = {}, lines: string[] = [];
  let pressed = 0, dead = 0, confirms = 0, last = "", same = 0, step = 0;
  const end = (finished: boolean, why: string): Outcome => ({ finished, end: why, at, pressed, dead, confirms, trips, goals, lines, steps: step });
  for (; step < 1200; step += 1) {
    const state = S();
    const chapter = contentLoader.getChapter(state.currentChapterId)! as any;
    const hour = Number(state.elapsedHours) - Number(state.chapterEnteredAt?.[state.currentChapterId] ?? state.elapsedHours);
    const now = mark(); same = now === last ? same + 1 : 0; last = now;
    if (same > 8) return end(false, `멈춤 ${state.currentChapterId} ${state.currentNodeId} ${state.currentScreenId}`);
    if (state.currentScreenId === "FAILURE") return end(false, `사망 ${state.currentChapterId} ${state.currentNodeId}`);
    if (state.currentScreenId === "RESULT") {
      const required = chapter.objectives.filter((entry: any) => entry.required);
      const { isQuestObjectiveComplete } = await import("../../../apps/part1/src/utils/questState");
      const body = (bodies[state.currentChapterId] ??= { injury: [], infection: [] }); body.injury.push(Number(state.stats.injury ?? 0)); body.infection.push(Number(state.stats.infection ?? 0));
      goals[state.currentChapterId] = `${required.filter((entry: any) => isQuestObjectiveComplete(entry, state)).length}/${required.length} ${hour}h 부상${state.stats.injury ?? 0} 감염${state.stats.infection ?? 0}`;
      if (state.currentChapterId === "CH05") return end(true, String(state.endingId ?? state.stats?.["ending.id"] ?? "끝"));
      await eventRunner.nextChapter(); continue;
    }
    if (HEAL) healthy();
    if (REST && state.currentScreenId !== "BATTLE") heal();
    if (state.currentScreenId === "PROLOGUE" || state.currentScreenId === "BRIEFING") { S().setScreen("CHAPTER_MAP"); eventRunner.enterNode(chapter.entry_node_id); continue; }
    if (state.currentScreenId === "BATTLE") { if (FIGHT === "won") eventRunner.finishBattle(true); else playFight((line) => lines.push(`${state.currentChapterId} ${hour}h ${line}`)); continue; }
    if (state.currentScreenId === "DEADLINE_CONSEQUENCE") { lines.push(`${state.currentChapterId} ${hour}h 기한 실패 화면`); state.clearDeadlineEvent(); S().setScreen("CHAPTER_MAP"); continue; }
    if (state.currentScreenId === "EVENT") {
      const event = chapter.events.find((entry: any) => entry.event_id === state.currentEventId);
      const hit = PART1_DEADLINES.find((entry) => entry.completionEventId === event?.event_id);
      if (hit && at[hit.questId] === undefined) at[hit.questId] = hour;
      const open = (event?.choices ?? []).filter((choice: any) => eventRunner.canSelectChoice(choice));
      if (!open.length) return end(false, `고를 카드 없음 ${state.currentEventId}`);
      const card = CARDS === "harm" ? open.reduce((a: any, b: any) => hurtOf(b) > hurtOf(a) ? b : a, open[0]) : CARDS === "random" ? open[Math.floor(random() * open.length)] : open[0];
      lines.push(`${state.currentChapterId} ${hour}h ${state.currentNodeId} [${event.title}] ${card.label}`);
      eventRunner.selectChoice(card); continue;
    }
    if (state.currentScreenId === "SAFEHOUSE") {
      const stats = state.stats;
      if (REST && (Number(stats.injury ?? 0) >= 40 || Number(stats.infection ?? 0) >= 30 || Number(stats.stamina ?? 100) < 35)) {
        const allowed = REST_OPTIONS.filter((option: any) => getSafehouseRestAvailability(option.kind, state, (id: string) => contentLoader.getItem(id)).allowed);
        const { getActiveDeadlines } = await import("../../../apps/part1/src/utils/survival") as any;
        const left = Math.min(...getActiveDeadlines(S(), state.currentChapterId).map((entry: any) => Number(entry.hoursLeft)), 999);
        const fits = allowed.filter((option: any) => option.hours + 8 < left);
        const option = fits.sort((a: any, b: any) => Math.min(b.injury, stats.injury) + 2 * Math.min(b.infection, stats.infection) + b.stamina / 4 - Math.min(a.injury, stats.injury) - 2 * Math.min(a.infection, stats.infection) - a.stamina / 4)[0];
        if (option && S().restAtSafehouse(option.kind)) { lines.push(`${state.currentChapterId} ${hour}h 쉼 ${option.label}`); continue; }
      }
      const view = draw(SafehouseScreen);
      const tree = view.read();
      const lead = tree.find((el) => el.props["data-safehouse-deadline-actions"]);
      const button = (lead ? flat(lead.props.children) : []).find((el) => el.type === "button")
        ?? tree.find((el) => el.type === "button" && el.props["data-pending-travel-target"] === "true")
        ?? tree.find((el) => el.type === "button" && text(el).includes("지도로 나가기"));
      lines.push(`${state.currentChapterId} ${hour}h ${state.currentNodeId} 은신처: ${text(button)}`);
      button?.props.onClick(); view.done(); continue;
    }
    if (state.currentScreenId === "CHAPTER_MAP") {
      const from = state.currentNodeId;
      const view = draw(ChapterMapScreen);
      // A player who never rests walks past 「회복 먼저」: the map is drawn for a rested body and the numbers are put back before the press.
      const worn = !REST && !HEAL ? S().stats : null;
      if (worn) useGameStore.setState({ stats: { ...worn, injury: 0, infection: 0, stamina: 90 } } as any);
      const tree = view.read();
      const title = text(tree.find((el) => el.props.id === "map-next-action") ? flat(tree.find((el) => el.props.id === "map-next-action")).find((el) => el.type === "strong") : null);
      const next = () => view.read().find((el) => el.type === "button" && el.props["data-map-do-next"] && !el.props.disabled);
      const rest = REST ? tree.find((el) => el.type === "button" && el.props["data-map-rest-go"]) : undefined;
      let button = rest ?? next();
      pressed += 1;
      if (!button) {
        // r280: the bar scrolls the page and nothing else.
        dead += 1;
        const gold = tree.find((el) => el.type === "button" && el.props["data-map-node-id"] && el.props["data-travel-target"] === "true" && !el.props.disabled && el.props["data-map-node-id"] !== from);
        const here = tree.find((el) => el.type === "button" && el.props["data-map-open-current"] && !el.props.disabled);
        button = gold ?? here ?? tree.find((el) => el.type === "button" && el.props["data-map-node-id"] && !el.props.disabled && el.props["data-map-node-id"] !== from);
      }
      if (worn) useGameStore.setState({ stats: worn } as any);
      if (!button) { view.done(); return end(false, `누를 것 없음 ${state.currentChapterId} ${from}: ${title}`); }
      button.props.onClick?.({});
      let confirmed = "";
      if (mark() === now) {
        const again = view.read();
        const warning = again.find((el) => el.props["data-map-confirm-move"]) as any;
        if (warning) {
          confirms += 1; confirmed = ` (확인: ${text(warning)})`;
          if (warning.ref) warning.ref.current = { getBoundingClientRect: () => ({ top: 300, bottom: 340, height: 40 }) };
          ((rest ? undefined : next()) ?? again.find((el) => el.type === "button" && el.props["data-map-node-id"] === warning.props["data-map-confirm-move"]))?.props.onClick({});
        }
      }
      view.done();
      const to = S().currentNodeId;
      if (from && to && from !== to) { const key = `${state.currentChapterId} ${[from, to].sort().join("↔")}`; trips[key] = (trips[key] ?? 0) + 1; }
      lines.push(`${state.currentChapterId} ${hour}h ${from} 지도: ${title} -> ${to === from ? S().currentScreenId === "EVENT" ? "사건" : S().currentScreenId : to}${confirmed}`);
      continue;
    }
    return end(false, `모르는 화면 ${state.currentScreenId}`);
  }
  return end(false, "너무 김");
}

const results: Outcome[] = [];
for (let index = 0; index < RUNS; index += 1) results.push(await run(index));
console.log(`cards=${CARDS} heal=${HEAL} runs=${RUNS} · 끝까지 ${results.filter((entry) => entry.finished).length}`);
console.log("기한 | 한도 | 지킨 판 | 연 시각 최소~최대");
for (const entry of PART1_DEADLINES as any[]) {
  const hours = results.map((row) => row.at[entry.questId]).filter((hour) => hour !== undefined);
  console.log(`${entry.questId} ${entry.label} | ${entry.hoursAfterChapterEntry}h | ${hours.filter((hour) => hour < entry.hoursAfterChapterEntry).length}/${RUNS} | ${hours.length ? `${Math.min(...hours)}~${Math.max(...hours)}` : "-"}`);
}
// Three crossings of one road are a there-and-back and one more.
const shuttles = results.map((row) => Object.entries(row.trips).filter(([, count]) => count >= 3));
console.log(`같은 두 곳 세 번 이상 오간 판 ${shuttles.filter((row) => row.length).length} · ${[...new Set(shuttles.flat().map(([road, count]) => `${road} ${count}`))].slice(0, 8).join(", ")}`);
console.log(`띠를 누른 수 ${results.reduce((sum, row) => sum + row.pressed, 0)} · 반응 없음 ${results.reduce((sum, row) => sum + row.dead, 0)} · 확인 ${results.reduce((sum, row) => sum + row.confirms, 0)}`);
const spread = (values: number[]) => { const sorted = [...values].sort((a, b) => a - b); return `평균 ${(sorted.reduce((a, b) => a + b, 0) / sorted.length).toFixed(1)} · 90% ${sorted[Math.floor(sorted.length * 0.9)]} · 최대 ${sorted[sorted.length - 1]}`; };
for (const [chapter, body] of Object.entries(bodies)) console.log(`${chapter} 정산(${body.injury.length}판) 부상 ${spread(body.injury)} | 감염 ${spread(body.infection)} | 감염 70% 이상 ${body.infection.filter((value) => value >= 70).length}판`);
console.log(`교전 ${fights.n} · 짐 ${fights.lost} · 사망 ${results.filter((row) => row.end.startsWith("사망")).length}/${RUNS}`);
const goalKinds = new Map<string, number>();
for (const row of results) for (const [chapter, goal] of Object.entries(row.goals)) { const key = `${chapter} ${goal.split(" ")[0]}`; goalKinds.set(key, (goalKinds.get(key) ?? 0) + 1); }
console.log(`필수 목표 ${[...goalKinds].sort().map(([key, count]) => `${key} ×${count}`).join(" · ")}`);
const ends = new Map<string, number>(); for (const row of results) if (!row.finished) ends.set(row.end, (ends.get(row.end) ?? 0) + 1);
if (ends.size) console.log("끝나지 않은 판", [...ends].map(([why, count]) => `${why} ×${count}`).join(" · "));
if (TRACE >= 0) console.log(results[TRACE].lines.join("\n"));
if (args.out) fs.writeFileSync(args.out, JSON.stringify(results, null, 1));
process.exit(0);
