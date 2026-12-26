// r278: with a path aimed at, opens every fork of a chapter on the real screen (record = the start of that chapter in the r275 run) and counts the cards that print a 「가까워짐 · 멀어짐」 line.
// Usage: node goal_lines_dom_r278.mjs <url> <out.json> [goal=<endingId>]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, out, ...rest] = process.argv.slice(2);
const goals = (Object.fromEntries(rest.map((entry) => entry.split("="))).goal ?? "P1_END_MIRROR_WITNESS,P1_END_SIGNAL_KEEPERS,P1_END_SMUGGLER_TIDE,P1_END_CONTROLLED_PASSAGE,P1_END_ASHEN_ESCAPE").split(",");
const TRAIL = "F:/temp/p1-r275/impl/run_last390/trail";
const files = fs.readdirSync(TRAIL).filter((name) => name.endsWith(".save.json"));
const starts = { CH02: 50, CH03: 90, CH04: 127, CH05: 172 };
const browser = await chromium.launch({ headless: true });
const table = [];
for (const goal of goals) for (const [chapter, index] of Object.entries(starts)) {
  const raw = fs.readFileSync(`${TRAIL}/${files.find((name) => Number(name.slice(0, 4)) === index)}`, "utf8");
  const events = JSON.parse(fs.readFileSync(`private/content/data/chapters/${chapter.toLowerCase()}.json`, "utf8")).events.filter((event) => (event.choices ?? []).length > 1 && String(event.event_type).toLowerCase() !== "outcome");
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.addInitScript(({ raw, goal }) => {
    localStorage.setItem("donggri-part1-survival-save-v1", raw);
    localStorage.setItem("donggri-part1-run-started-v1", "1790000000000");
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false }));
    localStorage.setItem("donggri-part1-route-goal-v1", JSON.stringify({ run: "1790000000000", id: goal }));
  }, { raw, goal });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.__part1Store), null, { timeout: 60000 });
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "작전 계속" }).click({ timeout: 20000 }).catch(() => undefined);
  await page.waitForTimeout(700);
  let lines = 0; const shown = [];
  for (const event of events) {
    const found = await page.evaluate(async (id) => {
      window.__part1Store.setState({ currentEventId: id, currentScreenId: "EVENT", pendingTravel: null });
      for (let i = 0; i < 24; i += 1) {
        await new Promise((done) => setTimeout(done, 60));
        document.querySelector(".event-reveal-skip")?.click();
        if (document.querySelector("[data-choice-ending-shift]")) break;
      }
      return [...document.querySelectorAll("[data-choice-ending-shift]")].map((el) => el.textContent);
    }, event.event_id);
    if (found.length) { lines += 1; shown.push({ event: event.event_id, found }); }
  }
  const last = await page.evaluate(() => window.__part1Store.getState().currentChapterId);
  table.push({ goal, chapter, record: last, forks: events.length, lines, shown });
  console.log(goal, chapter, last, "갈림길", events.length, "줄 있음", lines);
  await ctx.close();
}
await browser.close();
fs.writeFileSync(out, JSON.stringify(table, null, 1));
