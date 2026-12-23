// r282: the settlement, the safehouse and the survival log say the same facts as the cards and the record. Headless, with the real screens. Usage: npx tsx tools/p1-lanes/measure/texts_r282.ts [table=on]
import fs from "node:fs";
import { registerHooks } from "node:module";

registerHooks({ load: (url, context, next) => (/\.css(\?|$)/u.test(url) ? { format: "module", source: "export default {};", shortCircuit: true } : (() => {
  const loaded = next(url, context) as any;
  return /apps\/part1\/src\//u.test(url) && loaded.source ? { ...loaded, source: String(typeof loaded.source === "string" ? loaded.source : Buffer.from(loaded.source).toString("utf8")).replaceAll("import.meta.env.DEV", "false") } : loaded;
})()) });
const args = Object.fromEntries(process.argv.slice(2).map((entry) => entry.split("=")));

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

const { choiceCardLabel, choiceRecordText, deadlineApproach, deadlineClockText } = await import("../../../apps/part1/src/utils/deadlineEventPolicy");
const { ResultScreen } = await import("../../../apps/part1/src/screens/ResultScreen");
const { getActiveDeadlines } = await import("../../../apps/part1/src/utils/survival");
let checks = 0; const wrong: string[] = [];
const check = (ok: boolean, what: string) => { checks += 1; if (!ok) wrong.push(what); };
const chapters = ["CH01", "CH02", "CH03", "CH04", "CH05"].map((id) => contentLoader.getChapter(id)! as any);

// 1. the card's name and the two record lines, for every card of the five chapters
const authored = new Map<string, Set<string>>(); let cards = 0; const renamed: string[] = [];
for (const chapter of chapters) for (const event of chapter.events) for (const choice of event.choices ?? []) {
  cards += 1;
  const card = choiceCardLabel(choice.choice_id, choice.label);
  if (card !== choice.label) renamed.push(`${chapter.chapter_id} ${choice.choice_id} | ${choice.label} | ${card}`);
  authored.set(choice.label, (authored.get(choice.label) ?? new Set()).add(card));
  const line = (eventRunner as any).choiceConsequenceLine(choice) as string;
  check(choiceRecordText(`선택: ${choice.label}`) === `선택: ${card}`, `선택 줄 ${choice.choice_id}`);
  check(choiceRecordText(`선택: ${choice.label} (+2시간)`) === `선택: ${card} (+2시간)`, `선택 줄(시간) ${choice.choice_id}`);
  check(choiceRecordText(line).startsWith(`선택 결과 - ${card}`), `결과 줄 ${choice.choice_id}: ${choiceRecordText(line)}`);
}
for (const [label, shown] of authored) check(shown.size === 1, `같은 원문 두 이름: ${label}`);
// A record that says a thing was taken needs a card whose effects give a thing or raise a flag for it.
check(!/구조 경로가 닫힌다/u.test(choiceRecordText("선택 결과 - 오염된 재를 헤쳐 방송 원본을 회수한다 / 대가: 오염 2 / 위험: 편집실 구조 경로가 닫힌다")), "로비 기록의 틀린 위험");

// 2. the clock sentence: the same numbers as the route, one sentence, no 「남음」 next to 「늦음」
let clocks = 0;
for (const chapter of chapters) for (const node of chapter.nodes) for (let hour = 0; hour < 40; hour += 1) {
  S().resetRun(); useGameStore.setState({ currentChapterId: chapter.chapter_id, currentNodeId: node.node_id, elapsedHours: hour, chapterEnteredAt: { [chapter.chapter_id]: 0 } } as any);
  for (const row of getActiveDeadlines(S(), chapter.chapter_id) as any[]) {
    const approach = deadlineApproach(chapter, node.node_id, S(), row); const text = deadlineClockText(row.hoursLeft, approach); clocks += 1;
    check(text.startsWith(`${row.hoursLeft}시간 `), `시계 숫자 ${text}`);
    check(approach.late ? /남았지만/u.test(text) && !/ 남음/u.test(text) : / 남음/u.test(text) && !/남았지만/u.test(text), `시계 문장 ${node.node_id} ${text}`);
    if (approach.late && approach.route) check(approach.route.hours >= row.hoursLeft && text.includes(`${Math.round(approach.route.hours * 10) / 10}시간`), `늦은 까닭 ${node.node_id} ${text}`);
    if (!approach.late && approach.route) check(approach.route.hours < row.hoursLeft, `닿는 길 ${node.node_id} ${text}`);
  }
}

