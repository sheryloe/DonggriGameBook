// Opens the chapter map from a saved run (localStorage save key) at the given widths and lists every pair of node cards that overlap,
// with each card's rendered height next to the height the layout last measured (offsetHeight at ResizeObserver time) and the lines in it.
//   node probe_map_save_overlap.mjs <base_url> <save.json> <width> [<width> ...]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, savePath, ...widths] = process.argv.slice(2);
const SAVE_KEY = "donggri-part1-survival-save-v1";
const save = fs.readFileSync(savePath, "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const w of (widths.length ? widths : ["1280"]).map(Number)) {
  const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
  await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: SAVE_KEY, v: save });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(base, { waitUntil: "networkidle" });
  const clickText = async (t, wait = 1200, tries = 24) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
  const resumed = await clickText(/작전 계속|이어서|계속/, 3000, 20);
  await sleep(1500);
  await page.evaluate(() => window.__part1Store?.getState?.().setScreen?.("CHAPTER_MAP"));
  for (let i = 0; i < 20 && !(await page.locator(".map-canvas .map-node").count()); i++) await sleep(700);
  await sleep(2000);
  const out = await page.evaluate(() => {
    const nodes = [...document.querySelectorAll(".map-canvas .map-node")].map((el) => { const r = el.getBoundingClientRect(); const lines = [...el.children].map((c) => (c.className?.toString() ?? "").split(" ")[0]).filter(Boolean); return { id: el.getAttribute("data-map-node-id"), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), off: el.offsetHeight, extra: lines.filter((c) => /key-why|deadline|reach|need|research|cost/.test(c)).join("+") }; });
    const pairs = [];
    for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
      const a = nodes[i], b = nodes[j]; const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
      if (ox > 1 && oy > 1) pairs.push({ a: a.id, b: b.id, ox, oy });
    }
    const canvasEl = document.querySelector(".map-canvas");
    if (!canvasEl) return { screen: window.__part1Store?.getState?.().currentScreenId, canvasW: 0, canvasH: 0, nodes, pairs };
    const canvas = canvasEl.getBoundingClientRect();
    return { screen: window.__part1Store?.getState?.().currentScreenId, chapter: window.__part1Store?.getState?.().currentChapterId, canvasW: Math.round(canvas.width), canvasH: Math.round(canvas.height), nodes, pairs };
  });
  await page.screenshot({ path: `F:/temp/map_save_overlap_${w}.png` });
  console.log(JSON.stringify({ w, resumed, screen: out.screen, chapter: out.chapter, canvas: [out.canvasW, out.canvasH], overlapPairs: out.pairs, tall: out.nodes.filter((n) => n.h > 190).map((n) => `${n.id}:${n.h}(${n.extra})`), errors }));
  await browser.close();
}
