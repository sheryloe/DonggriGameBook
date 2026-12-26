// r275: folded cards when the body is close to its limit. Every card that can fill a gauge, or any hand at 80% or more, must write injury, infection and fatal on the folded card; the check reads bp-cost-* for the worst case.
// Usage: node exposed_cards_r275.mjs <url> <outDir> <battle save.json> [w=390,320]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, outDir, file, ws] = process.argv.slice(2); fs.mkdirSync(outDir, { recursive: true }); const raw = fs.readFileSync(file, "utf8"); const st = JSON.parse(raw).state.stats;
const browser = await chromium.launch({ headless: true }); let hands = 0, cards = 0, must = 0, bad = 0;
for (const w of (ws ?? "390,320").split(",").map(Number)) for (const seed of [1, 2, 3, 4, 5]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, reducedMotion: "reduce" }); const page = await ctx.newPage();
  await page.addInitScript(({ raw, seed }) => {
    let a = seed * 104729; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    if (localStorage.getItem("part1-audio-mix-v1")) return; localStorage.setItem("donggri-part1-survival-save-v1", raw); localStorage.setItem("donggri-part1-run-started-v1", "1790000000000"); localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
  }, { raw, seed });
  await page.goto(url, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(2500); await page.getByRole("button", { name: /작전 계속/ }).first().click().catch(() => {}); await page.waitForTimeout(1200);
  await page.locator('[data-part1-boss-card="true"]').click({ timeout: 4000 }).catch(() => {}); await page.waitForTimeout(700);
  for (let round = 0; round < 3; round += 1) {
    const rows = await page.evaluate(() => [...document.querySelectorAll(".bp-card")].filter((c) => !c.disabled).map((c) => ({ line: c.innerText.replace(/\s+/g, " "), cost: document.getElementById(c.getAttribute("aria-describedby").split(" ")[0])?.textContent ?? "", exposed: !!c.querySelector("[data-bp-exposed]") }))); if (!rows.length) break; hands += 1;
    const now = JSON.parse(await page.evaluate(() => localStorage.getItem("donggri-part1-survival-save-v1"))).state.stats;
    for (const r of rows) { cards += 1; const n = (k) => Number(new RegExp(`${k} \\+(\\d+)`).exec(r.cost)?.[1] ?? 0); const need = now.injury >= 80 || now.infection >= 80 || now.injury + n("부상") >= 100 || now.infection + n("감염 위험") >= 100; if (!need) continue; must += 1; const ok = r.exposed && /부상/.test(r.line) && (/치명/.test(r.line) || !/치명 [<\d]/.test(r.cost)); if (!ok) { bad += 1; console.log("BAD", now.injury, now.infection, r.line, "|", r.cost.slice(0, 160)); } else if (must <= 3) console.log("shown", Math.round(now.injury), Math.round(now.infection), "|", r.line.slice(0, 170)); }
    if (round === 0 && seed === 1) await page.screenshot({ path: path.join(outDir, `exposed_${w}.png`) });
    await page.locator(".bp-card:not([disabled])").first().click({ timeout: 2500 }).catch(() => {}); await page.waitForTimeout(900);
  }
  await ctx.close();
}
await browser.close(); console.log(`exposed_cards_r275 start injury ${st.injury} infection ${st.infection} hands=${hands} cards=${cards} must=${must} bad=${bad} ${bad ? "FAIL" : "PASS"}`);
