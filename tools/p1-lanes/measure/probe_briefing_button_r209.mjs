// r209 item 6: why is 「작전 지역 진입」 reported 210 vs 208 px (clipped)? Measures the button box, its text and its pseudo-element decorations at the first briefing.
// Usage: node probe_briefing_button_r209.mjs <url> <outDir> [w=375]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, outDir, wArg = "375"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(wArg), height: 812 } });
const page = await ctx.newPage();
await page.goto(url, { waitUntil: "load" }); await sleep(1500);
const screenOf = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null);
for (let i = 0; i < 30; i++) {
  const s = await screenOf(); if (s === "BRIEFING") break;
  if (s === "PROLOGUE") { for (const c of ["enter", "skip", "play"]) { const l = page.locator(`.prologue-sequence__${c}`); if (await l.count()) { await l.click({ timeout: 2500 }).catch(() => {}); break; } } }
  else { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click({ timeout: 2500 }).catch(() => {}); }
  await sleep(700);
}
await sleep(1500);
const gotIt = page.getByRole("button", { name: /알겠습니다/ }).first(); if (await gotIt.count()) { await gotIt.click().catch(() => {}); await sleep(500); }
const m = await page.evaluate(() => {
  const btn = [...document.querySelectorAll("button.primary-action")].find((b) => /작전 지역 진입/.test(b.innerText));
  if (!btn) return null;
  const r = btn.getBoundingClientRect(); const cs = getComputedStyle(btn);
  const range = document.createRange(); range.selectNodeContents(btn); const tr = range.getBoundingClientRect();
  const pseudo = (which) => { const p = getComputedStyle(btn, which); return { content: p.content, position: p.position, left: p.left, right: p.right, top: p.top, width: p.width, height: p.height, borderRight: p.borderRightWidth }; };
  return { box: { w: r.width, h: r.height }, client: { w: btn.clientWidth, sw: btn.scrollWidth }, overflow: cs.overflow, padding: cs.paddingLeft + " / " + cs.paddingRight, textRect: { left: tr.left - r.left, right: tr.right - r.left, w: tr.width }, before: pseudo("::before"), after: pseudo("::after") };
});
// the pointer resting on the button (where the previous screen's 「다음 구역으로 이동」 was) starts the hover sweep of the ::before decoration: sample scrollWidth through it
const btnLoc = page.locator("button.primary-action", { hasText: "작전 지역 진입" }).first();
const samples = [];
await btnLoc.hover();
for (let i = 0; i < 16; i++) { samples.push(await btnLoc.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth, beforeLeft: getComputedStyle(el, "::before").left }))); await sleep(25); }
m.hoverSamples = samples;
console.log(JSON.stringify(m, null, 1));
fs.writeFileSync(path.join(outDir, `briefing_button_${wArg}.json`), JSON.stringify(m, null, 1));
await page.screenshot({ path: path.join(outDir, `briefing_button_${wArg}.png`) });
await browser.close();
