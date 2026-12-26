// r295: does the story text of an event run out of its panel (and under the strip below it) at normal text size?
// Usage: node story_spill_r295.mjs <url> <outDir>
import fs from "node:fs"; import { chromium } from "playwright"; import { MUTE, readSave, resume, screenOf, seed, SETTINGS, wait } from "./walk_r295.mjs";
const [url, out, chapters = "1"] = process.argv.slice(2), T = "F:/temp/eval-pair-r290/r290tmp/plain/trail/"; fs.mkdirSync(out, { recursive: true });
const SEEN = { "donggri-part1-onboarding-v1": "seen", "donggri-part1-choice-coach-v1": "seen", "donggri-part1-battle-note-v1": "-1" };
const names = fs.readdirSync(T).filter((f) => new RegExp(`EVENT_CH0[${chapters}]\\.save\\.json$`).test(f)), browser = await chromium.launch({ args: ["--mute-audio"] }); let events = 0; const bad = [];
for (const f of names) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" }); await seed(ctx, { ...SETTINGS, ...MUTE, ...SEEN, ...readSave(T + f) }); const page = await ctx.newPage(); await page.goto(url, { waitUntil: "domcontentloaded" });
  await resume(page).catch(() => {}); await wait(900); if ((await screenOf(page)) !== "EVENT") { await ctx.close(); continue; } const skip = page.locator(".event-reveal-skip").first(); if (await skip.count()) await skip.click({ timeout: 1500 }).catch(() => {}); await wait(700); events += 1;
  for (const [w, h] of [[1280, 720], [1280, 800], [1920, 1080], [768, 1024], [844, 390]]) {
    await page.setViewportSize({ width: w, height: h }); await wait(250);
    const r = await page.evaluate(() => { const s = document.querySelector(".novel-scene-stack"), p = s?.closest(".event-copy"); if (!s || !p) return null; let b = 0; for (const e of s.querySelectorAll("p,strong")) { const x = e.getBoundingClientRect(); if (x.height) b = Math.max(b, x.bottom); } return { spill: Math.round(b - p.getBoundingClientRect().bottom), inner: Math.round(s.scrollHeight - s.clientHeight), max: getComputedStyle(s).maxHeight }; });
    if (r && (r.spill > 0 || r.inner > 2)) { bad.push({ f, w, h, ...r }); if (r.spill > 0 && bad.filter((x) => x.w === w && x.spill > 0).length <= 2) await page.screenshot({ path: `${out}/${f.slice(0, 4)}_${w}.png`, fullPage: true }); }
  }
  await ctx.close();
}
console.log("events", events, "spill rows", bad.filter((x) => x.spill > 0).length, "inner rows", bad.length); for (const b of bad) console.log(JSON.stringify(b)); fs.writeFileSync(`${out}/spill.json`, JSON.stringify({ events, bad }, null, 1)); await browser.close();
