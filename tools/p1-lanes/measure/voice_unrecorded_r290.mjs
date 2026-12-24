// r290: opens every scene that shows an unrecorded r286 block with the voice on and listens: do the recordings play in the order of the text, each to its end, with none skipped or doubled, and do the unrecorded lines appear without stopping them?
// Usage: node voice_unrecorded_r290.mjs <url> <trail folder> <out.json> [parallel=4]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, trail, out, parallel = "4"] = process.argv.slice(2);
const { scenes } = JSON.parse(fs.readFileSync("tools/p1-lanes/content/r286_returning_scenes.json", "utf8"));
const cues = JSON.parse(fs.readFileSync("apps/part1/src/content/approvedVoiceManifest.json", "utf8")).cues;
const saves = fs.readdirSync(trail).filter((f) => f.endsWith(".save.json")).sort().map((f) => JSON.parse(fs.readFileSync(path.join(trail, f), "utf8")));
const jobs = scenes.map((scene) => {
  const base = saves.filter((s) => s.state.currentChapterId === scene.chapter.toUpperCase() && s.state.currentScreenId === "EVENT").pop();
  const event = JSON.parse(fs.readFileSync(`private/content/data/chapters/${scene.chapter}.json`, "utf8")).events.find((e) => e.event_id === scene.event_id);
  const s = structuredClone(base);
  Object.assign(s.state, { currentEventId: event.event_id, currentNodeId: event.node_id, currentScreenId: "EVENT", pendingDeadlineEvent: null, battleState: null, failureState: null, interruptedFightEventId: null, interruptedFightProgress: null });
  if (Array.isArray(s.state.completedEvents)) s.state.completedEvents = s.state.completedEvents.filter((id) => id !== event.event_id);
  // a save where neither side was taken shows no r286 block; it gets the first side's flags so that the voice is heard next to the block
  const holds = (c) => c.startsWith("!") ? !s.state.flags[c.slice(6)] : Boolean(s.state.flags[c.slice(5)]);
  if (!scene.blocks.some((b) => b.conditions.every(holds))) for (const c of scene.blocks[0].conditions) s.state.flags[c.replace(/^!?flag:/, "")] = !c.startsWith("!");
  return { event, raw: JSON.stringify(s), fresh: scene.blocks.flatMap((b) => b.lines) };
});
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] });
const rows = [];
const bare = (name) => name.split("?")[0].replace(/\.[^.]+$/, "");
async function one({ event, raw, fresh }) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage(); const errors = [];
  page.on("pageerror", (e) => errors.push(e.message.slice(0, 160)));
  await page.addInitScript((save) => {
    if (!sessionStorage.getItem("__c")) {
      sessionStorage.setItem("__c", "1"); localStorage.setItem("donggri-part1-survival-save-v1", save);
      localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 1 }));
      localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: "normal", browserTts: false, screenShake: false, highContrast: false, autoAdvance: false, narrationVoice: true }));
    }
    window.__log = []; const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...a) {
      const full = this.currentSrc || this.src;
      if (full.includes("/audio/tts/")) {
        const src = decodeURIComponent(full.split("/audio/tts/").pop());
        window.__log.push({ t: Math.round(performance.now()), k: "play", src });
        this.addEventListener("ended", () => window.__log.push({ t: Math.round(performance.now()), k: "ended", src }), { once: true });
      }
      return play.apply(this, a);
    };
  }, raw);
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /작전 계속/ }).first().click({ timeout: 60000 });
  await page.waitForSelector("main.event-screen", { timeout: 30000 });
  // the scene is over when no recording has been running for 6 s
  const end = Date.now() + 180000; let quiet = 0;
  while (Date.now() < end && quiet < 6) {
    await page.waitForTimeout(1000);
    const busy = await page.evaluate(() => { const l = window.__log; return l.length ? l[l.length - 1].k === "play" : performance.now() < 15000; });
    quiet = busy ? 0 : quiet + 1;
  }
  const state = await page.evaluate(() => ({
    log: window.__log,
    text: [...document.querySelectorAll(".event-copy .scene-block p")].filter((p) => p.closest(".scene-block").style.display !== "none").map((p) => p.textContent.trim()),
    hiddenBlocks: [...document.querySelectorAll(".event-copy .scene-block")].filter((e) => e.style.display === "none").length,
    cards: document.querySelectorAll(".novel-choice-card:not(:disabled), .choice-card:not(:disabled), .single-path-continue").length,
  }));
  const visible = event.text.scene_blocks.flatMap((b) => b.lines.map((line, i) => ({ line: line.trim(), cue: cues.find((c) => c.eventId === event.event_id && c.blockId === b.block_id && (c.lineIndex ?? 0) === i) }))).filter((l) => state.text.some((t) => t.includes(l.line)));
  const want = visible.filter((l) => l.cue).map((l) => bare(l.cue.runtimePath.split("/audio/tts/").pop()));
  // one element's play() can be called twice for one start; a start straight after the same file is the same line
  const played = state.log.filter((l) => l.k === "play").map((l) => bare(l.src)).filter((s, i, a) => s !== a[i - 1]);
  const ended = state.log.filter((l) => l.k === "ended").map((l) => bare(l.src)).filter((s, i, a) => s !== a[i - 1]);
  const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
  const row = { event: event.event_id, wanted: want.length, played: played.length, ended: ended.length, order: same(played, want), complete: same(ended, want), freshShown: fresh.filter((l) => state.text.some((t) => t.includes(l.trim()))).length, hiddenBlocks: state.hiddenBlocks, cards: state.cards, errors, want, playedList: played, log: state.log, text: state.text };
  rows.push(row);
  console.log(row.event, `녹음 ${row.wanted} 재생 ${row.played} 끝남 ${row.ended} 순서 ${row.order} 끝까지 ${row.complete} 새 줄 ${row.freshShown} 숨은 블록 ${row.hiddenBlocks} 카드 ${row.cards} 오류 ${errors.length}`);
  await ctx.close();
}
const queue = [...jobs];
await Promise.all(Array.from({ length: Number(parallel) }, async () => { while (queue.length) await one(queue.shift()); }));
await browser.close();
fs.writeFileSync(out, JSON.stringify(rows, null, 1));
const ok = rows.filter((r) => r.order && r.complete && r.freshShown > 0 && r.hiddenBlocks === 0 && r.cards > 0 && !r.errors.length).length;
console.log(`장면 ${rows.length} · 이상 없음 ${ok}`);
process.exit(ok === rows.length ? 0 : 1);
