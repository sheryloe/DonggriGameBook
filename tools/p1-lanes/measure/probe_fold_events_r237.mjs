// r237: like probe_fold_voice_r237.mjs but opens the listed events with the DEV store (env EVENTS=id,id,...) instead of walking a chapter; reader=rest|follow (follow scrolls with real wheel events).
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
const events = []; const maxEvents = 99; const ids = (process.env.EVENTS ?? "").split(",").filter(Boolean);
const BLANK = () => page.evaluate(() => ({ docH: document.documentElement.scrollHeight, scrollY: Math.round(scrollY), innerH: innerHeight }));
for (const id of ids) {
  await page.evaluate((id) => { const st = window.__part1Store; const s = st.getState(); st.setState({ currentScreenId: "EVENT", currentEventId: id, battleState: null, completedEvents: s.completedEvents.filter((e) => e !== id) }); window.scrollTo(0, 0); }, id);
  await sleep(900);
  const t0 = Date.now(); let settledAt = null; let lastVoiceAt = Date.now(); let final = null;
  while (Date.now() - t0 < 80000) {
    const st = await page.evaluate(() => ({ fold: document.querySelector("main.event-screen")?.dataset.bodyFold ?? null, voice: window.__voicePlaying().length, typing: document.querySelectorAll(".event-copy .typing-cursor").length, skip: !!document.querySelector(".event-reveal-skip"), cards: document.querySelectorAll(".novel-choice-card, .choice-card").length }));
    if (st.voice > 0) lastVoiceAt = Date.now();
    if (reader === "follow" && (st.typing > 0 || st.voice > 0 || st.fold === "voice")) {
      const delta = await page.evaluate(() => { const ps = [...document.querySelectorAll(".event-copy .scene-block, .ch01-key-lines p")].filter((e) => e.getBoundingClientRect().height > 2); const el = ps.pop(); if (!el) return 0; const r = el.getBoundingClientRect(); return r.bottom > innerHeight - 50 ? Math.round(r.bottom - innerHeight + 120) : 0; });
      if (delta > 0) { await page.mouse.move(Number(w) / 2, Number(h) / 2); await page.mouse.wheel(0, delta); }
    }
    const resolved = st.fold === "closed" || st.fold === "open" || (st.fold === null && !st.skip && st.typing === 0 && st.cards > 0);
    if (resolved && Date.now() - lastVoiceAt > 900) { settledAt = Date.now() - t0; await sleep(500); final = await BLANK(); break; }
    await sleep(120);
  }
  const log = await page.evaluate((idv) => window.__fold.filter((x) => x.ev === idv), id);
  const plays = await page.evaluate((idv) => window.__plays.filter((x) => x.ev === idv && !x.loop), id);
  const closedAt = log.find((x) => x.to === "closed");
  events.push({ id, settledMs: settledAt, final, log, plays: plays.map((p) => ({ t: p.t, src: p.src, fold: p.fold })), foldedWhilePlaying: closedAt ? closedAt.voiceN : null, playsWhileClosed: plays.filter((p) => p.fold === "closed").length, foldKinds: [...new Set(log.map((x) => x.to))] });
  fs.writeFileSync(path.join(outDir, `fold_${tag}.json`), JSON.stringify({ tag, url, w, h, reader, voice, events, errors }, null, 1));
}
const folded = events.filter((e) => e.foldKinds.includes("closed")); const kept = events.filter((e) => e.foldKinds.includes("voice") && !e.foldKinds.includes("closed"));
const sum = { tag, w, h, reader, voice, events: events.length, foldable: events.filter((e) => e.foldKinds.some((k) => k === "voice" || k === "closed" || k === "open")).length, folded: folded.length, foldedWhilePlaying: folded.filter((e) => (e.foldedWhilePlaying ?? 0) > 0).length, playsWhileClosed: events.reduce((a, e) => a + e.playsWhileClosed, 0), voicePlays: events.reduce((a, e) => a + e.plays.length, 0), keptOpenAfterVoice: kept.length, maxBlankAfterFold: Math.max(0, ...folded.map((e) => e.final?.blank ?? 0)), foldedWithScroll: folded.filter((e) => (e.final?.scrollY ?? 0) > 4).length, errors: errors.length };
fs.writeFileSync(path.join(outDir, `fold_${tag}.json`), JSON.stringify({ tag, url, w, h, reader, voice, large, summary: sum, events, errors }, null, 1));
console.log(JSON.stringify(sum));
await browser.close();
console.log("finished");
