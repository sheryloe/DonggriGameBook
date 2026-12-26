// r296: lines that speak of a finished thing as if it were still to come. Random walks over the five chapters with the real store, eventRunner and EventScreen; at every scene the drawn text is held against what the record already did
//   (rescued, recovered, beaten, traded). A line that names the thing is printed once per fact and scene for reading; [녹음] = the line is recorded and may not be changed on screen.
// Usage: npx tsx tools/p1-lanes/measure/stale_text_r296.ts [runs=300] [out=<json>] [grep=<regex on event id>]
import fs from "node:fs";
import { registerHooks } from "node:module";

registerHooks({ load: (url, context, next) => (/\.css(\?|$)/u.test(url) ? { format: "module", source: "export default {};", shortCircuit: true } : (() => {
  const loaded = next(url, context) as any;
  return /apps\/part1\/src\//u.test(url) && loaded.source ? { ...loaded, source: String(typeof loaded.source === "string" ? loaded.source : Buffer.from(loaded.source).toString("utf8")).replaceAll("import.meta.env.DEV", "false") } : loaded;
})()) });
const args = Object.fromEntries(process.argv.slice(2).map((entry) => { const at = entry.indexOf("="); return [entry.slice(0, at), entry.slice(at + 1)]; }));
const RUNS = Number(args.runs ?? 300);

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
g.fetch = async (url: string) => { const file = `public${String(url).replace(/^https?:\/\/[^/]+/u, "").split("?")[0]}`; return fs.existsSync(file) ? new Response(fs.readFileSync(file), { status: 200 }) : new Response("", { status: 404 }); };

const { contentLoader } = await import("../../../apps/part1/src/loaders/contentLoader");
const { eventRunner } = await import("../../../apps/part1/src/engine/eventRunner");
const { useGameStore } = await import("../../../apps/part1/src/store/gameStore");
const { EventScreen } = await import("../../../apps/part1/src/screens/EventScreen");
const { checkConditions } = await import("../../../apps/part1/src/engine/conditions");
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

type El = { type: any; props: any };
const flat = (node: any, out: El[] = []): El[] => {
  if (Array.isArray(node)) node.forEach((entry) => flat(entry, out));
  else if (node && typeof node === "object" && node.props) { out.push(node); flat(node.props.children, out); }
  return out;
};
const text = (node: any): string => Array.isArray(node) ? node.map(text).join("") : node && typeof node === "object" ? node.props?.text ?? text(node.props?.children) : node === null || node === undefined || typeof node === "boolean" ? "" : String(node);
function drawEvent(): El[] | null {
  const outer = Renderer(); outer.render(React.createElement(EventScreen)); const inner = outer.getRenderOutput(); outer.unmount();
  // A merged result moves on by itself and draws nothing.
  if (!inner || inner.props?.choice) return null;
  const view = Renderer(); view.render(React.createElement(inner.type, inner.props)); const tree = flat(view.getRenderOutput()); view.unmount();
  return tree;
}
/** What a player reads in this scene, by part. */
function lines(tree: El[]): Array<{ part: string; id: string; line: string }> {
  const out: Array<{ part: string; id: string; line: string }> = [];
  const add = (part: string, id: string, line: string) => { if (line.trim()) out.push({ part, id, line: line.replace(/\s+/gu, " ").trim() }); };
  for (const el of tree) {
    const cls = String(el.props.className ?? "");
    if (el.type === "h1") add("제목", "", text(el));
    if (el.type === "section" && cls.includes("scene-block")) for (const child of flat(el.props.children)) if (child.type === "p" || child.type === "strong") add("본문", "", text(child));
    if (el.props.bodyLines && cls === "") { add("결과", "", String(el.props.summary ?? "")); for (const line of el.props.bodyLines) add("결과", "", line); }
    if (el.type === "button" && el.props["data-choice-id"]) { const id = el.props["data-choice-id"]; for (const child of flat(el.props.children)) if (["choice-label", "choice-preview-line"].some((name) => String(child.props.className ?? "").includes(name)) || String(child.props.className ?? "").includes("choice-chip ") || String(child.props.className ?? "").includes("choice-condition-note")) add(child.type === "strong" ? "카드" : child.type === "small" ? "설명" : "칩", id, text(child)); }
    if (el.props["data-event-carry-line"]) add("남기는 것", "", text(el));
    if (el.props.nextEventTitle) add("다음", "", String(el.props.nextEventTitle));
  }
  return out;
}

