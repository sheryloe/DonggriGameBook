// r301 (user decision 2026-12-26): a single-path scene whose recordings are silent by the player's own sound setting waits the reading time of the text on screen; nothing else changes.
// The three functions the screen uses are run on their own, then over every single-path scene of the five chapters (old wait against new wait).
// Usage: npx tsx tools/p1-lanes/measure/unit_single_path_silent_r301.ts [out=<json>]
import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";

registerHooks({ load: (url, context, next) => (/\.css(\?|$)/u.test(url) ? { format: "module", source: "export default {};", shortCircuit: true } : (() => {
  const loaded = next(url, context) as any;
  return /apps\/part1\/src\//u.test(url) && loaded.source ? { ...loaded, source: String(typeof loaded.source === "string" ? loaded.source : Buffer.from(loaded.source).toString("utf8")).replaceAll("import.meta.env.DEV", "false") } : loaded;
})()) });
const shelf = new Map<string, string>();
const storage = { getItem: (key: string) => shelf.get(key) ?? null, setItem: (key: string, value: string) => { shelf.set(key, String(value)); }, removeItem: (key: string) => { shelf.delete(key); }, clear: () => shelf.clear(), key: (index: number) => [...shelf.keys()][index] ?? null, get length() { return shelf.size; } };
const noop = () => undefined;
const host = { nodeType: 1, classList: { add: noop, remove: noop, contains: () => false, toggle: noop }, style: { setProperty: noop, removeProperty: noop }, dataset: {}, appendChild: noop, setAttribute: noop, removeAttribute: noop, scrollHeight: 0 };
const g = globalThis as any;
g.localStorage = storage;
g.window = Object.assign(globalThis, { localStorage: storage, addEventListener: noop, removeEventListener: noop, dispatchEvent: () => true, innerHeight: 844, innerWidth: 390, scrollY: 0, scrollBy: noop, scrollTo: noop,
  matchMedia: () => ({ matches: false, addEventListener: noop, removeEventListener: noop }), requestAnimationFrame: () => 0, cancelAnimationFrame: noop, location: { href: "http://local/", origin: "http://local", search: "", pathname: "/" } });
g.document = { baseURI: "http://local/", hidden: true, visibilityState: "hidden", addEventListener: noop, removeEventListener: noop, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: () => ({ ...host }), body: host, documentElement: host, head: host };
Object.defineProperty(globalThis, "navigator", { value: { onLine: true, userAgent: "headless" }, configurable: true });

const screen = await import("../../../apps/part1/src/screens/EventScreen");
const { applyConditionalSceneLines } = await import("../../../apps/part1/src/utils/deadlineEventPolicy");
const { approvedVoiceCuesForEventLines, orderLineCuesByScene } = await import("../../../apps/part1/src/content/approvedVoiceManifest");
const { outcomeReadingDelayMs, singlePathSilentReadDelayMs, singlePathVisibleText, voiceSilencedBySetting, filterVisibleSceneBlocks, foldedSceneBlockIds, sceneDecisionNotes } = screen as any;
const args = Object.fromEntries(process.argv.slice(2).map((entry) => { const at = entry.indexOf("="); return [entry.slice(0, at), entry.slice(at + 1)]; }));

