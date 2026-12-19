// r227 (rubric 1/2/25/36): map arrival — is the whole current-place description (.map-current-description) on the first screen after the arrival scroll settles, and does it overlap the bottom 「다음 행동」 bar?
// Opens each chapter save, continues, and (DEV only) forces CHAPTER_MAP through the store when the save opens elsewhere (CH01 opens on the prologue).
// Usage: node probe_map_desc_r227.mjs <url> <saveDir> <outPrefix> [chapters=CH01,...,CH05] [widths=375,360,320,360L]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, outPrefix, chs = "CH01,CH02,CH03,CH04,CH05", widths = "375,360,320,360L"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SIZES = { "375": [375, 812, 0], "360": [360, 740, 0], "320": [320, 640, 0], "360L": [360, 740, 1] };
const browser = await chromium.launch({ headless: true });
const out = [];
for (const wk of widths.split(",")) {
  const [w, h, large] = SIZES[wk];
  for (const ch of chs.split(",")) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
    await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large === 1 ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8"), large });
    await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
    const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); }
    await sleep(1500);
    const screen0 = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
    // The CH01 save opens on the prologue: click through it the way a player does (same loop as the r226 eval's probe_desc_e9), the store jump is only the last resort.
    for (let i = 0; i < 160; i += 1) {
      const sc = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
      if (sc === "CHAPTER_MAP") break;
      const dl = page.locator('[role="dialog"] button').first(); if (await dl.count()) { await dl.click().catch(() => {}); await sleep(400); continue; }
      if (sc === "PROLOGUE") { const en = page.locator(".prologue-sequence__enter"); const sk = page.locator(".prologue-sequence__skip"); const pl = page.locator(".prologue-sequence__play"); if (await en.count()) await en.click().catch(() => {}); else if (await pl.count()) await pl.click().catch(() => {}); else if (await sk.count()) await sk.click().catch(() => {}); await sleep(900); continue; }
      if (sc === "EVENT") { const c = page.locator(".choice-card:not([disabled]):not(.is-unavailable)").first(); if (await c.count()) { await c.click().catch(() => {}); await sleep(300); } else { const sk = page.locator(".event-reveal-skip").first(); if (await sk.count()) await sk.click().catch(() => {}); else { const o = page.locator('[data-testid="outcome-progression-control"]:not([disabled])').first(); if (await o.count()) await o.click().catch(() => {}); } } await sleep(700); continue; }
      const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click().catch(() => {}); await sleep(800);
    }
    if (await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id")) !== "CHAPTER_MAP") { await page.evaluate(() => window.__part1Store?.getState().setScreen("CHAPTER_MAP")); }
    await sleep(2600);
    const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(2200); }
    const m = await page.evaluate(() => {
      const H = innerHeight;
      const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
      const desc = document.querySelector(".map-current-description"); const descR = R(desc);
      const bar = document.querySelector(".map-mobile-next"); const barShown = !!bar && bar.dataset.mapMobileNext === "shown" && getComputedStyle(bar).display !== "none"; const barR = R(bar);
      const hud = R(document.querySelector(".hud-container")); const hudBottom = hud?.bottom ?? 0;
      const cur = document.querySelector('button[data-map-node-id].current'); const curR = R(cur);
      const limit = barShown && barR ? barR.top : H;
      const text = (desc?.innerText || "").replace(/\s+/g, " ").trim();
      return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), H, scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, ox: document.documentElement.scrollWidth - innerWidth, hudBottom, desc: descR, descText: text.slice(0, 80), descFullyVisible: !!descR && descR.top >= hudBottom && descR.bottom <= limit, descBarOverlap: descR && barShown && barR ? Math.max(0, Math.min(descR.bottom, barR.bottom) - Math.max(descR.top, barR.top)) : 0, descHudOverlap: descR ? Math.max(0, hudBottom - descR.top) : 0, barShown, barTop: barR?.top ?? null, barH: barR?.h ?? 0, cur: curR, curVisible: !!curR && curR.bottom > hudBottom && curR.top < limit };
    });
    await page.screenshot({ path: `${outPrefix}_${ch}_${wk}.png` });
    out.push({ ch, wk, errors: errors.length, screen0, ...m });
    console.log(JSON.stringify({ ch, wk, screen: m.screen, screen0, scrollY: m.scrollY, descIn: m.descFullyVisible, barOverlap: m.descBarOverlap, hudOverlap: m.descHudOverlap, desc: m.desc, barTop: m.barTop, curVis: m.curVisible, ox: m.ox, err: errors.length }));
    await ctx.close();
  }
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(out, null, 1));
await browser.close();
