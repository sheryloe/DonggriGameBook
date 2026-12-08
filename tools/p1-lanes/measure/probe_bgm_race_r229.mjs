// r229 (rubric 42/47): WebKit BGM AbortError race. The r228 preview run (WebKit iPhone profile) counted 3 AbortError rejections of BGM play() (P1_BGM_07 / 01 / 07), each time with the same track already
// playing on another element 1.5 s later: a start request for a track whose own start was still pending made a second element, and the first one was paused (retired) with its play() promise still pending.
// This probe presses the same paths over and over — screens that ask for music (map, safehouse, battle) switched at random gaps, the same screen entered twice in a row, stop and restart — and reports,
// for every BGM element (loop = true), each rejected play() with its error name, plus the music state after the last switch (one element playing, audible, moving).
// Usage: node probe_bgm_race_r229.mjs <url> <saveFile> <outJson> [engine=webkit|chromium] [rounds=60] [seed=1]
import { chromium, webkit, devices } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, engine = "webkit", roundsArg = "60", seedArg = "1"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let rs = Number(seedArg) >>> 0; const rnd = () => { rs = (rs + 0x6d2b79f5) | 0; let t = Math.imul(rs ^ (rs >>> 15), 1 | rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const browser = engine === "webkit" ? await webkit.launch({ headless: true }) : await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext(engine === "webkit" ? { ...devices["iPhone 13"] } : { viewport: { width: 375, height: 812 } });
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160))); page.on("console", (m) => { if (m.type() === "error") errors.push("console:" + m.text().slice(0, 160)); });
const raw = fs.readFileSync(saveFile, "utf8");
// A phone loads the music over a network: every BGM request waits DELAY_MS (env, default 600) +- before it is answered, so a start request stays pending for a while (the DEV server answers at once, which hides the race).
const DELAY = Number(process.env.DELAY_MS ?? 600);
if (DELAY > 0) await page.route(/\/generated\/audio\/bgm\//, async (route) => { await sleep(Math.floor(DELAY * (0.4 + rnd() * 1.2))); await route.continue().catch(() => {}); });
await page.addInitScript(({ k, v, pendingMs }) => {
  if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); }
  window.__aud = { rej: [], plays: 0 }; window.__bgmEls = new Set();
  window.__bgmNow = () => [...window.__bgmEls].map((el) => ({ src: (el.currentSrc || el.src || "").split("/").pop(), paused: el.paused, t: Math.round(el.currentTime * 100) / 100, vol: Math.round(el.volume * 100) / 100, ended: el.ended }));
  const origPlay = HTMLMediaElement.prototype.play;
  const origPause = HTMLMediaElement.prototype.pause;
  // PENDING_MS (env): emulates a play() that stays pending while the file loads (what the evaluation's WebKit run had on the network): the promise settles after PENDING_MS, and a pause() before that rejects it with
  // an AbortError, the way the media element spec (and WebKit) does. The element itself plays at once, so the audible state is the real one.
  const PENDING = window.__PENDING_MS || 0;
  if (PENDING > 0) {
    HTMLMediaElement.prototype.pause = function () { if (this.__pendingReject) { const r = this.__pendingReject; this.__pendingReject = null; r(new DOMException("The play() request was interrupted by a call to pause().", "AbortError")); } return origPause.apply(this, arguments); };
  }
  HTMLMediaElement.prototype.play = function () {
    window.__aud.plays += 1; if (this.loop) window.__bgmEls.add(this);
    const src = (this.currentSrc || this.src || "").split("/").pop();
    let p = origPlay.apply(this, arguments);
    if (PENDING > 0 && this.loop) {
      const real = p; const el = this;
      p = new Promise((resolve, reject) => { el.__pendingReject = reject; const wait = PENDING * (0.4 + Math.random() * 1.2); setTimeout(() => { if (el.__pendingReject === reject) { el.__pendingReject = null; real.then(resolve, reject); } }, wait); });
    }
    if (p && p.catch) p.catch((e) => { window.__aud.rej.push({ src, loop: this.loop, err: String(e && e.name), at: Math.round(performance.now()) }); });
    return p;
  };
  window.__PENDING_MS = pendingMs;
}, { k: "donggri-part1-survival-save-v1", v: raw, pendingMs: Number(process.env.PENDING_MS ?? 0) });
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
await sleep(2500);
const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(800); }
const screens = ["CHAPTER_MAP", "SAFEHOUSE", "BATTLE", "BRIEFING"];
const log = [];
const rounds = Number(roundsArg);
for (let i = 0; i < rounds; i += 1) {
  const kind = rnd();
  const gap = rnd() < 0.5 ? Math.floor(rnd() * 120) : 150 + Math.floor(rnd() * 600);
  const step = await page.evaluate(({ kind }) => {
    const st = window.__part1Store.getState(); const run = window.__part1EventRunner;
    if (st.battleState?.active && kind > 0.35) { st.endBattle(); st.setScreen("CHAPTER_MAP"); return "battle->map"; }
    if (kind < 0.2) { st.setScreen("SAFEHOUSE"); return "safehouse"; }
    if (kind < 0.35) { st.setScreen("CHAPTER_MAP"); return "map"; }
    if (kind < 0.55) { try { st.endBattle(); run.startBattle("enc_ch03_tower_mid", {}); } catch (e) { return "battle-err"; } return "battle"; }
    if (kind < 0.75) { st.setScreen("CHAPTER_MAP"); queueMicrotask(() => st.setScreen("SAFEHOUSE")); return "map+safehouse"; }
    st.setScreen("CHAPTER_MAP"); return "map2";
  }, { kind });
  log.push({ i, step, gap }); await sleep(gap);
}
await page.evaluate(() => { const st = window.__part1Store.getState(); st.endBattle(); st.setScreen("CHAPTER_MAP"); });
await sleep(1500); const at15 = await page.evaluate(() => window.__bgmNow());
await sleep(2500); const at40 = await page.evaluate(() => window.__bgmNow());
const rej = await page.evaluate(() => window.__aud.rej); const plays = await page.evaluate(() => window.__aud.plays);
const debug = await page.evaluate(() => { const d = window.__part1AudioDebug; return d ? { failures: d.failures, blocking: d.blockingFailures, abortRetries: d.bgmAbortRetries, watchdog: d.bgmWatchdogRestarts, transitions: d.bgmTransitions, starts: d.bgmStarts, ctx: d.contextState } : null; });
const playing = at40.filter((e) => !e.paused && !e.ended && e.vol > 0);
const moving = playing.length > 0 && at15.some((a) => at40.some((b) => a.src === b.src && b.t !== a.t && !b.paused));
const result = { engine, rounds, plays, abortErrors: rej.filter((r) => r.err === "AbortError").length, rejections: rej, bgmPlayingEnd: playing.length, audibleMoving: moving, at40, errors, debug };
fs.writeFileSync(outFile, JSON.stringify({ ...result, log }, null, 1));
console.log(JSON.stringify({ engine, rounds, plays, abortErrors: result.abortErrors, otherRejections: rej.filter((r) => r.err !== "AbortError").length, bgmPlayingEnd: playing.length, audibleMoving: moving, errors: errors.length, debug }));
await browser.close();