// 1. the wait: reading time less the typing, never under the old wait, never over the reading ceiling
const text190 = "가".repeat(190);
assert.equal(outcomeReadingDelayMs(text190, 1), 2000 + 190 * 112);
assert.equal(singlePathSilentReadDelayMs(text190, 1, 3200, 3420), 2000 + 190 * 112 - 3200);
assert.equal(singlePathSilentReadDelayMs(text190, 1, 0, 3420), 2000 + 190 * 112, "a tapped reveal takes no typing time off");
assert.equal(singlePathSilentReadDelayMs("가".repeat(8), 1, 2500, 3420), 3420, "never under the 3-5 s wait");
assert.equal(singlePathSilentReadDelayMs("가".repeat(8), 1, 0, 5000), 5000);
assert.equal(singlePathSilentReadDelayMs("가".repeat(2000), 1, 0, 5000), 30000, "the 30 s ceiling of the reading time stays");
assert.equal(singlePathSilentReadDelayMs("가".repeat(2000), 1.6, 0, 5000), 48000, "느리게 is the same 1.6x the result screens use");
assert.equal(singlePathSilentReadDelayMs(text190, 1.6, 3600, 3420), Math.round((2000 + 190 * 112) * 1.6) - 3600);
assert.equal(singlePathSilentReadDelayMs(text190, 1, -50, 3420), 2000 + 190 * 112, "a negative typing time is not added");
for (let letters = 0; letters <= 900; letters += 7) for (const typed of [0, 900, 3500, 6000]) for (const fallback of [3420, 3840, 4260, 4680, 5000]) for (const speed of [1, 1.6]) {
  const wait = singlePathSilentReadDelayMs("가".repeat(letters), speed, typed, fallback);
  assert.ok(wait >= fallback && wait <= 30000 * speed, `${letters}/${typed}/${fallback}/${speed}: ${wait}`);
}
// 2. the text: only what is drawn (a closed fold is left out by the caller passing the core blocks)
const core = [{ block_id: "a", kind: "narration", lines: ["하나", "둘"], emphasis: "셋" }], fold = [{ block_id: "a_hub_1", kind: "dialogue", lines: ["넷넷넷넷"] }];
assert.equal(singlePathVisibleText("제목", core, [], null), "제목 하나 둘 셋");
assert.ok(singlePathVisibleText("제목", [...core, ...fold], [], null).includes("넷넷넷넷"));
assert.ok(singlePathVisibleText("제목", [], ["본문"], "지난 장").endsWith("본문 지난 장"));
assert.ok(outcomeReadingDelayMs(singlePathVisibleText("제목", [...core, ...fold], [], null), 1) > outcomeReadingDelayMs(singlePathVisibleText("제목", core, [], null), 1), "an opened fold adds its lines");
// 3. the setting: voice at 0 or the silent session, or narration off for a scene that has only narration recordings; a scene without recordings is never counted
const narr = { function: "narration_line" }, sys = { function: "system_line" }, talk = { function: "dialogue_line" };
const on = { voiceOff: false, narrationVoice: true };
assert.equal(voiceSilencedBySetting([narr, talk], on), false);
assert.equal(voiceSilencedBySetting([narr, talk], { ...on, voiceOff: true }), true);
assert.equal(voiceSilencedBySetting([], { voiceOff: true, narrationVoice: false }), false, "no recording: the old wait");
assert.equal(voiceSilencedBySetting([narr, sys], { ...on, narrationVoice: false }), true);
assert.equal(voiceSilencedBySetting([narr, talk], { ...on, narrationVoice: false }), false, "the dialogue still plays");
assert.equal(voiceSilencedBySetting([narr, sys], on), false);

