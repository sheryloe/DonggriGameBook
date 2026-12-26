// r290: opens every scene of r286_returning_scenes.json once per returning block (the flags of that block set, the other blocks' flags cleared) and writes where the first choice card stands once the text is done.
// Run it before and after a change with the same arguments and compare the two files.
// Usage: node first_card_r290.mjs <url> <trail folder with *.save.json> <out.json> [w=320] [h=640] [large=1] [shots=<folder>] [only=<text in the event id>]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, trail, out, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((entry) => entry.split("=")));
const W = Number(opt.w ?? 320), H = Number(opt.h ?? 640);
const KEY = "donggri-part1-survival-save-v1";
const { scenes } = JSON.parse(fs.readFileSync(new URL("../content/r286_returning_scenes.json", import.meta.url), "utf8"));
const saves = fs.readdirSync(trail).filter((f) => f.endsWith(".save.json")).sort().map((f) => JSON.parse(fs.readFileSync(path.join(trail, f), "utf8")));
if (opt.shots) fs.mkdirSync(opt.shots, { recursive: true });
const jobs = [];
for (const scene of scenes) {
  if (opt.only && !scene.event_id.includes(opt.only)) continue;
  const chapter = scene.chapter.toUpperCase();
  const base = saves.filter((s) => s.state.currentChapterId === chapter && s.state.currentScreenId === "EVENT").pop();
  const event = JSON.parse(fs.readFileSync(`private/content/data/chapters/${scene.chapter}.json`, "utf8")).events.find((e) => e.event_id === scene.event_id);
  const named = [...new Set(scene.blocks.flatMap((b) => b.conditions).map((c) => c.replace(/^!?flag:/u, "")))];
  for (const block of scene.blocks) {
    const s = structuredClone(base);
    for (const flag of named) s.state.flags[flag] = false;
    for (const c of block.conditions) s.state.flags[c.replace(/^!?flag:/u, "")] = !c.startsWith("!");
    Object.assign(s.state, { currentEventId: event.event_id, currentNodeId: event.node_id, currentScreenId: "EVENT", pendingDeadlineEvent: null, battleState: null, failureState: null, interruptedFightEventId: null, interruptedFightProgress: null });
    s.state.completedEvents = s.state.completedEvents.filter((id) => id !== event.event_id);
    jobs.push({ event: event.event_id, block: block.block_id, line: block.lines[0], raw: JSON.stringify(s) });
  }
}
const browser = await chromium.launch({ args: ["--mute-audio"] });
const rows = [];
async function one(job) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: "reduce" }); const page = await ctx.newPage();
  const row = { event: job.event, block: job.block, errors: [] };
  page.on("pageerror", (e) => row.errors.push(String(e.message).slice(0, 160)));
  await page.addInitScript(({ raw, key, large }) => {
    if (sessionStorage.getItem("__c")) return; sessionStorage.setItem("__c", "1"); localStorage.setItem(key, raw);
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: large ? "large" : "normal", browserTts: false, screenShake: false, highContrast: false, autoAdvance: false, narrationVoice: true }));
  }, { raw: job.raw, key: KEY, large: opt.large === "1" });
  try {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /작전 계속/ }).first().click({ timeout: 60000 });
    await page.waitForSelector(`main.event-screen[data-event-id="${job.event}"] .novel-choice-card`, { timeout: 60000 });
    let last = null;
    for (let i = 0; i < 20; i += 1) {
      await page.waitForTimeout(500);
      const now = await page.evaluate((line) => {
        const card = document.querySelector(".event-screen .novel-choice-card"); const top = (e) => Math.round(e.getBoundingClientRect().top + scrollY); const box = (e) => (e ? { top: top(e), h: Math.round(e.getBoundingClientRect().height) } : null);
        return { card: top(card), typing: Boolean(document.querySelector(".event-reveal-skip")), docH: document.documentElement.scrollHeight, overX: document.documentElement.scrollWidth - innerWidth, shown: document.body.innerText.includes(line), chars: (document.querySelector(".event-copy .scene-stack")?.innerText ?? "").length,
          strip: box(document.querySelector(".event-art-strip")), title: box(document.querySelector(".event-title")), stack: box(document.querySelector(".event-copy .scene-stack")), route: box(document.querySelector(".route-summary-receipt")), band: box(document.querySelector("[data-event-inline-band]")), rail: box(document.querySelector(".novel-choice-rail")),
          above: (() => { const list = []; for (let e = card; e && e !== document.body; e = e.parentElement) for (let p = e.previousElementSibling; p; p = p.previousElementSibling) { const r = p.getBoundingClientRect(); if (r.height > 0 && getComputedStyle(p).position !== "absolute" && getComputedStyle(p).position !== "fixed") list.push([String(p.className).slice(0, 40), top(p), Math.round(r.height)]); } return list.sort((a, b) => a[1] - b[1]); })() };
      }, job.line);
      const same = last && !now.typing && last.card === now.card && last.docH === now.docH; last = now; if (same) break;
    }
    Object.assign(row, last);
    if (opt.shots) await page.screenshot({ path: path.join(opt.shots, `${job.block}_${W}${opt.large === "1" ? "L" : ""}.png`), fullPage: true });
  } catch (e) { row.error = String(e.message).split("\n")[0]; }
  rows.push(row); await ctx.close();
}
await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await one(jobs.shift()); }));
await browser.close();
rows.sort((a, b) => a.block.localeCompare(b.block));
fs.writeFileSync(out, JSON.stringify(rows, null, 1));
for (const r of rows) console.log(r.block, r.error ?? `card ${r.card} shown ${r.shown} strip ${r.strip?.h ?? "-"} stack ${r.stack?.h} route ${r.route?.h ?? "-"} band ${r.band?.h ?? "-"} overX ${r.overX} err ${r.errors.length}`);
