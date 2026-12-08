// r229 (rubric 42/47): the BGM start/stop calls that overlap, issued directly on the app's own audio module (the exact module URL the page loaded, so the state is the app's), with a play() that stays pending PENDING_MS while the file
// "loads" (emulated: the promise settles late, a pause() before that rejects it with AbortError as the media spec says; the element itself plays at once). Scenarios, each 8 times with random gaps:
//   same   - the same track asked twice (0 / 30 / 150 ms apart): one element must be playing afterwards
//   swap   - track X, then track Y 40..300 ms later: only Y playing afterwards
//   stop   - track X, then stopStoryBgm() 40..400 ms later (a scene left while its music was still starting): nothing playing afterwards
//   again  - track X, restartStoryBgm(X) 40..400 ms later: X playing afterwards
// Counted: every rejected play() on a loop element (AbortError and others), elements playing, audible (volume > 0) and moving at the end.
// Usage: node probe_bgm_calls_r229.mjs <url> <outJson> [engine=chromium|webkit] [pendingMs=600] [seed=1]
import { chromium, webkit, devices } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, outFile, engine = "chromium", pendingArg = "600", seedArg = "1"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = engine === "webkit" ? await webkit.launch({ headless: true }) : await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext(engine === "webkit" ? { ...devices["iPhone 13"] } : { viewport: { width: 375, height: 812 } });
const page = await ctx.newPage();
await page.addInitScript(({ pendingMs, seed }) => {
  localStorage.setItem("donggri-part1-onboarding-v1", "seen");
  let s = seed >>> 0; window.__rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  window.__aud = { rej: [], plays: 0 }; window.__bgmEls = new Set();
  window.__bgmNow = () => [...window.__bgmEls].map((el) => ({ src: (el.currentSrc || el.src || "").split("/").pop(), paused: el.paused, t: Math.round(el.currentTime * 100) / 100, vol: Math.round(el.volume * 100) / 100, ended: el.ended }));
  const origPlay = HTMLMediaElement.prototype.play; const origPause = HTMLMediaElement.prototype.pause;
  HTMLMediaElement.prototype.pause = function () { if (this.__pendingReject) { const r = this.__pendingReject; this.__pendingReject = null; r(new DOMException("The play() request was interrupted by a call to pause().", "AbortError")); } return origPause.apply(this, arguments); };
  HTMLMediaElement.prototype.play = function () {
    window.__aud.plays += 1; if (this.loop) window.__bgmEls.add(this);
    const src = (this.currentSrc || this.src || "").split("/").pop();
    let p = origPlay.apply(this, arguments);
    if (this.loop && pendingMs > 0) { const real = p; const el = this; p = new Promise((resolve, reject) => { el.__pendingReject = reject; setTimeout(() => { if (el.__pendingReject === reject) { el.__pendingReject = null; real.then(resolve, reject); } }, pendingMs * (0.4 + window.__rnd() * 1.2)); }); }
    p.catch((e) => { window.__aud.rej.push({ src, loop: this.loop, err: String(e && e.name) }); });
    return p;
  };
}, { pendingMs: Number(pendingArg), seed: Number(seedArg) });
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
await page.mouse.click(5, 5).catch(() => {});
await sleep(600);
const res = await page.evaluate(async () => {
  const urls = performance.getEntriesByType("resource").map((e) => e.name);
  const find = (frag) => urls.find((u) => u.includes(frag) && /\.tsx?(\?|$)/.test(u));
  const bgmUrl = find("/utils/bgm"); const audioUrl = find("/utils/audio");
  const bgm = await import(/* @vite-ignore */ bgmUrl); const audio = await import(/* @vite-ignore */ audioUrl);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const rnd = window.__rnd; const pick = (n) => Math.floor(rnd() * n);
  const X = { chapterId: "CH03", screen: "map" }, Y = { chapterId: "CH03", screen: "safehouse" }, Z = { chapterId: "CH02", screen: "map" };
  const srcOf = (cue) => bgm.resolvePart1BgmCue(cue).src;
  const out = {};
  const scenarios = {
    same: async () => { const gap = [0, 30, 150][pick(3)]; const a = bgm.startPart1Bgm(X); await sleep(gap); const b = bgm.startPart1Bgm(X); await Promise.all([a, b]); },
    swap: async () => { const a = bgm.startPart1Bgm(X); await sleep(40 + pick(260)); const b = bgm.startPart1Bgm(rnd() < 0.5 ? Y : Z); await Promise.all([a, b]); },
    stop: async () => { const a = bgm.startPart1Bgm(X); await sleep(40 + pick(360)); audio.stopStoryBgm(); await a; },
    again: async () => { const a = bgm.startPart1Bgm(X); await sleep(40 + pick(360)); const b = audio.restartStoryBgm(srcOf(X)); await Promise.all([a, b]); },
  };
  for (const [name, run] of Object.entries(scenarios)) {
    const rows = [];
    for (let i = 0; i < 8; i += 1) {
      audio.stopStoryBgm(); await sleep(1500);
      const before = window.__aud.rej.length;
      await run();
      await sleep(2600);
      const a = window.__bgmNow(); await sleep(900); const b = window.__bgmNow();
      const live = b.filter((e) => !e.paused && !e.ended);
      const audible = live.filter((e) => e.vol > 0);
      const moving = audible.length > 0 && audible.every((e) => { const prev = a.find((x) => x.src === e.src && !x.paused); return prev && e.t !== prev.t; });
      rows.push({ i, aborts: window.__aud.rej.slice(before).filter((r) => r.err === "AbortError").length, other: window.__aud.rej.slice(before).filter((r) => r.err !== "AbortError").length, playing: live.length, audible: audible.length, moving, tracks: live.map((e) => e.src) });
    }
    out[name] = rows;
  }
  return out;
});
const summary = Object.fromEntries(Object.entries(res).map(([k, rows]) => [k, { aborts: rows.reduce((n, r) => n + r.aborts, 0), other: rows.reduce((n, r) => n + r.other, 0), expectPlaying: k === "stop" ? "0" : "1", playingCounts: rows.map((r) => r.playing).join(""), audibleMoving: rows.every((r) => (k === "stop" ? r.playing === 0 : r.audible === 1 && r.moving)) }]));
fs.writeFileSync(outFile, JSON.stringify({ engine, pendingMs: Number(pendingArg), res, summary }, null, 1));
console.log(JSON.stringify({ engine, pendingMs: Number(pendingArg), summary }));
await browser.close();
