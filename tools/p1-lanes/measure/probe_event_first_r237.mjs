// r237 (copy of probe_event_first_r230.mjs): the voice channel is at 0 (env VOICE=on keeps it on) and the measure waits until [data-body-fold] has left "voice" (the fold waits for the scene's recording; muted it is released 0.9 s after the scene opens): this is the at-rest state after the recording.
// r230 (rubric 26): how many event screens show their first choice card inside the first window at rest, per chapter and phone width.
// Per width x chapter: seed a chapter save (it carries a valid 「방금 선택」 receipt), continue, then open every event that has choices with setEvent (DEV store), wait until the
// text is fully shown (textSpeed instant), and measure: HUD height, receipt band height, first card top/bottom against the window, which parts sit above the card.
// Usage: node probe_event_first_r230.mjs <url> <outJson> [widths=375,320] [chapters=CH01,CH02,CH03,CH04,CH05] [saveDir]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, outFile, widths = "375,320", chapters = "CH01,CH02,CH03,CH04,CH05", saveDir = "F:/temp/eval-5000-r228/runs/f_m375_first"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SIZES = { "375": [375, 812, 0], "360": [360, 740, 0], "320": [320, 640, 0], "360L": [360, 740, 1], "412": [412, 915, 0], "390": [390, 844, 0] };
const browser = await chromium.launch({ headless: true });
const out = [];
const MEASURE = () => {
  const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); if (b.width < 1 || b.height < 1) return null; return { top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY), h: Math.round(b.height) }; };
  const card = rc(document.querySelector(".novel-choice-card, .choice-card"));
  const hud = rc(document.querySelector(".hud-container")); const rec = rc(document.querySelector(".last-choice-receipt"));
  const strip = rc(document.querySelector(".part1-receipt-strip")); const dock = rc(document.querySelector(".screen-dock-row"));
  const title = rc(document.querySelector(".event-title")); const copy = rc(document.querySelector(".event-copy"));
  const cards = document.querySelectorAll(".novel-choice-card, .choice-card").length;
  return { H, w: innerWidth, scrollY: Math.round(scrollY), card, cards, hud, rec, strip, dock, title, copy, ox: document.documentElement.scrollWidth - innerWidth, screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") };
};
for (const wk of widths.split(",")) {
  const [w, h, large] = SIZES[wk];
  for (const ch of chapters.split(",")) {
    const raw = fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8");
    const chapterJson = JSON.parse(fs.readFileSync(`G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/${ch.toLowerCase()}.json`, "utf8"));
    const events = chapterJson.events.filter((e) => (e.choices ?? []).length > 0).map((e) => e.event_id);
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript((v) => { window.__VOICE_ON = v; }, process.env.VOICE === "on");
    const page = await ctx.newPage();
    const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
    await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); if (!window.__VOICE_ON) localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 1, sfx: 1, voice: 0 })); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: large === 1 ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { k: KEY, v: raw, large });
    await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
    const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
    await sleep(2500);
    const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(800); }
    for (const id of events) {
      await page.evaluate((id) => { const st = window.__part1Store; const s = st.getState(); st.setState({ currentScreenId: "EVENT", currentEventId: id, battleState: null, completedEvents: s.completedEvents.filter((e) => e !== id) }); window.scrollTo(0, 0); }, id);
      await sleep(700);
      const skip = page.locator(".event-reveal-skip"); if (await skip.count()) { await skip.first().click({ timeout: 1000 }).catch(() => {}); await sleep(700); }
      { const tw = Date.now(); while (Date.now() - tw < 4000 && (await page.evaluate(() => document.querySelector("main.event-screen")?.dataset.bodyFold === "voice"))) await sleep(150); }
      await page.evaluate(() => window.scrollTo(0, 0)); await sleep(250);
      const m = await page.evaluate(MEASURE); m.foldState = await page.evaluate(() => document.querySelector("main.event-screen")?.dataset.bodyFold ?? null);
      const row = { wk, ch, id, ...m };
      row.cardIn = !!m.card && m.card.top < m.H; row.cardFull = !!m.card && m.card.bottom <= m.H;
      out.push(row);
    }
    const mine = out.filter((o) => o.wk === wk && o.ch === ch && o.screen === "EVENT");
    console.log(JSON.stringify({ wk, ch, events: events.length, onEvent: mine.length, cardIn: mine.filter((o) => o.cardIn).length, cardFull: mine.filter((o) => o.cardFull).length, hud: mine[0]?.hud?.h, rec: mine[0]?.rec?.h ?? null, errors: errors.length }));
    await ctx.close();
  }
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
for (const wk of widths.split(",")) {
  const ok = out.filter((o) => o.wk === wk && o.screen === "EVENT" && o.cards > 0);
  console.log(JSON.stringify({ wk, n: ok.length, cardIn: ok.filter((o) => o.cardIn).length, pct: Math.round(100 * ok.filter((o) => o.cardIn).length / Math.max(1, ok.length)), cardFull: ok.filter((o) => o.cardFull).length, ox: ok.filter((o) => o.ox > 0).length }));
}
await browser.close();
