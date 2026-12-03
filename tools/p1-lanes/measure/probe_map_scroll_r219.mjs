// r219 (rubric 44): map scroll frame time, 375x812 Chromium, with and without a 4x CPU slowdown ("성능 프로필").
// The page is scrolled top to bottom and back at ~1,500 px/s by a requestAnimationFrame loop; every frame delta is kept.
// Usage: node probe_map_scroll_r219.mjs <url> <save.json> <outJson> [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, w = "375", h = "812"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const out = [];
for (const slow of [1, 4]) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: fs.readFileSync(saveFile, "utf8") });
  const cdp = await ctx.newCDPSession(page);
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(2500); }
  const screen = await page.evaluate(() => document.querySelector("[data-screen-id]")?.getAttribute("data-screen-id"));
  if (slow > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: slow });
  await sleep(600);
  const res = await page.evaluate(async () => {
    const docH = document.documentElement.scrollHeight; const view = innerHeight; const span = Math.max(0, docH - view);
    const deltas = []; let last = performance.now(); let y = 0; let dir = 1; const speed = 1.5; // px per ms
    const t0 = last; let laps = 0;
    await new Promise((resolve) => {
      const step = (now) => {
        deltas.push(now - last); const dt = now - last; last = now;
        y += dir * speed * dt; if (y >= span) { y = span; dir = -1; } else if (y <= 0 && dir === -1) { y = 0; dir = 1; laps += 1; }
        window.scrollTo(0, y);
        if (laps >= 1) return resolve();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    deltas.shift();
    const sorted = [...deltas].sort((a, b) => a - b);
    const q = (p) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))];
    return { docH, frames: deltas.length, ms: Math.round(performance.now() - t0), p50: +q(0.5).toFixed(1), p95: +q(0.95).toFixed(1), p99: +q(0.99).toFixed(1), max: +Math.max(...deltas).toFixed(1), over33: deltas.filter((d) => d > 33.4).length, over50: deltas.filter((d) => d > 50).length };
  });
  out.push({ cpuSlowdown: slow, screen, ...res });
  console.log(JSON.stringify(out.at(-1)));
  await ctx.close();
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await browser.close();
