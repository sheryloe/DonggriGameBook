// r270: unit checks for the aimed-path store (runClock.ts), the goal functions (EndingCompass.tsx) and the map's rest advice (safehouseRest.ts).
// Usage: npx tsx tools/p1-lanes/measure/unit_route_goal_r270.ts
import assert from "node:assert/strict";
import fs from "node:fs";

const shelf = new Map<string, string>();
let blocked = false;
const guard = () => { if (blocked) throw new Error("storage blocked"); };
const storage = { getItem: (key: string) => { guard(); return shelf.get(key) ?? null; }, setItem: (key: string, value: string) => { guard(); shelf.set(key, String(value)); }, removeItem: (key: string) => { guard(); shelf.delete(key); }, clear: () => shelf.clear(), key: () => null, length: 0 };
(globalThis as any).localStorage = storage;
(globalThis as any).window = Object.assign(globalThis, { localStorage: storage, addEventListener: () => undefined, removeEventListener: () => undefined, matchMedia: () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }), location: { href: "http://local/", origin: "http://local", search: "", pathname: "/" } });
(globalThis as any).document = { hidden: true, visibilityState: "hidden", addEventListener: () => undefined, removeEventListener: () => undefined };

const { markRunStarted, readRouteGoal, subscribeRouteGoal, writeRouteGoal } = await import("../../../apps/part1/src/utils/runClock");
const { choiceGoalShift, goalBarText, goalLineText, goalNameOf, goalStateOf } = await import("../../../apps/part1/src/components/EndingCompass");
const { restAdvice, restGains, REST_OPTIONS } = await import("../../../apps/part1/src/utils/safehouseRest");

let checks = 0;
const check = (name: string, body: () => void) => { body(); checks += 1; console.log(`ok ${name}`); };

// ---- store
const MIRROR = "P1_END_MIRROR_WITNESS", TIDE = "P1_END_SMUGGLER_TIDE", ASHEN = "P1_END_ASHEN_ESCAPE", KEEPERS = "P1_END_SIGNAL_KEEPERS";
check("goal is stored with its run and told to listeners", () => {
  shelf.set("donggri-part1-run-started-v1", "1000");
  let calls = 0; const stop = subscribeRouteGoal(() => { calls += 1; });
  writeRouteGoal(MIRROR); stop();
  assert.equal(readRouteGoal(), MIRROR); assert.equal(calls, 1);
  assert.deepEqual(JSON.parse(shelf.get("donggri-part1-route-goal-v1")!), { run: "1000", id: MIRROR });
});
check("continuing a record keeps the goal", () => { markRunStarted(); assert.equal(readRouteGoal(), MIRROR); });
check("a goal of another run does not count", () => { shelf.set("donggri-part1-run-started-v1", "2000"); assert.equal(readRouteGoal(), null); shelf.set("donggri-part1-run-started-v1", "1000"); });
check("a new game empties it", () => { markRunStarted(true); assert.equal(readRouteGoal(), null); });
check("a broken value reads as none", () => { shelf.set("donggri-part1-route-goal-v1", "{oops"); assert.equal(readRouteGoal(), null); });
check("blocked storage keeps the goal for the page", () => {
  blocked = true; writeRouteGoal(TIDE); assert.equal(readRouteGoal(), TIDE); markRunStarted(true); assert.equal(readRouteGoal(), null); blocked = false; writeRouteGoal(null);
});

// ---- goal functions on the shipped chapters
const chapters = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`CH0${n}`, JSON.parse(fs.readFileSync(`private/content/data/chapters/ch0${n}.json`, "utf8"))]));
const matrix = chapters.CH05.ending_matrix;
const place = (id: string, completedEvents: string[] = [], nodeId: string | null = null) => ({ chapter: chapters[id], chapterId: id, nodeId, completedEvents });
const record = (stats: Record<string, unknown> = {}, flags: Record<string, boolean> = {}) => ({ stats, flags, inventory: [] });

