// r280: how tall the choice cards of a scene are and how many stand whole in one window (list scrolled to the top of the window).
// Usage: node tools/p1-lanes/measure/choice_cards_r280.mjs <url> <outDir> [record=90] [event=<id>] [sizes=320,390,1280] [fonts=normal,large] [goal=<endingId>]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, outDir, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((entry) => entry.split("=")));
fs.mkdirSync(outDir, { recursive: true });
const TRAIL = "F:/temp/p1-r275/impl/run_last390/trail";
const files = fs.readdirSync(TRAIL).filter((name) => name.endsWith(".save.json"));
const save = JSON.parse(fs.readFileSync(`${TRAIL}/${files.find((name) => Number(name.slice(0, 4)) === Number(opt.record ?? 90))}`, "utf8"));
if (opt.event) Object.assign(save.state, { currentScreenId: "EVENT", currentEventId: opt.event });
const browser = await chromium.launch({ headless: true });
for (const w of (opt.sizes ?? "320,390,1280").split(",").map(Number)) for (const font of (opt.fonts ?? "normal,large").split(",")) {
  const h = w > 1000 ? 800 : w <= 320 ? 640 : 844;
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" })).newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
  await page.addInitScript(({ raw, font, goal }) => {
    localStorage.setItem("donggri-part1-survival-save-v1", raw); localStorage.setItem("donggri-part1-run-started-v1", "1790000000000");
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: font, browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false }));
    if (goal) localStorage.setItem("donggri-part1-route-goal-v1", JSON.stringify({ run: "1790000000000", id: goal }));
  }, { raw: JSON.stringify(save), font, goal: opt.goal ?? null });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "작전 계속" }).click({ timeout: 45000 });
  await page.waitForTimeout(1200);
  for (let i = 0; i < 12; i += 1) { const skip = page.locator(".event-reveal-skip").first(); if (!(await skip.count()) || !(await skip.isVisible().catch(() => false))) break; await skip.click({ timeout: 2000 }).catch(() => undefined); await page.waitForTimeout(300); }
  await page.waitForTimeout(600);
  await page.evaluate(() => { const list = document.querySelector(".choice-list"); const top = document.querySelector(".hud, .part1-hud, header")?.getBoundingClientRect().bottom ?? 0; window.scrollBy(0, list.getBoundingClientRect().top - Math.max(64, Math.min(120, top)) - 6); });
  await page.waitForTimeout(900);
  const row = await page.evaluate(() => {
    const cards = [...document.querySelectorAll(".choice-list .choice-card")];
    return { heights: cards.map((card) => Math.round(card.getBoundingClientRect().height)), whole: cards.filter((card) => { const r = card.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }).length, text: cards.map((card) => card.innerText.replace(/\s+/g, " ")), more: [...document.querySelectorAll(".choice-chip-more")].map((el) => { const r = el.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}`; }), overflow: document.scrollingElement.scrollWidth - innerWidth };
  });
  await page.screenshot({ path: `${outDir}/cards_${opt.event ?? opt.record ?? 90}_${w}_${font}.png` });
  console.log(`${w} ${font} | heights ${row.heights.join("·")} sum ${row.heights.reduce((a, b) => a + b, 0)} | whole ${row.whole}/${row.heights.length} | more ${row.more.join(" ")} | overflow ${row.overflow} | errors ${errors.length}`);
  if (w === 390 && font === "normal") row.text.forEach((text) => console.log(`   ${text}`));
  await page.context().close();
}
await browser.close();
