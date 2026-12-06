// r233 (item 44, measure only): the map HUD's 「오디오」 button right edge against the window width with the page scrolled (the HUD folds to one row when scrolled), at 390/412/430.
// Usage: node probe_hud_scrolled_r233.mjs <url> <saveFile CH02> <outJson> [widths comma list]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, widthList = "375,390,412,430"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1";
const save = fs.readFileSync(saveFile, "utf8");
const browser = await chromium.launch({ headless: true });
const rows = [];
for (const w of widthList.split(",").map(Number)) {
  const h = w <= 375 ? 812 : w <= 390 ? 844 : w <= 412 ? 915 : 932;
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: save });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
  for (let i = 0; i < 40; i += 1) { await sleep(400); if ((await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"))) === "CHAPTER_MAP") break; }
  await sleep(2200);
  const M = () => page.evaluate(() => { const a = document.querySelector(".audio-mixer-toggle"); const r = a?.getBoundingClientRect(); const hud = document.querySelector(".hud-container")?.getBoundingClientRect(); return { scrollY: Math.round(scrollY), audioLeft: r ? Math.round(r.left * 10) / 10 : null, audioRight: r ? Math.round(r.right * 10) / 10 : null, hudH: hud ? Math.round(hud.height) : null, docW: document.documentElement.scrollWidth, innerWidth }; });
  const top = (await page.evaluate(() => window.scrollTo(0, 0)), await sleep(500), await M());
  await page.evaluate(() => window.scrollTo(0, 500)); await sleep(700);
  const scrolled = await M();
  rows.push({ w, top, scrolled, overTop: (top.audioRight ?? 0) - w, overScrolled: (scrolled.audioRight ?? 0) - w });
  await ctx.close();
}
await browser.close();
fs.writeFileSync(outFile, JSON.stringify({ url, rows }, null, 1));
for (const r of rows) console.log(`w${r.w}: top audioRight=${r.top.audioRight} (over ${r.overTop.toFixed(1)}) hudH=${r.top.hudH} | scrolled audioRight=${r.scrolled.audioRight} (over ${r.overScrolled.toFixed(1)}) hudH=${r.scrolled.hudH} docW=${r.scrolled.docW}`);
