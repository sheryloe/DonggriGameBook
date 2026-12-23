// r233 (rubric 25): the map's first window with the locked places folded (default) and opened (= the r232 layout) on the chapter-arrival saves of a finished run.
// Usage: node probe_map_fold_r233.mjs <url> <saveDir with save_CH02..05.json> <outDir> [widths comma list, default 320,360,375,390,412,430]
// Per chapter x width x state: cards of the board fully inside the window (below the HUD, above the bottom bar), reachable vs locked, canvas top/height, fold row text, axe (critical/serious), screenshot.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveDir, outDir, widthList = "320,360,375,390,412,430", axePath = "F:/temp/r230/axe-x/package/axe.min.js"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1";
const axeSrc = fs.readFileSync(axePath, "utf8");
const browser = await chromium.launch({ headless: true });
const MEASURE = () => {
  const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); if (b.width < 1 || b.height < 1) return null; return b; };
  const hud = rc(document.querySelector(".hud-container")); const hudB = hud ? hud.bottom : 0;
  const bar = document.querySelector(".map-mobile-next"); const barShown = bar?.dataset.mapMobileNext === "shown"; const limit = barShown && bar ? bar.getBoundingClientRect().top : H;
  const win = (b) => b.top >= hudB && b.bottom <= limit;
  const cards = [...document.querySelectorAll("button[data-map-node-id]")];
  const cur = document.querySelector("button[data-map-node-id].current"); const d = document.querySelector(".map-current-description");
  const canvas = document.querySelector(".map-canvas"); const fold = document.querySelector("[data-map-locked-fold]");
  return {
    H, scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, hudB: Math.round(hudB), limit: Math.round(limit),
    total: cards.length, reachTotal: cards.filter((c) => !c.disabled).length, lockTotal: cards.filter((c) => c.disabled).length,
    reachIn: cards.filter((c) => !c.disabled && win(c.getBoundingClientRect())).length, lockIn: cards.filter((c) => c.disabled && win(c.getBoundingClientRect())).length,
    curIn: cur ? win(cur.getBoundingClientRect()) : null, descIn: d ? win(d.getBoundingClientRect()) : null,
    canvasTop: canvas ? Math.round(canvas.getBoundingClientRect().top + scrollY) : null, canvasH: canvas ? Math.round(canvas.getBoundingClientRect().height) : null,
    fold: fold ? { state: fold.getAttribute("data-map-locked-fold"), text: fold.innerText.replace(/\s+/g, " ").trim(), h: Math.round(fold.getBoundingClientRect().height), top: Math.round(fold.getBoundingClientRect().top + scrollY), expanded: fold.getAttribute("aria-expanded") } : null,
    overRight: [...document.querySelectorAll("button[data-map-node-id]")].filter((c) => c.getBoundingClientRect().right > innerWidth + 1).length,
    audioRight: Math.round((document.querySelector(".audio-mixer-toggle")?.getBoundingClientRect().right ?? 0) * 10) / 10, hudButtonsOver: [...document.querySelectorAll(".hud-container button, .hud-container [role=group]")].filter((b) => b.getBoundingClientRect().right > innerWidth + 1).map((b) => (b.innerText || b.getAttribute("aria-label") || "").slice(0, 12)),
  };
};
const results = [];
for (const ch of ["CH02", "CH03", "CH04", "CH05"]) {
  const save = fs.readFileSync(path.join(saveDir, `save_${ch}.json`), "utf8");
  for (const w of widthList.split(",").map(Number)) {
    const h = w <= 320 ? 640 : w <= 360 ? 740 : w <= 375 ? 812 : w <= 390 ? 844 : w <= 412 ? 915 : 932;
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "9"); } }, { k: KEY, v: save });
    const page = await ctx.newPage(); const errors = [];
    page.on("pageerror", (e) => errors.push(String(e).slice(0, 200))); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
    await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
    const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
    for (let i = 0; i < 40; i += 1) { await sleep(400); if ((await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"))) === "CHAPTER_MAP") break; }
    await sleep(2200);
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300);
    const rec = { chapter: ch, w, h, closed: null, open: null, axeClosed: null, errors };
    rec.closed = await page.evaluate(MEASURE);
    await page.screenshot({ path: path.join(outDir, `${ch}_${w}_closed.png`) });
    if (process.env.AXE_ALL === "1" || w === 375 || w === 320) {
      await page.evaluate(axeSrc); await page.evaluate(() => { const t = document.createElement("style"); t.textContent = ".axis-shift-toast,.autosave-badge{animation:none!important;opacity:1!important}"; document.head.appendChild(t); });
      const ax = await page.evaluate(async () => { const r = await window.axe.run(document, { resultTypes: ["violations"] }); return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, targets: v.nodes.slice(0, 3).map((x) => ({ t: x.target, msg: (x.any[0]?.message ?? x.all[0]?.message ?? "").slice(0, 200) })) })); });
      rec.axeClosed = ax;
    }
    const foldBtn = page.locator("[data-map-locked-fold]");
    if (await foldBtn.count()) { await foldBtn.first().click(); await sleep(900); await page.evaluate(() => window.scrollTo(0, 0)); await sleep(300); rec.open = await page.evaluate(MEASURE); await page.screenshot({ path: path.join(outDir, `${ch}_${w}_open.png`) }); await foldBtn.first().click(); await sleep(600); rec.reclosed = await page.evaluate(() => document.querySelectorAll("button[data-map-node-id]").length); }
    results.push(rec); await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(path.join(outDir, "fold_summary.json"), JSON.stringify(results, null, 1));
for (const r of results) console.log(`${r.chapter} w${r.w}: audioRight=${r.closed.audioRight} hudOver=${JSON.stringify(r.closed.hudButtonsOver)} closed reachIn=${r.closed.reachIn} lockIn=${r.closed.lockIn} total=${r.closed.total} canvasTop=${r.closed.canvasTop} canvasH=${r.closed.canvasH} curIn=${r.closed.curIn} descIn=${r.closed.descIn} over=${r.closed.overRight} fold=${r.closed.fold?.text} | open reachIn=${r.open?.reachIn} lockIn=${r.open?.lockIn} total=${r.open?.total} canvasH=${r.open?.canvasH} | axe=${JSON.stringify(r.axeClosed)} reclosed=${r.reclosed} err=${r.errors.length}`);