check("an unseen ending has route words, a seen one its title", () => {
  for (const rule of matrix) assert.ok(!goalNameOf(matrix, rule.ending_id).includes(rule.title), rule.ending_id);
  shelf.set("donggri-part1-endings-seen-v1", JSON.stringify([MIRROR]));
  assert.equal(goalNameOf(matrix, MIRROR), "「거울의 증언」");
  shelf.set("donggri-part1-endings-seen-v1", "[]");
});
check("counts run from none to all five conditions", () => {
  assert.deepEqual([goalStateOf(matrix, MIRROR, record(), place("CH02"))!.met, goalStateOf(matrix, MIRROR, record(), place("CH02"))!.total], [0, 5]);
  const all = record({ "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass" }, { part1_evidence_ch01: true, part1_evidence_ch02: true, part1_evidence_ch03: true, part1_evidence_ch04: true, ch05_kim_ara_alive: true });
  const passed = chapters.CH05.events.map((event: any) => event.event_id);
  const four = record({}, { part1_evidence_ch01: true, part1_evidence_ch02: true, part1_evidence_ch03: true, part1_evidence_ch04: true });
  for (const id of ["CH04", "CH05"]) assert.equal(goalStateOf(matrix, MIRROR, four, place(id))!.met, 1, "four pieces count before the hidden one is decided, " + id);
  assert.equal(goalStateOf(matrix, MIRROR, all, { ...place("CH05", passed), chapterOver: true })!.met, 5);
});
check("a path that lost its flag for good is closed and gives no card line", () => {
  const dead = record({ "route.truth": "truth", "route.control": "lock" }, { ch05_kim_ara_alive: false });
  const araScene = chapters.CH05.events.filter((event: any) => (event.choices ?? []).some((choice: any) => (choice.effects ?? []).some((effect: any) => /kim_ara_alive/.test(String(effect.target))))).map((event: any) => event.event_id);
  const state = goalStateOf(matrix, KEEPERS, dead, place("CH05", araScene))!;
  assert.ok(state.closed); assert.match(goalLineText(matrix, KEEPERS, dead, place("CH05", araScene))!, /닫힌 길/u);
  assert.equal(choiceGoalShift(matrix, KEEPERS, dead, [{ op: "set_route", target: "route.truth", value: "silence" }] as any, place("CH05", araScene)), null);
});
check("a saved Kim Ara closes the ashen path", () => assert.ok(goalStateOf(matrix, ASHEN, record({ "route.strain": 9 }, { ch05_kim_ara_alive: true }), place("CH05"))!.closed));

const routeCard = (axis: string, value: string) => {
  for (const chapter of Object.values(chapters) as any[]) for (const event of chapter.events) for (const choice of event.choices ?? []) for (const effect of choice.effects ?? []) if (effect.target === axis && effect.value === value) return [effect];
  throw new Error(`no card sets ${axis}=${value}`);
};
check("a card toward the path is closer, away from it farther, unrelated silent", () => {
  const now = record({ "route.truth": "silence" });
  const closer = choiceGoalShift(matrix, MIRROR, now, routeCard("route.truth", "truth"), place("CH02"))!;
  assert.equal(closer.verdict, "closer"); assert.equal(closer.met, 1); assert.match(closer.text, /^노리는 길에 가까워짐 · /u);
  const farther = choiceGoalShift(matrix, TIDE, now, routeCard("route.truth", "truth"), place("CH02"))!;
  assert.equal(farther.verdict, "farther"); assert.match(farther.text, /^노리는 길에서 멀어짐 · /u);
  assert.equal(choiceGoalShift(matrix, MIRROR, now, [{ op: "add_stat", target: "noise", value: 4 }] as any, place("CH02")), null);
  assert.equal(choiceGoalShift(matrix, null, now, routeCard("route.truth", "truth"), place("CH02")), null);
  assert.match(choiceGoalShift(matrix, MIRROR, now, routeCard("route.truth", "truth"), place("CH02"), { ifWon: true })!.text, /^이기면 /u);
});
check("map rows name only places the caller calls visible", () => {
  const none = goalLineText(matrix, MIRROR, record(), place("CH03", [], "JS-01"), new Set())!;
  for (const node of chapters.CH03.nodes) assert.ok(!none.includes(node.name), node.name);
  const all = goalBarText(matrix, MIRROR, record(), place("CH03", [], "JS-01"), new Set(chapters.CH03.nodes.map((node: any) => node.node_id)))!;
  assert.ok(chapters.CH03.nodes.some((node: any) => all.includes(node.name)), all);
  for (const event of chapters.CH03.events) assert.ok(!all.includes(event.title), event.title);
});

