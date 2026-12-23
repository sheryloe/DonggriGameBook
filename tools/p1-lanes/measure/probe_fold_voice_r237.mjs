// r237 (USER-20261204-P1-R237-FOLD-VOICE-PRICE, rubric 26): when does the event body fold, and what is the voice doing at that moment?
// Real app, real recordings, one journey from a chapter save (first card of every event, first card of every fight). Per EVENT screen an in-page poller (every 50 ms) logs the state of [data-body-fold] on the event <main>
// ("voice" = text done, waiting for the recording; "closed" = folded; "open" = shown; none = not foldable), the number of non-looping (voice) audio elements playing, scrollY and the page height. A play() hook logs every
// voice start with the fold state at that moment (a start while "closed" = a recording that plays from a folded block).
//   node probe_fold_voice_r237.mjs <url> <saveFile> <outDir> <tag> [w=375] [h=812] [maxEvents=40] [reader=rest|follow] [voice=on|off] [large=0|1]
//   reader=follow: while the event types and the recording plays the page is scrolled to keep the newest line in view (the reader who reads along); rest: no scroll.
// Output: fold_<tag>.json (per event), summary line at the end.
import { chromium, webkit, devices } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveFile, outDir, tag, w = "375", h = "812", maxEventsArg = "40", reader = "rest", voice = "on", large = "0"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const ENGINE = process.env.ENGINE ?? "chromium";
const browser = ENGINE === "webkit" ? await webkit.launch({ headless: true }) : await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext(ENGINE === "webkit" ? { ...devices["iPhone 13"], viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 2 } : { viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript(({ v, voiceOn, largeOn }) => {
  if (!sessionStorage.getItem("s")) {
    localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("s", "1");
    localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen");
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: largeOn ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: true }));
    if (!voiceOn) localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 1, sfx: 1, voice: 0 }));
  }
}, { v: raw, voiceOn: voice === "on", largeOn: large === "1" });
await ctx.addInitScript(() => {
  window.__aud = []; window.__plays = []; window.__fold = []; window.__t0 = Date.now();
  const op = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...a) {
    if (!window.__aud.includes(this)) window.__aud.push(this);
    const m = document.querySelector("main.event-screen");
    window.__plays.push({ t: Date.now() - window.__t0, src: (this.currentSrc || this.src || "").split("/").pop().slice(0, 60), loop: this.loop, vol: Math.round(this.volume * 100) / 100, ev: m?.dataset.eventId ?? null, fold: m?.dataset.bodyFold ?? null });
    return op.apply(this, a);
  };
  const voicePlaying = () => window.__aud.filter((x) => !x.loop && !x.paused && !x.ended && x.volume > 0).map((x) => (x.currentSrc || x.src || "").split("/").pop().slice(0, 40));
  window.__voicePlaying = voicePlaying;
  let prev = null;
  setInterval(() => {
    const m = document.querySelector("main.event-screen"); if (!m) { prev = null; return; }
    const st = { ev: m.dataset.eventId, fold: m.dataset.bodyFold ?? null };
    const vp = voicePlaying();
    if (!prev || prev.ev !== st.ev || prev.fold !== st.fold) {
      const cards = [...document.querySelectorAll(".novel-choice-card, .choice-card")]; const c = cards[0]; const cr = c ? c.getBoundingClientRect() : null;
      window.__fold.push({ t: Date.now() - window.__t0, ev: st.ev, from: prev && prev.ev === st.ev ? prev.fold : "(new)", to: st.fold, voiceN: vp.length, voice: vp.slice(0, 2), scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, innerH: innerHeight, cardTop: cr && cr.width > 0 ? Math.round(cr.top + scrollY) : null, typing: document.querySelectorAll(".event-copy .typing-cursor").length });
    }
    prev = st;
  }, 50);
});
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160))); page.on("console", (m) => { if (m.type() === "error") errors.push(String(m.text()).slice(0, 160)); });
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
const d = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await d.count()) await d.click().catch(() => {});
await sleep(900);
const screenId = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
const events = []; const seen = new Set(); const maxEvents = Number(maxEventsArg);
const BLANK = () => page.evaluate(() => {
  // content visible at the bottom of the window: the lowest bottom of any visible element of the event layout, clipped to the window; blank = window height - that
  const els = [...document.querySelectorAll(".event-layout *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && r.top < innerHeight && r.bottom > 0 && getComputedStyle(e).visibility !== "hidden"; });
  const lowest = els.reduce((m, e) => Math.max(m, Math.min(innerHeight, e.getBoundingClientRect().bottom)), 0);
  const first = [...document.querySelectorAll(".event-copy .scene-block")].find((e) => e.getBoundingClientRect().height > 2);
  const paras = [...document.querySelectorAll(".event-copy .scene-block p")].filter((e) => { const r = e.getBoundingClientRect(); return r.height > 2 && r.bottom > 0 && r.top < innerHeight; }).length;
  return { blank: Math.max(0, Math.round(innerHeight - lowest)), docH: document.documentElement.scrollHeight, scrollY: Math.round(scrollY), paragraphsInView: paras, firstBlockTop: first ? Math.round(first.getBoundingClientRect().top) : null };
});
for (let i = 0; i < 700 && events.length < maxEvents; i += 1) {
  const s = await screenId();
  if (s === "RESULT" || s === "FAILURE") { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) { await b.click().catch(() => {}); await sleep(700); if (/CH05/.test(saveFile) || s === "FAILURE") break; continue; } break; }
  if (s === "EVENT") {
    const title = await page.evaluate(() => (document.querySelector(".event-screen h1")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 40));
    const id = await page.evaluate(() => document.querySelector("main.event-screen")?.dataset.eventId ?? "");
    const key = id + "|" + title;
    if (!seen.has(key)) {
      seen.add(key);
      const t0 = Date.now(); let settledAt = null; let lastVoiceAt = Date.now(); let beforeFold = null; let scrollWhenSettled = null;
      while (Date.now() - t0 < 75000) {
        const st = await page.evaluate(() => ({ fold: document.querySelector("main.event-screen")?.dataset.bodyFold ?? null, voice: window.__voicePlaying().length, typing: document.querySelectorAll(".event-copy .typing-cursor").length, skip: !!document.querySelector(".event-reveal-skip"), cards: document.querySelectorAll(".novel-choice-card, .choice-card").length }));
        if (st.voice > 0) lastVoiceAt = Date.now();
        if (reader === "follow" && (st.typing > 0 || st.voice > 0 || st.fold === "voice")) {
          // the reader scrolls with the wheel (a real wheel event, which the app counts as the reader's own scroll); reader=follow-script scrolls with scrollBy (script only)
          const delta = await page.evaluate(() => { const cs = [...document.querySelectorAll(".event-copy .typing-cursor")]; const c = cs.pop(); const ps = [...document.querySelectorAll(".event-copy .scene-block")].filter((e) => e.getBoundingClientRect().height > 2); const el = c ?? ps.pop(); if (!el) return 0; const r = el.getBoundingClientRect(); return r.bottom > innerHeight - 50 ? Math.round(r.bottom - innerHeight + 120) : 0; });
          if (delta > 0) { await page.mouse.move(Number(w) / 2, Number(h) / 2); await page.mouse.wheel(0, delta); }
        }
        if (reader === "follow-script" && (st.typing > 0 || st.voice > 0 || st.fold === "voice")) {
          await page.evaluate(() => { const cs = [...document.querySelectorAll(".event-copy .typing-cursor")]; const c = cs.pop(); const ps = [...document.querySelectorAll(".event-copy .scene-block")].filter((e) => e.getBoundingClientRect().height > 2); const el = c ?? ps.pop(); if (!el) return; const r = el.getBoundingClientRect(); if (r.bottom > innerHeight - 50) scrollBy(0, r.bottom - innerHeight + 120); });
        }
        if (!beforeFold && st.fold === "voice") beforeFold = await BLANK();
        const resolved = st.fold === "closed" || (st.fold === "open") || (st.fold === null && !st.skip && st.typing === 0 && st.cards > 0);
        if (resolved && Date.now() - lastVoiceAt > 700) { settledAt = Date.now() - t0; scrollWhenSettled = await BLANK(); break; }
        await sleep(120);
      }
      const log = await page.evaluate((idv) => window.__fold.filter((x) => x.ev === idv), id);
      const plays = await page.evaluate((idv) => window.__plays.filter((x) => x.ev === idv && !x.loop), id);
      const closedAt = log.find((x) => x.to === "closed");
      const entry = { step: i, id, title, settledMs: settledAt, final: scrollWhenSettled, beforeFold, log, plays: plays.map((p) => ({ t: p.t, src: p.src, fold: p.fold })), foldedWhilePlaying: closedAt ? closedAt.voiceN : null, playsWhileClosed: plays.filter((p) => p.fold === "closed").length, foldKinds: [...new Set(log.map((x) => x.to))] };
      events.push(entry);
      fs.writeFileSync(path.join(outDir, `fold_${tag}.json`), JSON.stringify({ tag, url, w, h, reader, voice, large, events, errors }, null, 1));
    }
    const enabled = page.locator(".choice-card:not([disabled]):not(.is-unavailable)"); const n = await enabled.count();
    if (n) { const c = enabled.first(); await page.evaluate(() => scrollTo(0, 0)); await c.click().catch(() => {}); await sleep(250); if ((await screenId()) === "EVENT") await c.click({ timeout: 1500 }).catch(() => {}); }
    else { const o = page.locator('[data-testid="outcome-progression-control"]:not([disabled])').first(); if (await o.count()) await o.click().catch(() => {}); else { const sk = page.locator(".event-reveal-skip").first(); if (await sk.count()) await sk.click().catch(() => {}); else { const bd = page.locator(".event-choice-band button").first(); if (await bd.count()) await bd.click().catch(() => {}); } } }
    await sleep(500); continue;
  }
  if (s === "BATTLE") { const c = page.locator(".bp-card:not([disabled])").first(); if (await c.count()) await c.click().catch(() => {}); else { const rc = page.locator(".bp-recovery-card:not([disabled])").first(); if (await rc.count()) await rc.click().catch(() => {}); } await sleep(450); continue; }
  const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(300); continue; }
  if (s === "CHAPTER_MAP") { await sleep(500); const cur = page.locator('button[data-map-open-current="true"].primary-action:not([disabled])').first(); if (await cur.count()) { await cur.click().catch(() => {}); await sleep(700); continue; } const nodes = await page.evaluate(() => [...document.querySelectorAll("button[data-map-node-id]")].map((b, i) => ({ i, d: b.disabled, cur: b.classList.contains("current"), vis: b.classList.contains("visited") }))); const t = nodes.find((n) => !n.d && !n.cur && !n.vis) ?? nodes.find((n) => !n.d && !n.cur); if (t) { await page.locator("button[data-map-node-id]").nth(t.i).click().catch(() => {}); await sleep(700); continue; } }
  if (s === "SAFEHOUSE") { const pb = page.locator("button.primary-action:not([disabled])").first(); if (await pb.count()) await pb.click().catch(() => {}); else await page.getByRole("button", { name: "지도로 나가기", exact: true }).click().catch(() => {}); await sleep(600); continue; }
  const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click().catch(() => {}); await sleep(600);
}
const folded = events.filter((e) => e.foldKinds.includes("closed")); const kept = events.filter((e) => e.foldKinds.includes("voice") && !e.foldKinds.includes("closed"));
const sum = { tag, w, h, reader, voice, events: events.length, foldable: events.filter((e) => e.foldKinds.some((k) => k === "voice" || k === "closed" || k === "open")).length, folded: folded.length, foldedWhilePlaying: folded.filter((e) => (e.foldedWhilePlaying ?? 0) > 0).length, playsWhileClosed: events.reduce((a, e) => a + e.playsWhileClosed, 0), voicePlays: events.reduce((a, e) => a + e.plays.length, 0), keptOpenAfterVoice: kept.length, maxBlankAfterFold: Math.max(0, ...folded.map((e) => e.final?.blank ?? 0)), foldedWithScroll: folded.filter((e) => (e.final?.scrollY ?? 0) > 4).length, errors: errors.length };
fs.writeFileSync(path.join(outDir, `fold_${tag}.json`), JSON.stringify({ tag, url, w, h, reader, voice, large, summary: sum, events, errors }, null, 1));
console.log(JSON.stringify(sum));
await browser.close();
console.log("finished");
