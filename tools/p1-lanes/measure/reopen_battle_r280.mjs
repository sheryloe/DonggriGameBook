// r280: the first fight is won, its settlement is on screen, the page is closed and opened again. What does the reopened page show, and is anything paid or charged twice?
// Two pages play the same record: A reads the settlement and goes on; B closes at the settlement, resumes, and goes on. The records after the fight must hold the same items, numbers and finished scenes.
// Usage: node tools/p1-lanes/measure/reopen_battle_r280.mjs <url> <outDir> [runs=3]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const [url, outDir, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((entry) => entry.split("=")));
const runs = Number(opt.runs ?? 3);
fs.mkdirSync(outDir, { recursive: true });
const TRAIL = "F:/temp/p1-r275/impl/run_last390/trail";
const files = fs.readdirSync(TRAIL).filter((name) => name.endsWith(".save.json"));
const raw = fs.readFileSync(`${TRAIL}/${files.find((name) => Number(name.slice(0, 4)) === Number(opt.record ?? 10))}`, "utf8");
const KEY = "donggri-part1-survival-save-v1";
const browser = await chromium.launch({ headless: true });

async function open(storage) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce", storageState: storage });
  const page = await ctx.newPage();
  page.errors = [];
  page.on("console", (m) => { if (m.type() === "error") page.errors.push(m.text().slice(0, 160)); });
  page.on("pageerror", (e) => page.errors.push(String(e.message).slice(0, 160)));
  if (!storage) await page.addInitScript(({ raw, KEY, auto }) => {
    if (sessionStorage.getItem("__r")) return; sessionStorage.setItem("__r", "1");
    localStorage.setItem(KEY, raw); localStorage.setItem("donggri-part1-run-started-v1", "1790000000000");
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: auto, narrationVoice: false }));
  }, { raw, KEY, auto: opt.auto === "1" });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: "작전 계속" }).click({ timeout: 45000 });
  return page;
}
const look = (page) => page.evaluate(() => ({ screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), cards: document.querySelectorAll(".bp-card").length, settled: document.querySelector("[data-part1-encounter-settlement]")?.getAttribute("data-part1-encounter-settlement") ?? null, pressure: window.__part1Store?.getState().battleState?.threatPressure ?? null }));
const record = (page) => page.evaluate(() => { const s = window.__part1Store.getState(); const { stats, inventory, completedEvents, elapsedHours, flags, combatRewardSequence, lastChoiceSequence } = s; return { stats, inventory: inventory.map((e) => `${e.item_id}x${e.quantity}`).sort(), completedEvents, elapsedHours, flags: Object.keys(flags).filter((k) => flags[k]).sort(), combatRewardSequence, lastChoiceSequence, screen: s.currentScreenId, event: s.currentEventId }; });
async function win(page) {
  await page.waitForTimeout(1200);
  for (let i = 0; i < 12; i += 1) { const skip = page.locator(".event-reveal-skip").first(); if (!(await skip.count()) || !(await skip.isVisible().catch(() => false))) break; await skip.click({ timeout: 2000 }).catch(() => undefined); await page.waitForTimeout(400); }
  await page.waitForTimeout(700);
  await page.evaluate(() => { const list = [...document.querySelectorAll(".choice-card")].filter((e) => !e.disabled && !e.classList.contains("is-unavailable")); (list.find((e) => e.dataset.resolutionMode !== "bypass") ?? list[0])?.click(); });
  await page.waitForSelector(".bp-card", { timeout: 15000 });
  await page.waitForTimeout(1200);
  // Fixed dice: every card lands, no fatal roll, so both pages fight the same fight.
  await page.evaluate(() => { let n = 0; const roll = Math.random; window.__roll = roll; Math.random = () => { n += 1; return n % 3 === 0 ? 0.999 : 0.01; }; });
  for (let round = 0; round < 14; round += 1) {
    if (await page.locator("[data-part1-encounter-settlement]").count()) break;
    await page.evaluate(() => [...document.querySelectorAll(".bp-card")].find((e) => !e.disabled)?.click());
    await page.waitForTimeout(700);
  }
  await page.waitForSelector("[data-part1-encounter-settlement]", { timeout: 8000 });
  await page.evaluate(() => { Math.random = window.__roll; });
  await page.waitForTimeout(400);
}
const next = async (page) => { await page.evaluate(() => (document.querySelector("[data-part1-settlement-next]") ?? document.querySelector("[data-part1-encounter-settlement]"))?.click()); await page.waitForTimeout(1500); };

let bad = 0;
const rows = [];
for (let index = 0; index < runs; index += 1) {
  const page = await open(null);
  await win(page);
  await page.waitForFunction((KEY) => JSON.parse(localStorage.getItem(KEY) ?? "{}").state?.interruptedFightEventId, KEY, { timeout: 8000 }).catch(() => undefined);
  const storage = await page.context().storageState();
  const saved = await page.evaluate((KEY) => { const s = JSON.parse(localStorage.getItem(KEY)).state; return { id: s.interruptedFightEventId, pressure: s.interruptedFightProgress?.threatPressure, stamina: s.stats.stamina }; }, KEY);
  const settlementText = (await page.locator("[data-part1-encounter-settlement]").innerText()).replace(/\s+/g, " ");
  if (index === 0) await page.screenshot({ path: path.join(outDir, "A_settlement.png") });
  await next(page);
  const straight = await record(page);
  const again = await open(storage);
  const seen = [];
  for (let i = 0; i < 12; i += 1) { seen.push(await look(again)); if (i === 0) await again.screenshot({ path: path.join(outDir, `B_reopened_${index}.png`) }); await again.waitForTimeout(150); }
  await again.screenshot({ path: path.join(outDir, `B_after_${index}.png`) });
  const reopenedText = (await again.locator("[data-part1-encounter-settlement]").count()) ? (await again.locator("[data-part1-encounter-settlement]").innerText()).replace(/\s+/g, " ") : null;
  if (reopenedText !== null) await next(again); else await again.waitForTimeout(2500);
  const resumed = await record(again);
  const cardsShown = seen.some((row) => row.screen === "BATTLE" && row.cards > 0 && !row.settled);
  const same = JSON.stringify(straight) === JSON.stringify(resumed);
  if (cardsShown || !same || page.errors.length || again.errors.length) bad += 1;
  rows.push({ saved, seen, settlementText, reopenedText, cardsShown, same, straight, resumed, errors: [...page.errors, ...again.errors] });
  console.log(`run ${index} saved ${JSON.stringify(saved)} | reopened: ${seen.map((row) => `${row.screen}:${row.cards}${row.settled ? ":" + row.settled : ""}`).join(" ")} | cards at 0% ${cardsShown} | same record ${same}`);
  if (!same) for (const key of Object.keys(straight)) if (JSON.stringify(straight[key]) !== JSON.stringify(resumed[key])) console.log(`   ${key}: ${JSON.stringify(straight[key]).slice(0, 400)}\n   -> ${JSON.stringify(resumed[key]).slice(0, 400)}`);
  await page.context().close(); await again.context().close();
}
fs.writeFileSync(path.join(outDir, "reopen.json"), JSON.stringify(rows, null, 1));
console.log(bad === 0 ? `reopen_battle_r280 PASS ${runs}/${runs}` : `reopen_battle_r280 FAIL ${bad}/${runs}`);
await browser.close();
process.exit(bad === 0 ? 0 : 1);