check("a locked scene sends the player to what opens it", () => {
  const ara = chapters.CH05.events.filter((event: any) => (event.choices ?? []).some((choice: any) => (choice.effects ?? []).some((effect: any) => /ch05_kim_ara_alive/.test(String(effect.target))))).map((event: any) => event.event_id);
  const near = new Set(["PG-05", "PG-06", "PG-07"]);
  const now = record({ "route.truth": "truth", "route.compassion": "rescue", "route.control": "bypass" }, { ch05_kim_ara_alive: true });
  const line = goalLineText(matrix, MIRROR, now, place("CH05", ara, "PG-06"), near)!;
  console.log("   " + line);
  assert.match(line, / — 먼저 아크-P 서버홀/u);
  const opened = goalLineText(matrix, MIRROR, { ...now, flags: { ...now.flags, ch05_final_ready: true } }, place("CH05", ara, "PG-06"), near)!;
  console.log("   " + opened);
  assert.match(opened, / — 하부 비상벙커/u);
});

// ---- rest advice
// r284: the thresholds are 60/50 (were 70/60). The infection warning was brought forward on request; the injury one now equals the lost fight's own 「먼저 쉽니다」 line, which said 60 while the map waited for 70.
const every = new Set(["short", "medical", "overnight"] as const);
check("no advice while well", () => assert.equal(restAdvice({ injury: 59, infection: 49, stamina: 30 }, every, 0, null), null));
check("advice at each threshold", () => {
  assert.equal(restAdvice({ injury: 60, infection: 0, stamina: 100 }, every, 0, null)!.cause, "부상 60%");
  assert.equal(restAdvice({ injury: 0, infection: 50, stamina: 100 }, every, 0, null)!.option.kind, "medical");
  assert.equal(restAdvice({ injury: 0, infection: 0, stamina: 29 }, every, 0, null)!.cause, "기력 29");
});
check("a deadline picks a shorter rest", () => {
  const free = restAdvice({ injury: 84, infection: 0, stamina: 22 }, every, 2, 32)!;
  assert.deepEqual([free.option.kind, free.hours, free.hoursLeftAfter], ["overnight", 12, 20]);
  const tight = restAdvice({ injury: 84, infection: 0, stamina: 22 }, every, 2, 6)!;
  assert.deepEqual([tight.option.kind, tight.hoursLeftAfter], ["medical", 1]);
  const none = restAdvice({ injury: 84, infection: 0, stamina: 22 }, every, 2, 3)!;
  assert.deepEqual([none.option.kind, none.hoursLeftAfter], ["short", -1]);
});
check("no rest left, no advice", () => assert.equal(restAdvice({ injury: 90 }, new Set(), 0, null), null));
check("gains stop at the stat's own limit", () => {
  const rows = restGains(REST_OPTIONS[2], { injury: 10, infection: 3, stamina: 90, mental: 100, noise: 0, contamination: 0 });
  assert.deepEqual(rows.map((row) => `${row.label}${row.delta}`), ["부상-10", "감염 위험-3", "기력10"]);
});
check("the rest table equals the store's own rest", () => {
  const source = fs.readFileSync("apps/part1/src/store/gameStore.ts", "utf8");
  const body = source.slice(source.indexOf("restAtSafehouse: (kind) => {"), source.indexOf("restAtSafehouse: (kind) => {") + 3000);
  for (const option of REST_OPTIONS) for (const value of [option.hours, option.injury, option.stamina, option.mental]) assert.ok(new RegExp(`\\b${value}\\b`, "u").test(body), `${option.kind} ${value}`);
});

console.log(`unit_route_goal_r270 PASS ${checks}`);
process.exit(0);
