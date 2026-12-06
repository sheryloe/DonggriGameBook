// r182: CH01 entry save -> click through the first scenes until the map shows, then print each node's thumbnail src (distinct count). Usage: node probe_ch01_thumbs_r182.mjs <save_CH01.json> <w> <h> <url>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [file, w, h, base] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: w, height: h } });
const page = await ctx.newPage();
await page.addInitScript(({ k, v }) => { localStorage.setItem(k, v); }, { k: "donggri-part1-survival-save-v1", v: fs.readFileSync(file, "utf8") });
await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
for (let i = 0; i < 6 && !(await page.locator("button[data-map-node-id]").count()); i++) {
  const b = page.getByRole("button", { name: /작전 계속|작전 지역 진입|알겠습니다|기록선에 진입|건너뛰기|계속|다음/ }).first();
  if (await b.count()) await b.click({ force: true, timeout: 1500 }).catch(() => {});
  await sleep(700);
  const card = page.locator(".choice-card.is-available").first();
  if (!(await page.locator("button[data-map-node-id]").count()) && await card.count()) { await card.click({ force: true, timeout: 1500 }).catch(() => {}); await sleep(900); }
}
if (!(await page.locator("button[data-map-node-id]").count())) { await page.evaluate(() => window.__part1Store?.getState().setScreen("CHAPTER_MAP")); await sleep(3000); }
await sleep(2500);
const rows = await page.evaluate(() => [...document.querySelectorAll("button[data-map-node-id]")].map((n) => ({ id: n.dataset.mapNodeId, src: n.querySelector("img.map-node-thumb")?.currentSrc ?? null, locked: n.disabled })));
for (const r of rows) console.log(r.id, r.locked ? "L" : "-", (r.src ?? "none").split("/").pop());
console.log("distinct", new Set(rows.map((r) => r.src)).size, "of", rows.length);
await browser.close();
