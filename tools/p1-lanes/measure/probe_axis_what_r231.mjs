// r231 (rubric 10): the first time a route axis value moves, the map says what an axis is. Scenario (DEV store, CH01 save): the axis flag is cleared, the archive event is opened and its first choice (sets route.truth) is picked, the outcome is
// pressed through until the map shows; the map's 「방금:」 line (above the board and in the bar), the one-sentence meaning (data-map-axis-what / data-map-bar-axis-what), the bar height, whether the current node and the place description stay clear of the bar are read.
// Then the same again with another axis-moving choice (ROOFTOP_SIGNAL, the choice that sets route.truth to silence) once the flag is set: only the short tail 「· 결말이 읽는 값」 must show, no extra sentence.
// Usage: node probe_axis_what_r231.mjs <devUrl> <ch01Save.json> <outJson> [widths=320,375,360L]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, widths = "320,375,360L"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SIZES = { "375": [375, 812, 0], "360": [360, 740, 0], "320": [320, 640, 0], "360L": [360, 740, 1] };
const raw = fs.readFileSync(saveFile, "utf8");
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
async function mapState(page) {
  return page.evaluate(() => {
    const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); if (b.width < 1 || b.height < 1) return null; return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
    const txt = (s) => { const e = document.querySelector(s); return e ? e.innerText.replace(/\s+/g, " ").trim() : null; };
    const hud = rc(document.querySelector(".hud-container")); const hudB = hud ? hud.bottom : 0;
    const bar = document.querySelector(".map-mobile-next"); const barShown = bar?.dataset.mapMobileNext === "shown"; const barR = bar ? bar.getBoundingClientRect() : null; const limit = barShown && barR ? barR.top : H;
    const d = rc(document.querySelector(".map-current-description")); const cur = rc(document.querySelector("button[data-map-node-id].current"));
    const inWin = (r) => !!r && r.top >= hudB && r.bottom <= limit;
    return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), H, scrollY: Math.round(scrollY), barShown, barH: barR ? Math.round(barR.height) : null, barTop: barR ? Math.round(barR.top) : null,
      barAxes: txt("[data-map-bar-axes]"), barLast: txt("[data-map-bar-axis-last]"), barWhat: txt("[data-map-bar-axis-what]"), aboveAxes: txt("[data-map-route-axes]"), aboveWhat: txt("[data-map-axis-what]"),
      descIn: inWin(d), curIn: inWin(cur), descBarOverlap: d && barR && barShown ? Math.max(0, Math.min(d.bottom, barR.bottom) - Math.max(d.top, barR.top)) : 0, overX: document.documentElement.scrollWidth - innerWidth, flag: localStorage.getItem("donggri-part1-axis-explained-v1") };
  });
}
async function pressThrough(page, eventId, choiceId) {
  await page.evaluate((e) => { const s = window.__part1Store.getState(); s.setScreen("EVENT"); s.setEvent(e); }, eventId); await sleep(1500);
  { const skip = page.locator(".event-reveal-skip"); if (await skip.count()) { await skip.first().click({ timeout: 1000 }).catch(() => {}); await sleep(500); } }
  for (let i = 0; i < 40 && (await page.locator(".choice-card.is-locked").count()); i += 1) await sleep(400);
  const card = page.locator(`.choice-card[data-choice-id="${choiceId}"]`).first();
  if (!(await card.count())) return { ok: false, why: "no card" };
  await card.click({ timeout: 4000 }).catch(() => {}); await sleep(700);
  for (let i = 0; i < 30; i += 1) {
    const scr = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
    if (scr === "CHAPTER_MAP") break;
    const oc = page.locator('[data-testid="outcome-progression-control"]'); if (await oc.count()) { await oc.first().click({ timeout: 2000 }).catch(() => {}); await sleep(800); continue; }
    const pr = page.locator("button.primary-action:not([disabled])").first(); if (await pr.count()) { await pr.click({ timeout: 2000 }).catch(() => {}); await sleep(800); continue; }
    await sleep(500);
  }
  await sleep(2200);
  return { ok: true };
}
for (const wk of widths.split(",")) {
  const [w, h, large] = SIZES[wk];
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__a")) { sessionStorage.setItem("__a", "1"); localStorage.setItem(k, v); localStorage.removeItem("donggri-part1-axis-explained-v1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false })); } }, { k: KEY, v: raw, large });
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e.message).slice(0, 120)));
  await page.goto(url, { waitUntil: "load" }); await sleep(2500);
  for (let i = 0; i < 16; i += 1) { const c = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await c.count()) { await c.click().catch(() => {}); break; } await sleep(400); }
  await sleep(2500);
  const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
  const before = await mapState(page);
  const r1 = await pressThrough(page, "EV_CH01_ARCHIVE_DECISION", "ch01_archive_open");
  const first = await mapState(page); await page.screenshot({ path: outFile.replace(/\.json$/, "") + `_${wk}_first.png` });
  // a second axis-moving choice (the flag is set now; the map is mounted again): only the short tail may show, no extra sentence
  const r2 = await pressThrough(page, "EV_CH01_ROOFTOP_SIGNAL", "ch01_signal_cut_broadcast");
  const again = await mapState(page); await page.screenshot({ path: outFile.replace(/\.json$/, "") + `_${wk}_again.png` });
  const rec = { wk, before, r1, first, r2, again, errs }; out.push(rec); console.log(JSON.stringify({ wk, r1, firstLast: first.barLast, firstWhat: first.barWhat, aboveWhat: first.aboveWhat, barH: first.barH, barShown: first.barShown, descIn: first.descIn, curIn: first.curIn, overlap: first.descBarOverlap, overX: first.overX, flagAfter: first.flag, againLast: again.barLast, againWhat: again.barWhat, againBarH: again.barH, errs }));
  await ctx.close();
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await browser.close();
