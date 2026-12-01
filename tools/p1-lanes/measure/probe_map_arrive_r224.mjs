// r224 (rubric 10/25/33/34): the map as it opens (the screen scrolls itself to the player's node). Per chapter save and width: scrollY after the arrival scroll settles (1.6 s), whether the route-axes line above the board
// (`[data-map-route-axes]`) and the bar's own axes line (`[data-map-bar-axes]`) are on screen, whether the current node is, the bar's height and top, the document length in screens, overflow.
// Usage: node probe_map_arrive_r224.mjs <url> <saveDir> <outPrefix> [chapters=CH01,CH02,CH03,CH04,CH05]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, outPrefix, chs = "CH01,CH02,CH03,CH04,CH05"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const out = [];
for (const [w, h, large] of [[375, 812, 0], [360, 740, 0], [320, 640, 0], [360, 740, 1]]) {
  for (const ch of chs.split(",")) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
    await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large === 1 ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8"), large });
    await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
    const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); }
    await sleep(2200);
    const m = await page.evaluate(() => {
      const H = innerHeight;
      const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
      const inView = (r) => !!r && r.h > 0 && r.top >= 0 && r.bottom <= H;
      const axes = R(document.querySelector("[data-map-route-axes]"));
      const bar = document.querySelector(".map-mobile-next"); const barShown = bar?.dataset.mapMobileNext === "shown"; const barR = R(bar);
      const barAxesEl = document.querySelector("[data-map-bar-axes]"); const barAxes = R(barAxesEl);
      const cur = document.querySelector("button[data-map-node-id].current") || document.querySelector('button[data-map-open-current="true"]'); const curR = R(cur);
      const hud = R(document.querySelector(".hud-container"));
      return { H, scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, screens: Math.round((document.documentElement.scrollHeight / H) * 100) / 100, ox: document.documentElement.scrollWidth - innerWidth, hudBottom: hud?.bottom ?? 0, axes, axesInView: inView(axes) && axes.top >= (hud?.bottom ?? 0), barShown, barTop: barR?.top ?? null, barH: barR?.h ?? 0, barAxes, barAxesText: barAxesEl ? (barAxesEl.innerText || "").replace(/\s+/g, " ") : null, barAxesInView: barShown && inView(barAxes), barAxesLines: barAxesEl ? Math.round(barAxesEl.getBoundingClientRect().height / parseFloat(getComputedStyle(barAxesEl).lineHeight)) : 0, curInView: curR ? curR.bottom > (hud?.bottom ?? 0) && curR.top < (barShown ? barR.top : H) : null, curTop: curR?.top ?? null, curBottom: curR?.bottom ?? null, barCoversCurrent: !!(barShown && curR && curR.bottom > barR.top && curR.top < barR.bottom) };
    });
    await page.screenshot({ path: `${outPrefix}_${ch}_${w}${large ? "L" : ""}.png` });
    out.push({ ch, w, h, large, errors: errors.length, ...m });
    console.log(JSON.stringify({ ch, w, large, scrollY: m.scrollY, axesIn: m.axesInView, barShown: m.barShown, barAxesIn: m.barAxesInView, barAxesLines: m.barAxesLines, barH: m.barH, curIn: m.curInView, screens: m.screens, ox: m.ox }));
    await ctx.close();
  }
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(out, null, 1));
await browser.close();
