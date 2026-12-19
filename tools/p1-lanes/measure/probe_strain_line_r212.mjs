// r212 (item 3): does the map's 「누적 부담 N / 기준」 line show, and from which chapter on? Loads chapter-start saves (chapter map screen) with route.strain replaced.
// Usage: node probe_strain_line_r212.mjs <url> <outDir> <runDir with save_CH0N.json> [strain=9] [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, outDir, runDir, strain = "9", w = "375", h = "812"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const out = [];
for (const ch of ["CH02", "CH03", "CH04", "CH05"]) {
  const obj = JSON.parse(fs.readFileSync(path.join(runDir, `save_${ch}.json`), "utf8")); const st = obj.state ?? obj;
  st.stats["route.strain"] = Number(strain);
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  await ctx.addInitScript((v) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, JSON.stringify(obj));
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e.message).slice(0, 120)));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const resume = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await resume.count()) { await resume.click().catch(() => {}); }
  const t0 = Date.now(); let line = null; let screen = null;
  while (Date.now() - t0 < 12000) {
    screen = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
    line = await page.evaluate(() => document.querySelector("[data-map-strain-line]")?.textContent ?? null);
    if (line) break; await sleep(400);
  }
  const loaded = await page.evaluate(() => null);
  const m = await page.evaluate(() => ({ screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), docH: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth > innerWidth + 1 }));
  await page.screenshot({ path: path.join(outDir, `strain_${ch}_${w}.png`), fullPage: true }).catch(() => {});
  out.push({ chapter: ch, strain: Number(strain), screen: m.screen, line, docH: m.docH, overflowX: m.overflowX, errs });
  console.log(JSON.stringify(out.at(-1)));
  await ctx.close();
}
fs.writeFileSync(path.join(outDir, `strain_line_${w}.json`), JSON.stringify(out, null, 1));
await browser.close();