const has = (item: string) => (s: any) => checkConditions([`item:${item}>=1`], s) || (s.evidenceArchive?.[item]?.quantityAcquired ?? 0) > 0;
const flag = (...names: string[]) => (s: any) => names.some((name) => s.flags[name] === true);
const did = (...ids: string[]) => (s: any) => ids.some((id) => s.completedEvents.includes(id));
const FACTS: Array<{ ch: string; name: string; done: (s: any) => boolean; words: RegExp }> = [
  { ch: "CH01", name: "강민재 구함", done: flag("rescued_writer"), words: /강민재|생존자|잔류자|필자|기자|사람/u },
  { ch: "CH01", name: "강민재 두고 옴", done: flag("left_writer"), words: /강민재|생존자|잔류자|필자|기자|사람/u },
  { ch: "CH01", name: "방송 로그 있음", done: has("itm_broadcast_log"), words: /로그|방송 원본|기록/u },
  { ch: "CH01", name: "증폭기 있음", done: has("itm_shortwave_amplifier"), words: /증폭기/u },
  { ch: "CH01", name: "편집괴 끝", done: flag("ch01_boss_down"), words: /편집괴|스피커/u },
  { ch: "CH02", name: "배터리 있음", done: has("itm_river_relay_battery"), words: /배터리/u },
  { ch: "CH02", name: "수로 지도 있음", done: has("itm_waterway_map"), words: /지도|보트|연료|육로/u },
  { ch: "CH02", name: "정노아 거래 끝", done: did("EV_CH02_BLACKMARKET"), words: /정노아|거래|천막/u },
  { ch: "CH02", name: "백도형 끝", done: did("EV_CH02_BLACKMARKET_LEDGER"), words: /백도형|장부|위조/u },
  { ch: "CH02", name: "청음 끝", done: flag("ch02_boss_down"), words: /청음|수문/u },
  { ch: "CH03", name: "축전기 있음", done: has("itm_highcap_capacitor"), words: /축전기|류세온|안보경/u },
  { ch: "CH03", name: "렌즈 있음", done: has("itm_relay_lens"), words: /렌즈|유리정원/u },
  { ch: "CH03", name: "구조 끝", done: did("EV_CH03_RESCUE_DETOUR"), words: /구조|난간/u },
  { ch: "CH03", name: "전력 복구됨", done: flag("ch03_power_stable"), words: /전력|정전|발전/u },
  { ch: "CH03", name: "유리정원 끝", done: flag("ch03_boss_down"), words: /결전|정원|보스|채비|충돌/u },
  { ch: "CH01", name: "강민재 아직", done: (s) => !s.flags.rescued_writer && !s.flags.left_writer, words: /구한 사람|동행자/u },
  { ch: "CH04", name: "약품 나눔", done: did("EV_CH04_COLD_ALLOC"), words: /약품|의료|냉장/u },
  { ch: "CH04", name: "배지 있음", done: has("itm_security_badge"), words: /배지/u },
  { ch: "CH04", name: "진입권 있음", done: has("itm_route_clearance_pangyo"), words: /진입권|보관함/u },
  { ch: "CH04", name: "피커 끝", done: flag("ch04_boss_down"), words: /피커|라인|분류/u },
  { ch: "CH04", name: "거래 끝", done: did("EV_CH04_VENDOR_BARTER"), words: /거래/u },
  { ch: "CH04", name: "길 정함", done: flag("ch04_rail_route", "ch04_delivery_route"), words: /철로|터널|선로/u },
  { ch: "CH05", name: "김아라 구함", done: flag("ch05_ara_rescued_first"), words: /김아라|격리/u },
  { ch: "CH05", name: "김아라 미룸", done: flag("ch05_ara_delayed"), words: /김아라|격리/u },
  { ch: "CH05", name: "자료 처리함", done: has("itm_dokdo_signal_auth"), words: /데이터|공개|인증|자료|회랑/u },
  { ch: "CH05", name: "릴레이 정함", done: did("EV_CH05_ARC_RELAY"), words: /릴레이|중계|승인/u },
  { ch: "CH05", name: "독도 신호 고정", done: flag("ch05_signal_stable"), words: /독도|신호/u },
  { ch: "CH05", name: "회선 끝", done: flag("ch05_boss_down"), words: /회선|접합체|코어/u },
];
const recorded = (JSON.parse(fs.readFileSync("docs/ops/PART1_TTS_LINE_LOCK_V2.json", "utf8")).entries as any[]).map((entry) => String(entry.transcript ?? "").replace(/\s+/gu, " ").trim());
const isRecorded = (line: string) => recorded.some((entry) => entry === line || (line.length > 12 && entry.includes(line)));

