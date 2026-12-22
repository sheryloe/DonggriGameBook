// r270: old records open in the running app, and the aimed path follows its own record: it survives a reload, an imported record or a new game empties it, and the game still runs with localStorage writes refused.
// Usage: node tools/p1-lanes/measure/resume_r270.mjs <url> <outDir> <label=save.json> ...
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const [url, outDir, ...list] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const saves = list.map((entry) => { const at = entry.indexOf("="); return { label: entry.slice(0, at), file: entry.slice(at + 1) }; });
const SAVE = "donggri-part1-survival-save-v1", GOAL = "donggri-part1-route-goal-v1";
const browser = await chromium.launch({ headless: true });
let bad = 0;
const say = (ok, text) => { if (!ok) bad += 1; console.log(`${ok ? "ok  " : "FAIL"} ${text}`); };

async function open(raw, init) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
  if (init) await page.addInitScript(init);
  await page.addInitScript(({ key, value }) => { try { if (value && !sessionStorage.getItem("__seeded")) { sessionStorage.setItem("__seeded", "1"); localStorage.setItem(key, value); } } catch { /* refused */ } }, { key: SAVE, value: raw });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  return { ctx, page, errors };
}
const screenOf = (page) => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null);
async function resume(page) {
  const button = page.getByRole("button", { name: /작전 계속/u }).first();
  if (await button.count()) await button.click();
  await page.waitForTimeout(1800);
}
const goalOf = (page) => page.evaluate((key) => { try { return JSON.parse(localStorage.getItem(key) ?? "null")?.id ?? null; } catch { return null; } }, GOAL);
const drawnGoal = (page) => page.evaluate(() => document.querySelector("[data-part1-route-goal]")?.getAttribute("data-part1-route-goal") ?? null);

for (const { label, file } of saves) {
  const raw = fs.readFileSync(file, "utf8");
  const { ctx, page, errors } = await open(raw);
  await resume(page);
  const screen = await screenOf(page);
  const text = await page.evaluate(() => (document.querySelector("h1")?.textContent ?? "").trim());
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await page.screenshot({ path: path.join(outDir, `resume_${label}.png`) });
  say(Boolean(screen) && errors.length === 0 && wide <= 0, `${label}: ${screen} 「${text}」 overflow ${wide} errors ${errors.length}${errors[0] ? ` ${errors[0]}` : ""} goal ${await goalOf(page)}`);
  await ctx.close();
}

// the aimed path with its record, picked by keyboard
const last = saves.find((entry) => /map|CH03/u.test(entry.label)) ?? saves[0];
const asMap = JSON.parse(fs.readFileSync(last.file, "utf8"));
Object.assign(asMap.state, { currentScreenId: "CHAPTER_MAP", currentEventId: null, pendingTravel: null });
{
  const { ctx, page, errors } = await open(JSON.stringify(asMap));
  await resume(page);
  await page.locator(".route-goal__fold > summary").first().focus();
  await page.keyboard.press("Enter");
  await page.locator('[data-goal-option="none"] input').focus();
  await page.keyboard.press("ArrowDown");
  const picked = await goalOf(page);
  say(Boolean(picked) && (await drawnGoal(page)) === picked, `keyboard pick on the map: ${picked}`);
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(1500); await resume(page);
  say((await drawnGoal(page)) === picked, `after a reload: ${await drawnGoal(page)}`);
  await page.getByRole("button", { name: /^설정/u }).first().click(); await page.waitForTimeout(500);
  await page.locator('[data-part1-save-import-file="true"]').first().setInputFiles({ name: "other.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(asMap)) });
  await page.waitForTimeout(400);
  await page.locator('[data-part1-save-import-apply="true"]').first().click();
  await page.waitForTimeout(2500); await resume(page);
  say((await goalOf(page)) === null && (await drawnGoal(page)) === "none", `after importing another record: ${await goalOf(page)} / ${await drawnGoal(page)}`);
  say(errors.length === 0, `errors ${errors.length} ${errors[0] ?? ""}`);
  await ctx.close();
}
{
  // a new game from the title empties it
  const { ctx, page, errors } = await open(JSON.stringify(asMap));
  await resume(page);
  await page.locator(".route-goal__fold > summary").first().click();
  await page.locator('[data-goal-option="P1_END_SMUGGLER_TIDE"]').first().click();
  const before = await goalOf(page);
  await page.reload({ waitUntil: "load" }); await page.waitForTimeout(1500);
  await page.getByRole("button", { name: /처음부터 다시/u }).first().click(); await page.waitForTimeout(500);
  const again = page.getByRole("button", { name: /처음부터 다시|지우고/u }).last();
  if (await again.count()) await again.click();
  await page.waitForTimeout(1500);
  say(before === "P1_END_SMUGGLER_TIDE" && (await goalOf(page)) === null, `new game: ${before} -> ${await goalOf(page)} on ${await screenOf(page)} errors ${errors.length}`);
  await ctx.close();
}
{
  // only the new key is refused, then every write
  for (const [name, init] of [["the goal key refused", () => { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) { if (String(key).includes("route-goal")) throw new DOMException("refused", "QuotaExceededError"); return set.call(this, key, value); }; }]]) {
    const { ctx, page, errors } = await open(JSON.stringify(asMap), init);
    await resume(page);
    await page.locator(".route-goal__fold > summary").first().click();
    await page.locator('[data-goal-option="P1_END_SMUGGLER_TIDE"]').first().click();
    await page.waitForTimeout(300);
    say((await drawnGoal(page)) === "P1_END_SMUGGLER_TIDE", `${name}: drawn ${await drawnGoal(page)}, stored ${await goalOf(page)}, screen ${await screenOf(page)}, errors ${errors.length}`);
    await ctx.close();
  }
  const { ctx, page, errors } = await open(null, () => { Object.defineProperty(window, "localStorage", { get() { throw new DOMException("denied", "SecurityError"); } }); });
  await page.waitForTimeout(1500);
  const button = page.getByRole("button").first();
  say((await screenOf(page)) !== null || (await button.count()) > 0, `localStorage denied: screen ${await screenOf(page)}, buttons ${await page.getByRole("button").count()}, page errors ${errors.length} ${errors[0] ?? ""}`);
  await page.screenshot({ path: path.join(outDir, "denied.png") });
  await ctx.close();
}
await browser.close();
console.log(bad === 0 ? "resume_r270 PASS" : `resume_r270 FAIL ${bad}`);
