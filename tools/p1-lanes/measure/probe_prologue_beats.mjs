// Plays the prologue from the start screen and screenshots each beat once its text has finished revealing.
// Usage: node probe_prologue_beats.mjs <url> <width> <height> <outPrefix>  -> <outPrefix>_beat_1..4.png + JSON (beat ids, image src, computed text contrast area)
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const base = process.argv[2] ?? "http://localhost:5173/", w = Number(process.argv[3] ?? 375), h = Number(process.argv[4] ?? 812);
const prefix = process.argv[5] ?? `F:/temp/prologue_${w}`;
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(base, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "기록 재생" }).first().click();
const seen = new Map(); const t0 = Date.now();
while (Date.now() - t0 < 60000) {
  const beat = await page.evaluate(() => document.querySelector("main.prologue-screen")?.getAttribute("data-prologue-beat") ?? null);
  const state = await page.evaluate(() => document.querySelector("main.prologue-screen")?.getAttribute("data-prologue-state") ?? null);
  if (beat && state === "playing" && !seen.has(beat)) {
    await sleep(3300); // revealMs is 1.8-2.1 s; the art cross-fade is 0.68 s
    const idx = seen.size + 1;
    await page.screenshot({ path: `${prefix}_beat_${idx}.png` });
    const info = await page.evaluate(() => {
      const img = document.querySelector(".prologue-sequence__art.is-active img");
      const copy = document.querySelector(".prologue-sequence__copy");
      const r = copy?.getBoundingClientRect();
      return { src: img?.getAttribute("src"), copy: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null };
    });
    seen.set(beat, { idx, ...info });
  }
  if (state && state !== "playing" && seen.size >= 4) break;
  if (seen.size >= 4) break;
  await sleep(250);
}
console.log(JSON.stringify({ w, h, beats: Object.fromEntries(seen), errors }, null, 1));
await browser.close();
