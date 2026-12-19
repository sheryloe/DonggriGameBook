// r182: per chapter save, opens the map and prints every locked-key sentence (.map-node-key-why) with its rendered line count, plus lock-card heights.
// Usage: node probe_lock_lines_r182.mjs <savesDir> <w> <h> <url>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [dir, w, h, base] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const out = [];
for (const ch of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const f = `${dir}/save_${ch}.json`; if (!fs.existsSync(f)) continue;
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v }) => { localStorage.setItem(k, v); }, { k: "donggri-part1-survival-save-v1", v: fs.readFileSync(f, "utf8") });
  await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
  for (let i = 0; i < 12 && !(await page.locator("button[data-map-node-id]").count()); i++) {
    const b = page.getByRole("button", { name: /작전 계속|작전 지역 진입|알겠습니다|기록선에 진입|건너뛰기/ }).first();
    if (await b.count()) await b.click().catch(() => {});
    await sleep(900);
    const card = page.locator(".choice-card.is-available").first();
    if (!(await page.locator("button[data-map-node-id]").count()) && await card.count()) { await card.click({ force: true }).catch(() => {}); await sleep(1500); }
  }
  await sleep(2000);
  const rows = await page.evaluate(() => [...document.querySelectorAll("button[data-map-node-id] .map-node-key-why")].map((el) => {
    const cs = getComputedStyle(el); const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
    const full = el.scrollHeight; const shown = el.clientHeight;
    return { node: el.closest("button").dataset.mapNodeId, text: el.textContent, linesShown: Math.round(shown / lh), linesFull: Math.round(full / lh), cardH: Math.round(el.closest("button").getBoundingClientRect().height), fontPx: parseFloat(cs.fontSize) };
  }));
  const maps = await page.evaluate(() => ({ docH: document.documentElement.scrollHeight, canvasH: Math.round(document.querySelector(".map-canvas")?.getBoundingClientRect().height ?? 0) }));
  out.push({ ch, ...maps, keyWhy: rows });
  await ctx.close();
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
