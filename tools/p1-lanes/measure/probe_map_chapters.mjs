// Loads each chapter-entry save from a driver run and, when it lands on the map (or after taking the first node), reports canvas height,
// document height, node-card heights, lock-sentence clamp state and card overlaps. Usage: node probe_map_chapters.mjs <savesDir> <w> <h> [base]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [dir, w, h, base = "http://localhost:5173/"] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5]];
const KEY = "donggri-part1-survival-save-v1";
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rows = [];
for (const ch of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const f = `${dir}/save_${ch}.json`;
  if (!fs.existsSync(f)) continue;
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v }) => { localStorage.setItem(k, v); }, { k: KEY, v: fs.readFileSync(f, "utf8") });
  await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
  const screen = async () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
  let s = await screen();
  for (let i = 0; i < 12 && !(s === "CHAPTER_MAP" && await page.locator(".map-canvas .map-node").count()); i++) {
    const b = page.getByRole("button", { name: /작전 계속|작전 지역 진입|알겠습니다|기록선에 진입|건너뛰기/ }).first();
    if (await b.count()) await b.click().catch(() => {});
    await sleep(900); s = await screen();
  }
  for (let i = 0; i < 40 && !(await page.locator(".map-canvas .map-node").count()); i++) await sleep(500);
  await sleep(1500);
  const r = await page.evaluate(() => {
    const nodes = [...document.querySelectorAll(".map-canvas .map-node")].map((n) => { const b = n.getBoundingClientRect(); const why = n.querySelector(".map-node-key-why"); return { id: n.dataset.mapNodeId, x: b.x, y: b.y + scrollY, w: b.width, h: b.height, why: why ? { h: Math.round(why.clientHeight), full: why.scrollHeight, cut: why.scrollHeight > why.clientHeight + 1, text: why.textContent.trim().slice(0, 40) } : null }; });
    let overlaps = 0;
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const a = nodes[i], b = nodes[j]; if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 2 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 2) overlaps++; }
    return { nodes: nodes.length, overlaps, canvasH: Math.round(document.querySelector(".map-canvas")?.getBoundingClientRect().height ?? 0), docH: document.documentElement.scrollHeight, cardHs: nodes.map((n) => Math.round(n.h)), cut: nodes.filter((n) => n.why?.cut).map((n) => n.id), whyN: nodes.filter((n) => n.why).length };
  });
  rows.push({ ch, screen: s, ...r });
  if (process.argv[6]) await page.screenshot({ path: `${process.argv[6]}_${ch}.png`, fullPage: true });
  await ctx.close();
}
for (const r of rows) console.log(JSON.stringify(r));
await browser.close();
