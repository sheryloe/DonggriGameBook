// eval r213: are the map's recovery warning (r211 B2) and strain line (r211 B3 / r212) inside the first view when the map opens, or above the fold after the map scrolls to the current node?
// Usage: node probe_maplines.mjs <url> <saveFile> <outDir> <tag> [statsPatchJson={}] [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveFile, outDir, tag, patch = "{}", w = "375", h = "812"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8")); const st = raw.state ?? raw; Object.assign(st.stats, JSON.parse(patch));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript((v) => { if (!sessionStorage.getItem("s")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("s", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, JSON.stringify(raw));
const page = await ctx.newPage();
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
const d = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await d.count()) await d.click().catch(() => {});
await sleep(600);
// a chapter-start save opens on the briefing: enter, then play to the first map
for (let i = 0; i < 12; i += 1) {
  const s = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
  if (s === "CHAPTER_MAP") break;
  if (s === "EVENT") { const c = page.locator(".choice-card:not([disabled]):not(.is-unavailable)").first(); if (await c.count()) await c.click().catch(() => {}); else await page.locator('[data-testid="outcome-progression-control"]:not([disabled])').first().click().catch(() => {}); }
  else await page.locator("button.primary-action:not([disabled])").first().click().catch(() => {});
  await sleep(700);
}
await sleep(3500);
const o = await page.evaluate(() => {
  const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); return { text: e.innerText.replace(/\s+/g, " ").trim(), top: Math.round(b.top), bottom: Math.round(b.bottom), docY: Math.round(b.top + scrollY), fs: getComputedStyle(e).fontSize, color: getComputedStyle(e).color, inView: b.bottom > 0 && b.top < innerHeight, clippedX: e.scrollWidth > e.clientWidth + 1 }; };
  const hud = document.querySelector(".hud-container")?.getBoundingClientRect();
  return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), scrollY: Math.round(scrollY), innerH: innerHeight, docH: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth - innerWidth, hudBottom: hud ? Math.round(hud.bottom) : null, recovery: r("[data-map-recovery-warning]"), strain: r("[data-map-strain-line]"), bar: r(".map-mobile-next"), barState: document.querySelector(".map-mobile-next")?.getAttribute("data-map-mobile-next"), barRecovery: r("[data-map-bar-recovery]"), barStrain: r("[data-map-bar-strain]"), barTitle: r(".map-mobile-next-summary strong"), lastNode: (() => { const n = [...document.querySelectorAll("button[data-map-node-id]")].map((b) => b.getBoundingClientRect().bottom + scrollY); return Math.round(Math.max(...n, 0)); })(), next: r(".map-primary-action"), hudText: (document.querySelector(".hud-container")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 120) };
});
await page.screenshot({ path: path.join(outDir, `maplines14_${tag}_${w}_asopened.png`) });
await page.evaluate(() => window.scrollTo(0, 0)); await sleep(400);
await page.screenshot({ path: path.join(outDir, `maplines14_${tag}_${w}_top.png`) });
fs.writeFileSync(path.join(outDir, `maplines14_${tag}_${w}.json`), JSON.stringify(o, null, 1));
console.log(tag, JSON.stringify(o));
await browser.close();
