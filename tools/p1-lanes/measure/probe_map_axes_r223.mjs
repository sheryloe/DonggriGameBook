// r223 (rubric 10 / 27): the map's first screen. Per width: y of the 「다음 행동」 summary, y of the route-axes line, whether both are inside the first screen (scroll 0),
// the HUD height, a screenshot of the first screen. DEV build (window.__part1Store).
// Usage: node probe_map_axes_r223.mjs <url> <saveDir> <chapter e.g. CH04> <outPrefix>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, ch, outPrefix] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const out = [];
for (const [w, h, large, noise] of [[375, 812, 0, 40], [360, 740, 0, 103], [320, 640, 0, 103], [360, 740, 1, 40]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large === 1 ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8"), large });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
  await page.evaluate((noise) => { const st = window.__part1Store; st.setState({ stats: { ...st.getState().stats, noise: Number(noise), infection: 9, contamination: 12 } }); st.getState().setScreen("CHAPTER_MAP"); }, noise);
  await sleep(1200);
  await page.evaluate(() => scrollTo(0, 0)); await sleep(300);
  const m = await page.evaluate(() => {
    const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY), h: Math.round(b.height) }; };
    const q = (s) => document.querySelector(s);
    const hud = R(q(".hud-container")); const sum = R(q(".map-primary-action")); const axes = R(q("[data-map-route-axes]"));
    const bar = q(".map-mobile-next"); const bb = bar ? bar.getBoundingClientRect() : null;
    return { innerH: innerHeight, hud, summary: sum, axes, axesText: q("[data-map-route-axes]")?.innerText ?? null, axesInFirstScreen: !!axes && axes.bottom <= innerHeight, summaryInFirstScreen: !!sum && sum.bottom <= innerHeight, barShown: bar?.dataset.mapMobileNext ?? null, barTop: bb ? Math.round(bb.top) : null, docH: document.documentElement.scrollHeight, ox: document.documentElement.scrollWidth - innerWidth };
  });
  await page.screenshot({ path: `${outPrefix}_${w}${large ? "L" : ""}.png` });
  out.push({ ch, w, h, large, noise, ...m });
  console.log(JSON.stringify({ w, large, hudB: m.hud?.bottom, summary: m.summary && [m.summary.top, m.summary.bottom], axes: m.axes && [m.axes.top, m.axes.bottom], axesIn: m.axesInFirstScreen, sumIn: m.summaryInFirstScreen, innerH: m.innerH, barShown: m.barShown, ox: m.ox }));
  await ctx.close();
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(out, null, 1));
await browser.close();
