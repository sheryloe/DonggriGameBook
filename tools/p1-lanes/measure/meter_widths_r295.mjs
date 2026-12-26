// r295: the pressure gauge of a fight against its stage at every window width: how far it runs out on the left and right.
// Usage: node meter_widths_r295.mjs <url> [outDir]
import { chromium } from "playwright";
import { MUTE, readSave, resume, seed, SETTINGS, wait } from "./walk_r295.mjs";
const [url, out] = process.argv.slice(2), browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 390, height: 800 } }); await seed(ctx, { ...SETTINGS, ...MUTE, ...readSave("F:/temp/eval-pair-r290/r290tmp/plain/trail/0023_BATTLE_CH01.save.json") });
const page = await ctx.newPage(); await page.goto(url); await resume(page); await wait(1500);
for (const [w, h] of [[320, 640], [360, 740], [390, 844], [430, 900], [480, 800], [520, 800], [560, 800], [600, 800], [640, 400], [641, 800], [700, 800], [720, 450], [768, 1024], [844, 390], [900, 800], [1024, 768], [1280, 800]]) {
  await page.setViewportSize({ width: w, height: h }); await wait(500);
  console.log(w, h, await page.evaluate(() => { const m = document.querySelector(".encounter-pressure"), s = m.closest(".encounter-stage"), a = m.getBoundingClientRect(), b = s.getBoundingClientRect(), c = getComputedStyle(m); return `left ${Math.round(a.left - b.left)} right ${Math.round(b.right - a.right)} bottom ${Math.round(b.bottom - a.bottom)} | ${c.position} ${c.width} inset ${c.left} ${c.right} ${c.bottom} stage ${Math.round(b.width)}x${Math.round(b.height)}`; }));
  if (out && [640, 720].includes(w)) await page.locator(".encounter-stage").screenshot({ path: `${out}/meter_${w}.png` });
}
await browser.close();
