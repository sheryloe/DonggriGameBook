// r216 (E/F): ending screen — block order/positions in screen heights, scroll height, and the coda's auto-advance behaviour.
// Usage: node probe_ending_layout_r216.mjs <url> <endingSave.json> <w> <h> <out.json> [autoAdvance=true|false] [reducedMotion=0|1] [coda=1]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import { openPage, sleep } from "./_c16.mjs";
const [url, saveFile, w, h, outFile, auto = "true", rm = "0", coda = "1"] = process.argv.slice(2);
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const settings = { textSpeed: "normal", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: auto === "true", narrationVoice: true };
const { ctx, page, errors } = await openPage(browser, url, { w, h, save: saveFile, settings, reducedMotion: rm === "1" ? "reduce" : "no-preference" });
for (let i = 0; i < 40; i += 1) { if (await page.locator('[data-testid="part1-new-game-from-ending"]').count()) break; await sleep(500); }
await sleep(800);
const layout = () => page.evaluate(() => {
  const H = innerHeight; const top = (e) => e ? Math.round((e.getBoundingClientRect().top + scrollY)) : null;
  const find = (re) => [...document.querySelectorAll("h1,h2,h3,p.panel-label,summary,button,[data-testid]")].find((e) => re.test((e.innerText || e.getAttribute("data-testid") || "").replace(/\s+/g, " ")));
  const pts = {
    title: top(document.querySelector(".result-intro h1, .result-intro h2, main h1")),
    coda: top(document.querySelector('[data-testid="part1-ending-coda"]')),
    codaBottom: (() => { const e = document.querySelector('[data-testid="part1-ending-coda"]'); return e ? Math.round(e.getBoundingClientRect().bottom + scrollY) : null; })(),
    newGame: top(document.querySelector('[data-testid="part1-new-game-from-ending"]')),
    summaries: [...document.querySelectorAll("main details > summary")].map((s) => ({ y: top(s), t: (s.innerText || "").replace(/\s+/g, " ").slice(0, 28), open: s.parentElement.open })),
    h2: [...document.querySelectorAll("main h2, main h3")].map((e) => ({ y: top(e), t: (e.innerText || "").replace(/\s+/g, " ").slice(0, 28) })),
  };
  const codaEl = document.querySelector('[data-testid="part1-ending-coda"]'); const beats = codaEl ? ([...codaEl.querySelectorAll(":scope > div")].find((d) => d.style.display === "grid")?.querySelectorAll("p").length ?? null) : null;
  return { H, docH: document.documentElement.scrollHeight, pts, beats, screens: Math.round((document.documentElement.scrollHeight / H) * 100) / 100, overflowX: document.documentElement.scrollWidth - innerWidth };
});
const out = { w, h, auto, rm, first: await layout() };
await page.screenshot({ path: outFile.replace(/\.json$/, "") + "_full.png", fullPage: true });
if (coda === "1") {
  // scroll the coda into view so its timer starts, then sample the visible beat count over time
  await page.evaluate(() => document.querySelector('[data-testid="part1-ending-coda"]')?.scrollIntoView({ block: "center" })); const t0 = Date.now(); out.timeline = [];
  for (const at of [1, 16, 31, 46, 52]) { while ((Date.now() - t0) / 1000 < at) await sleep(300); out.timeline.push({ t: at, beats: (await layout()).beats, liveCount: await page.locator('[data-testid="part1-ending-coda"] [aria-live]').count(), pauseBtn: await page.getByRole("button", { name: /멈춤|일시정지|다음 문단|다음/ }).count(), pts: at >= 46 ? (await layout()).pts : undefined, docH: (await layout()).docH }); }
}
out.errors = errors;
fs.writeFileSync(outFile, JSON.stringify(out, null, 1)); console.log(JSON.stringify(out).slice(0, 1800));
await browser.close();
