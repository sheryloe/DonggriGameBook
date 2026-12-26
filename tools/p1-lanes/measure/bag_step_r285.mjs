// r285: at 80% or more with no rest in reach, the map button opens the bag once per place; the item is used; the next press goes on. Also: without a medicine, and below 80%, the bag is never named.
// Usage: node bag_step_r285.mjs <url> <outDir> <trailDir>
import fs from "node:fs";
import path from "node:path";
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const [url, out, trail] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const saves = fs.readdirSync(trail).filter((f) => /_CHAPTER_MAP_CH0[1-5]\.save\.json$/.test(f)).sort();
const browser = await chromium.launch({ headless: true });
let bad = 0; const seen = { bag: 0, rest: 0, other: 0 };
const say = (ok, text) => { if (!ok) bad += 1; console.log(`${ok ? "ok  " : "FAIL"} ${text}`); };
const open = async (file, stats, itemId, size = [390, 844]) => {
  const save = JSON.parse(fs.readFileSync(path.join(trail, file), "utf8")); Object.assign(save.state.stats, stats);
  save.state.inventory = itemId ? [{ item_id: itemId, quantity: 2 }] : [];
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, reducedMotion: "reduce" }); const page = await ctx.newPage(); page.errors = [];
  page.on("pageerror", (e) => page.errors.push(String(e.message))); page.on("console", (m) => { if (m.type() === "error") page.errors.push(m.text()); });
  await page.addInitScript((raw) => { if (!sessionStorage.getItem("k")) { sessionStorage.setItem("k", "1"); localStorage.setItem("donggri-part1-survival-save-v1", raw); } }, JSON.stringify(save));
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /작전 계속/ }).first().click({ timeout: 45000 }).catch(() => undefined); await page.waitForTimeout(1600);
  return { page, ctx };
};
const look = (page) => page.evaluate(() => { const b = [...document.querySelectorAll("[data-map-do-next]")].find((e) => e.checkVisibility()); const s = JSON.parse(localStorage.getItem("donggri-part1-survival-save-v1")).state; return { kind: b?.dataset.mapDoNext ?? null, text: (b?.innerText ?? "").replace(/\s+/g, " "), box: (document.querySelector(".map-primary-action")?.textContent ?? "").slice(0, 120), warn: document.querySelector("[data-map-recovery-warning]")?.textContent ?? "", bag: Boolean(document.querySelector("#inventory-title")), injury: s.stats.injury, infection: s.stats.infection, node: s.currentNodeId }; });
const med = "itm_bandage";
console.log("item", med);
let shot = 0;
for (const file of saves) {
  const { page, ctx } = await open(file, { injury: 91 }, med); const a = await look(page);
  seen[a.kind === "bag" ? "bag" : a.kind === "rest" ? "rest" : "other"] += 1;
  if (a.kind === "bag") {
    if (shot < 2) await page.screenshot({ path: path.join(out, `bag_${file.slice(0, 4)}_390.png`) });
    const button = page.locator("[data-map-do-next]:visible").first(); await button.click(); await page.waitForTimeout(500); const b = await look(page);
    if (shot < 1) await page.screenshot({ path: path.join(out, `bag_${file.slice(0, 4)}_open_390.png`) }); shot += 1;
    await page.locator(".inventory-item-card button:not([disabled])").filter({ hasText: /사용 · .*부상/ }).first().click(); await page.waitForTimeout(300);
    await page.locator('[role="dialog"] .close-btn').click(); await page.waitForTimeout(500); const c = await look(page);
    say(b.bag && c.injury < a.injury && c.kind !== "bag" && !a.warn && !page.errors.length, `${file.slice(0, 22)} ${a.node} 「${a.text}」 -> ${c.injury}% 「${c.text}」`);
  } else if (a.kind === "other" || !a.kind) say(false, `${file} no button`);
  await ctx.close();
}
const pick = saves.find((f) => /CH03/.test(f));
for (const [name, stats, item] of [["no medicine", { injury: 91 }, null], ["79%", { injury: 79 }, med]]) { const { page, ctx } = await open(pick, stats, item); const a = await look(page); say(a.kind !== "bag", `${name}: 「${a.text}」`); await ctx.close(); }
console.log(JSON.stringify(seen)); await browser.close();
if (!seen.bag) bad += 1;
console.log(bad ? "bag_step_r285 FAIL" : "bag_step_r285 PASS"); process.exit(bad ? 1 : 0);
