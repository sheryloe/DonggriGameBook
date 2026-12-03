// r209 item 1: chapter 5 briefing with a saved record (a CH05 save forced to the briefing screen). Writes the closest-ending line, its position against the entry button, and a screenshot.
// Usage: node probe_ch5_briefing_r209.mjs <url> <saveFile> <outDir> [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveFile, outDir, wArg = "375", hArg = "812"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(wArg), height: Number(hArg) } });
const page = await ctx.newPage();
await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: fs.readFileSync(saveFile, "utf8") });
await page.goto(url, { waitUntil: "load" }); await sleep(2000);
for (let i = 0; i < 6; i++) { const c = page.getByRole("button", { name: /작전 계속/ }).first(); if (await c.count()) { await c.click({ timeout: 2500 }).catch(() => {}); await sleep(800); } else break; }
await sleep(1500);
const m = await page.evaluate(() => {
  const line = document.querySelector("[data-briefing-closest-ending]");
  const btn = [...document.querySelectorAll("button.primary-action")].find((b) => /작전 지역 진입/.test(b.innerText));
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY), w: Math.round(b.width) }; };
  return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), text: line?.innerText ?? null, line: r(line), button: r(btn), innerHeight, docH: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth - innerWidth };
});
console.log(JSON.stringify(m, null, 1));
fs.writeFileSync(path.join(outDir, `ch5_briefing_${wArg}.json`), JSON.stringify(m, null, 1));
await page.screenshot({ path: path.join(outDir, `ch5_briefing_${wArg}.png`) });
await browser.close();