// 4. every single-path scene of the five chapters: the old wait and the new one after its text is typed
const read = (file: string) => fs.readFileSync(file, "utf8");
const source = read("apps/part1/src/screens/EventScreen.tsx");
const constant = (name: string) => Number(new RegExp(`const ${name} = (\\d+);`, "u").exec(source)![1]);
const MIN = constant("SINGLE_PATH_FALLBACK_MIN_MS"), MAX = constant("SINGLE_PATH_FALLBACK_MAX_MS"), BUDGET = constant("TYPING_BUDGET_MS"), PER_SCENE = constant("TYPING_MS_PER_LETTER_SCENE"), PER_TITLE = constant("TYPING_MS_PER_LETTER_TITLE");
assert.deepEqual([MIN, MAX, constant("VOICE_TAIL_ADVANCE_MS")], [3000, 5000, 1600], "the waits of a player who hears the voice");
const empty = { stats: {}, flags: {}, inventory: [] } as any;
const rows: any[] = [];
for (const n of [1, 2, 3, 4, 5]) {
  const chapter = JSON.parse(read(`private/content/data/chapters/ch0${n}.json`));
  for (const event of chapter.events) {
    if (event.event_type === "outcome" || event.combat || (event.choices?.length ?? 0) !== 1) continue;
    const row = (blocksIn: any[], label: string) => {
      const blocks = applyConditionalSceneLines(event.event_id, sceneDecisionNotes(blocksIn), empty).blocks;
      const folded = foldedSceneBlockIds(blocks), coreBlocks = blocks.filter((block: any) => !folded.has(block.block_id));
      const lines = coreBlocks.flatMap((block: any) => block.lines as string[]);
      const first = coreBlocks.find((block: any) => block.kind === "dialogue" && block.lines.some((line: string) => line.trim())) ?? coreBlocks.find((block: any) => block.kind === "narration" && block.lines.some((line: string) => line.trim()));
      const fallback = Math.min(MAX, MIN + Math.ceil((first ? first.lines.join(" ") : "").length / 120) * 420);
      const typing = (speed: number) => { const unscaled = (event.title.length * PER_TITLE + lines.reduce((sum: number, line: string) => sum + line.length * PER_SCENE, 0)) * speed; return Math.round(unscaled * (unscaled > BUDGET ? BUDGET / unscaled : 1)) + (lines.length + 1) * 250; };
      const cues = orderLineCuesByScene(approvedVoiceCuesForEventLines(event.event_id), coreBlocks.map((block: any) => block.block_id));
      const shown = singlePathVisibleText(event.title, coreBlocks, [], null), open = singlePathVisibleText(event.title, blocks, [], null);
      return { chapter: chapter.chapter_id, event_id: event.event_id, title: event.title, state: label, letters: shown.replace(/\s+/gu, " ").trim().length, cues: cues.length, narrationOnly: cues.length > 0 && cues.every((cue: any) => cue.function !== "dialogue_line"),
        voiceSeconds: Math.round(cues.reduce((sum: number, cue: any) => sum + Number(cue.durationSeconds ?? 0), 0)), fold: folded.size, oldMs: fallback, typingMs: typing(1),
        newMs: singlePathSilentReadDelayMs(shown, 1, typing(1), fallback), newSlowMs: singlePathSilentReadDelayMs(shown, 1.6, typing(1.6), fallback), newTappedMs: singlePathSilentReadDelayMs(shown, 1, 0, fallback),
        newFoldOpenMs: folded.size ? singlePathSilentReadDelayMs(open, 1, typing(1), fallback) : null };
    };
    const authored = event.text?.scene_blocks ?? [];
    rows.push(row(filterVisibleSceneBlocks(authored, empty), "new record"));
    if (authored.some((block: any) => block.conditions?.length)) rows.push(row(authored, "every conditional block"));
  }
}
const base = rows.filter((entry) => entry.state === "new record");
assert.equal(base.length, 97, "single-path scenes");
assert.ok(base.every((entry) => entry.cues > 0), "every single-path scene has line recordings, so the setting is what silences it");
for (const entry of rows) {
  assert.ok(entry.newMs >= entry.oldMs && entry.newSlowMs >= entry.oldMs && entry.newTappedMs >= entry.newMs, `${entry.event_id}: shorter than before`);
  assert.ok(entry.newMs <= 30000 && entry.newTappedMs <= 30000 && entry.newSlowMs <= 48000, `${entry.event_id}: over the ceiling`);
}
const sorted = [...base].sort((a, b) => a.newMs - b.newMs), seconds = (ms: number) => (ms / 1000).toFixed(1);
console.log(`single-path scenes ${base.length} (narration recordings only ${base.filter((entry) => entry.narrationOnly).length}), old wait ${seconds(Math.min(...base.map((entry) => entry.oldMs)))}-${seconds(Math.max(...base.map((entry) => entry.oldMs)))} s`);
console.log(`new wait after the text is typed: min ${seconds(sorted[0].newMs)} s, median ${seconds(sorted[sorted.length >> 1].newMs)} s, max ${seconds(sorted.at(-1)!.newMs)} s; 느리게 max ${seconds(Math.max(...base.map((entry) => entry.newSlowMs)))} s; tapped max ${seconds(Math.max(...base.map((entry) => entry.newTappedMs)))} s`);
for (const entry of sorted.slice(-5).reverse()) console.log(`  ${entry.chapter} ${entry.event_id} 「${entry.title}」 ${entry.letters} letters: ${seconds(entry.oldMs)} -> ${seconds(entry.newMs)} s (voice ${entry.voiceSeconds} s)`);
if (args.out) fs.writeFileSync(args.out, JSON.stringify(rows, null, 1));
console.log("unit_single_path_silent_r301 ok");
