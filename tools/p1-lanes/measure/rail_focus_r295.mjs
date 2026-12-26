// r295: the choice column of an event stays on screen while the story scrolls. Does every button of it come fully into the window when it takes the focus?
// Usage: node rail_focus_r295.mjs <url> <out.json> [chapters] [WxH,WxH]
import fs from "node:fs"; import { chromium } from "playwright"; import { MUTE, readSave, resume, screenOf, seed, SETTINGS, wait } from "./walk_r295.mjs";
const [url, out, chapters = "12345", sz] = process.argv.slice(2), T = "F:/temp/eval-pair-r290/r290tmp/plain/trail/", SEEN = { "donggri-part1-onboarding-v1": "seen", "donggri-part1-choice-coach-v1": "seen", "donggri-part1-battle-note-v1": "-1" };
const names = fs.readdirSync(T).filter((f) => new RegExp(`EVENT_CH0[${chapters}]\\.save\\.json$`).test(f)), browser = await chromium.launch({ args: ["--mute-audio"] }), sizes = (sz ?? "1280x720,1280x800,1366x650,1024x768,1024x600,853x533,844x390,640x400").split(",").map((x) => x.split("x").map(Number)), count = {}, bad = []; let events = 0;
for (const f of names) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, reducedMotion: "reduce" }); await seed(ctx, { ...SETTINGS, ...MUTE, ...SEEN, ...readSave(T + f) }); const page = await ctx.newPage(); await page.goto(url, { waitUntil: "domcontentloaded" });
  await resume(page).catch(() => {}); await wait(900); if ((await screenOf(page)) !== "EVENT") { await ctx.close(); continue; } await page.locator(".event-reveal-skip").first().click({ timeout: 800 }).catch(() => {}); await wait(700); events += 1;
  for (const [w, h] of sizes) {
    await page.setViewportSize({ width: w, height: h }); await wait(200);
    const r = await page.evaluate(async () => { const o = []; for (const e of document.querySelectorAll(".novel-choice-rail button, .novel-choice-rail summary")) { if (!e.checkVisibility() || e.disabled) continue; document.activeElement?.blur?.(); scrollTo(0, 0); e.focus(); await new Promise((d) => setTimeout(d, 60)); const b = e.getBoundingClientRect(), hidden = Math.max(0, b.bottom - innerHeight), over = Math.max(0, -b.top); o.push({ t: e.innerText.slice(0, 24).replace(/\n/g, " "), hidden: Math.round(hidden), over: Math.round(over), bh: Math.round(b.height), rail: Math.round(e.closest(".novel-choice-rail").getBoundingClientRect().height), cards: document.querySelectorAll(".novel-choice-rail .choice-card").length }); } return o; });
    for (const x of r) { count[`${w}x${h}`] = (count[`${w}x${h}`] ?? 0) + 1; if ((x.hidden > x.bh / 2 || x.over > x.bh / 2) && x.bh < h) bad.push({ f: f.slice(0, 4), w, h, ...x }); }
  }
  await ctx.close();
}
const by = {}; for (const b of bad) by[`${b.w}x${b.h}`] = (by[`${b.w}x${b.h}`] ?? 0) + 1; const sum = {}; for (const [w, h] of sizes) sum[`${w}x${h}`] = `${bad.filter((b) => b.w === w && b.h === h).length}/${count[`${w}x${h}`]}`;
console.log("events", events, "more than half below the window after focus:", JSON.stringify(sum)); console.log(bad.slice(0, 12).map((b) => JSON.stringify(b)).join("\n")); fs.writeFileSync(out, JSON.stringify({ events, count, bad })); await browser.close();
