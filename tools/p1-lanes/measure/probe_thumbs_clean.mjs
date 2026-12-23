// (r163 rescore copy of probe_thumbs_pix.mjs: hides the sticky HUD and toasts before the element screenshots, because after the r163 map layout scrollIntoViewIfNeeded parked some nodes under the HUD and the shot caught the HUD instead.)
// Map node thumbnails as rendered: loads each chapter-entry save from a driver run (save_CH0N.json), opens the map, takes an element screenshot of every
// node's thumbnail frame and writes <outDir>/<chapter>/<nodeId>.png plus <outDir>/index.json ({chapter,nodeId,src,locked,w,h}). Pixel statistics are done by
// thumbs_stats.py (mean gray, locked mean, same-source pair correlation). Works on a deployed build (no DEV hooks).
// Usage: node probe_thumbs_pix.mjs <savesDir> <w> <h> <url> <outDir>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [dir, w, h, base, outDir] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5], process.argv[6]];
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const index = [];
for (const ch of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const f = `${dir}/save_${ch}.json`;
  if (!fs.existsSync(f)) continue;
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v }) => { localStorage.setItem(k, v); }, { k: KEY, v: fs.readFileSync(f, "utf8") });
  await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
  const screen = async () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
  for (let i = 0; i < 12 && !(await page.locator("button[data-map-node-id]").count()); i++) {
    const b = page.getByRole("button", { name: /작전 계속|작전 지역 진입|알겠습니다|기록선에 진입|건너뛰기/ }).first();
    if (await b.count()) await b.click().catch(() => {});
    await sleep(900);
    // first event of the chapter: take the first available choice so the map appears
    const card = page.locator(".choice-card.is-available").first();
    if (!(await page.locator("button[data-map-node-id]").count()) && (await screen()) === "EVENT" && await card.count()) { await card.click().catch(() => {}); await sleep(1500); }
  }
  for (let i = 0; i < 40 && !(await page.locator("button[data-map-node-id]").count()); i++) await sleep(500);
  await sleep(2500);
  await page.addStyleTag({ content: ".hud-container, .axis-shift-toast, .part1-save-toast, [class*=toast] { visibility: hidden !important; }" });
  fs.mkdirSync(`${outDir}/${ch}`, { recursive: true });
  const nodes = await page.evaluate(() => [...document.querySelectorAll("button[data-map-node-id]")].map((n, i) => {
    const img = n.querySelector("img.map-node-thumb, .map-node-thumb img, img");
    return { i, id: n.getAttribute("data-map-node-id"), locked: n.disabled || n.getAttribute("aria-disabled") === "true" || /is-locked|locked/.test(n.className), cls: n.className.toString().slice(0, 80), src: img?.currentSrc ?? img?.src ?? null, nat: img ? [img.naturalWidth, img.naturalHeight] : null, shown: img ? [Math.round(img.getBoundingClientRect().width), Math.round(img.getBoundingClientRect().height)] : null };
  }));
  for (const n of nodes) {
    const el = page.locator("button[data-map-node-id]").nth(n.i).locator("img").first();
    try { await el.scrollIntoViewIfNeeded({ timeout: 2000 }); await sleep(250); await el.screenshot({ path: `${outDir}/${ch}/${n.id}.png`, timeout: 4000 }); n.shot = true; } catch (e) { n.shot = false; }
    index.push({ chapter: ch, ...n });
  }
  await ctx.close();
}
fs.writeFileSync(`${outDir}/index.json`, JSON.stringify(index, null, 1));
console.log(JSON.stringify({ nodes: index.length, shot: index.filter((x) => x.shot).length, locked: index.filter((x) => x.locked).length, noImg: index.filter((x) => !x.src).length }));
await browser.close();