let seed = 1;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const healthy = () => { useGameStore.setState({ stats: { ...S().stats, injury: Math.min(20, Number(S().stats.injury ?? 0)), infection: Math.min(20, Number(S().stats.infection ?? 0)), contamination: Math.min(20, Number(S().stats.contamination ?? 0)), noise: Math.min(40, Number(S().stats.noise ?? 0)), stamina: 90, mental: 80 } } as any); };
const found = new Map<string, { fact: string; ch: string; event: string; title: string; part: string; id: string; line: string; recorded: boolean; n: number }>();
const same = new Map<string, string>(), seen = new Set<string>(); let scenes = 0, finished = 0;
async function run(index: number) {
  S().resetRun(); shelf.clear(); seed = 1000 + index * 7919;
  await eventRunner.enterChapter("CH01");
  for (let step = 0; step < 1600; step += 1) {
    const s = S(), chapter = contentLoader.getChapter(s.currentChapterId)! as any;
    if (s.currentScreenId === "FAILURE") return;
    if (s.currentScreenId === "RESULT") { if (s.currentChapterId === "CH05") { finished += 1; return; } await eventRunner.nextChapter(); continue; }
    healthy();
    if (["PROLOGUE", "BRIEFING"].includes(s.currentScreenId)) { S().setScreen("CHAPTER_MAP"); eventRunner.enterNode(chapter.entry_node_id); continue; }
    if (s.currentScreenId === "BATTLE") { eventRunner.finishBattle(random() < 0.9); continue; }
    if (s.currentScreenId === "DEADLINE_CONSEQUENCE") { const back = s.deadlineReturnEventId; s.clearDeadlineEvent(); S().setScreen("CHAPTER_MAP"); void back; continue; }
    if (s.currentScreenId === "EVENT") {
      const event = chapter.events.find((entry: any) => entry.event_id === s.currentEventId);
      const tree = drawEvent();
      if (tree) {
        scenes += 1; const rows = lines(tree); seen.add(event.event_id);
        for (const fact of FACTS) if (fact.ch === s.currentChapterId && fact.done(S())) for (const row of rows) if (fact.words.test(row.line)) {
          const key = `${fact.name}|${event.event_id}|${row.part}|${row.line}`, old = found.get(key);
          if (old) old.n += 1; else found.set(key, { fact: fact.name, ch: fact.ch, event: event.event_id, title: event.title, ...row, recorded: isRecorded(row.line), n: 1 });
        }
        // A card whose sentence only repeats its name (item 13).
        for (const card of rows.filter((row) => row.part === "카드")) for (const preview of rows.filter((row) => row.part === "설명" && row.id === card.id)) {
          const bare = (line: string) => line.replace(/교전 선택|[\s.,·「」]/gu, "");
          const name = bare(card.line), lead = bare(preview.line.split(/(?<=[.!?])\s/u)[0]);
          if (lead === name || (lead.length > 6 && name.includes(lead)) || (name.length > 6 && lead.includes(name))) same.set(`${event.event_id} ${card.id}`, `${card.line} / ${preview.line}${isRecorded(preview.line) ? " [녹음]" : ""}`);
        }
      }
      if (tree && String(event?.event_type) === "outcome") { const rows = lines(tree), title = rows.find((row) => row.part === "제목")?.line ?? ""; const bare = (line: string) => line.replace(/[\s.,·「」]/gu, ""); for (const row of rows.filter((entry) => entry.part === "본문" || entry.part === "결과")) if (bare(title).length > 6 && (bare(row.line) === bare(title) || bare(title).includes(bare(row.line)))) same.set(`${event.event_id} 제목`, `${title} / ${row.line}`); }
      if (S().currentEventId !== s.currentEventId || S().currentScreenId !== "EVENT") continue;
      const open = (event?.choices ?? []).filter((choice: any) => eventRunner.canSelectChoice(choice));
      if (!open.length) { S().setEvent(null); S().setScreen("CHAPTER_MAP"); continue; }
      eventRunner.selectChoice(open[Math.floor(random() * open.length)]); continue;
    }
    // Map and safehouse: any open road, or the place itself. The story's own target is dropped now and then, so scenes are met in every order.
    if (s.currentScreenId === "SAFEHOUSE") S().setScreen("CHAPTER_MAP");
    const here = chapter.nodes.find((node: any) => node.node_id === S().currentNodeId);
    if (S().pendingTravel && random() < 0.2) S().setPendingTravel(null);
    const local = eventRunner.openableEvents(chapter, here).filter((event: any) => !S().completedEvents.includes(event.event_id));
    if (local.length && random() < 0.75) { const pick = local[Math.floor(random() * local.length)]; eventRunner.triggerEvent((random() < 0.5 ? local[0] : pick).event_id); continue; }
    const roads = (here?.connections ?? []).filter((edge: any) => checkConditions(edge.requires, S()) && (!chapter.exit_node_ids?.includes(edge.to) || random() < 0.35));
    const to = roads.length && random() < 0.9 ? roads[Math.floor(random() * roads.length)].to : here?.node_id ?? chapter.entry_node_id;
    eventRunner.enterNode(to);
  }
}
for (let index = 0; index < RUNS; index += 1) await run(index);
const rows = [...found.values()].filter((row) => !args.grep || new RegExp(args.grep, "u").test(row.event)).sort((a, b) => `${a.ch}${a.fact}${a.event}`.localeCompare(`${b.ch}${b.fact}${b.event}`));
if (args.out) fs.writeFileSync(args.out, JSON.stringify({ rows, same: [...same], seen: [...seen] }, null, 1));
const total = ["CH01", "CH02", "CH03", "CH04", "CH05"].flatMap((id) => (contentLoader.getChapter(id) as any).events.map((event: any) => event.event_id));
console.log(`판 ${RUNS} · 끝까지 ${finished} · 그린 장면 ${scenes} · 본 사건 ${seen.size}/${total.length} · 겹친 줄 ${rows.length} · 이름과 같은 설명 ${same.size}`);
if (args.grep) for (const row of rows) console.log(`${row.fact} | ${row.event} 「${row.title}」 | ${row.part} ${row.id} | ${row.line}${row.recorded ? " [녹음]" : ""} ×${row.n}`);
process.exit(0);