// 3. the settlement's first words against the goals the record holds: every subset of the required goals of chapters 1-4
let settlements = 0;
for (const chapter of chapters.slice(0, 4)) {
  const required = chapter.objectives.filter((entry: any) => entry.required);
  for (let mask = 0; mask < 1 << required.length; mask += 1) {
    S().resetRun();
    const flags: Record<string, boolean> = {}, inventory: any[] = [], completedEvents: string[] = [];
    required.forEach((goal: any, index: number) => { if (!(mask & (1 << index))) return; for (const raw of goal.complete_when ?? []) for (const token of [String(raw).split("|")[0]]) { const item = /^item:([^>]+)>=(\d+)/u.exec(token), flag = /^flag:(.+)$/u.exec(token); if (item) inventory.push({ item_id: item[1], quantity: Number(item[2]) }); else if (flag) flags[flag[1]] = true; else if (/^event:/u.test(token)) completedEvents.push(token.slice(6)); } });
    useGameStore.setState({ currentChapterId: chapter.chapter_id, currentScreenId: "RESULT", currentNodeId: null, flags, inventory, completedEvents, elapsedHours: 40, chapterEnteredAt: { [chapter.chapter_id]: 0 } } as any);
    const { checkConditions } = await import("../../../apps/part1/src/engine/conditions") as any;
    const missed = required.filter((goal: any) => !checkConditions(goal.complete_when ?? [], S()));
    const outer = draw(ResultScreen); const inner = outer.read()[0]; outer.done();
    const view = draw(() => inner.type(inner.props)); const tree = view.read(); view.done(); settlements += 1;
    const header = tree.find((el) => el.type === "header"); const words = text(header); const box = tree.find((el) => el.props["data-part1-missed-goals"] !== undefined);
    const at = `${chapter.chapter_id} ${mask.toString(2)}`;
    check(Boolean(box) === missed.length > 0, `정산 머리글 유무 ${at}`);
    if (box) { check(Number(box.props["data-part1-missed-goals"]) === missed.length, `정산 개수 ${at}`); check(missed.every((goal: any) => words.includes(goal.text)) && required.filter((goal: any) => !missed.includes(goal)).every((goal: any) => !words.includes(goal.text)), `정산 목록 ${at}`); }
    else check(!/못 채/u.test(words), `정산 다 채움 ${at}`);
  }
}

// 4. the safehouse: one scene leads, the clock is said once, and says what the map says
let rooms = 0;
for (const chapter of chapters) for (const node of chapter.nodes.filter((entry: any) => entry.node_type === "safehouse" || entry.type === "safehouse" || (chapter.safehouse_node_ids ?? []).includes(entry.node_id))) for (let hour = 0; hour < 40; hour += 3) {
  S().resetRun(); useGameStore.setState({ currentChapterId: chapter.chapter_id, currentNodeId: node.node_id, currentScreenId: "SAFEHOUSE", elapsedHours: hour, chapterEnteredAt: { [chapter.chapter_id]: 0 }, visitedNodes: [node.node_id] } as any);
  const view = draw(SafehouseScreen); const tree = view.read(); view.done(); rooms += 1;
  const leads = tree.filter((el) => el.type === "button" && String(el.props.className).startsWith("primary-action"));
  check(leads.length <= 1, `은신처 앞세운 사건 ${node.node_id} ${hour}h ${leads.length}`);
  const all = text(tree[0]);
  for (const row of getActiveDeadlines(S(), chapter.chapter_id).slice(0, 1) as any[]) { const sentence = deadlineClockText(row.hoursLeft, deadlineApproach(chapter, node.node_id, S(), row)); check(all.split(sentence).length === 2, `은신처 시계 ${node.node_id} ${hour}h ${sentence} ×${all.split(sentence).length - 1}`); }
}
console.log(`카드 ${cards} · 카드와 다른 원문 ${renamed.length} · 시계 ${clocks} · 정산 ${settlements} · 은신처 ${rooms} · 검사 ${checks} · 어긋남 ${wrong.length}`);
if (args.table) console.log(renamed.join("\n"));
for (const line of [...new Set(wrong)].slice(0, 20)) console.log("  " + line);
process.exit(wrong.length ? 1 : 0);
