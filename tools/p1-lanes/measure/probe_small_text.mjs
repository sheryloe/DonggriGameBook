// Row 57 (r185): every visible text node under 12px on the chapter map and in the 「내 정보」 window, grouped by class and size.
//   node probe_small_text.mjs <base_url> <save.json> <width> [<height>]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, savePath, w, h = "812"] = process.argv.slice(2);
const save = fs.readFileSync(savePath, "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: save });
const page = await ctx.newPage();
await page.goto(base, { waitUntil: "networkidle" });
await page.getByRole("button", { name: /작전 계속/ }).first().click(); await sleep(2500);
await page.evaluate(() => window.__part1Store.getState().setScreen("CHAPTER_MAP")); await sleep(2500);
const scan = () => page.evaluate(() => {
  const out = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = walker.nextNode())) {
    const t = n.nodeValue.trim(); if (!t) continue;
    const el = n.parentElement; if (!el || el.closest("script, style")) continue;
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (r.width <= 0 || r.height <= 0 || cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) <= 0.05) continue;
    const fs = parseFloat(cs.fontSize); if (fs >= 12) continue;
    const chain = []; for (let e = el, i = 0; e && i < 3; e = e.parentElement, i++) chain.push((e.className && typeof e.className === "string" ? e.className.split(/\s+/)[0] : e.tagName.toLowerCase()));
    out.push({ fs, cls: chain.join("<"), t: t.slice(0, 18) });
  }
  return out;
});
const group = (rows) => { const g = {}; for (const r of rows) { const k = `${r.fs}px ${r.cls}`; (g[k] ??= { n: 0, ex: r.t }).n++; } return g; };
const map = await scan();
console.log("MAP", map.length, "min", Math.min(...map.map((r) => r.fs)));
console.log(JSON.stringify(group(map), null, 0));
await page.locator('[data-hud-explain="noise"], .hud-btn:has-text("내 정보")').first().click(); await sleep(800);
const all = await scan();
const mapSet = new Set(map.map((r) => `${r.cls}|${r.t}`));
console.log("STATS-ONLY", all.length - map.length, "total", all.length);
console.log(JSON.stringify(group(all.filter((r) => !mapSet.has(`${r.cls}|${r.t}`))), null, 0));
await browser.close();
