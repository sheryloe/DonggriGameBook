// r295: playback record. Every 50 ms: which BGM files sound and at which level (element volume × gain node), voice, hum, for a walk through saves.
// Reports overlap (two BGM files both above 25% of their steady level for more than 0.5 s), silence over 0.7 s, cuts (a level falling from > 50% to 0 within one 50 ms sample),
// ducking and recovery around voices, hidden tab, playback errors.
// Usage: node sound_record_r295.mjs <url> <outDir> [locked=1] [engine=webkit]     locked=1 keeps HTMLMediaElement.volume at 1, as iPhone Safari does
import fs from "node:fs";
import * as pw from "playwright";
import { newGame, readSave, resume, seed, SETTINGS, stepOnce, wait } from "./walk_r295.mjs";
const [url, out, ...rest] = process.argv.slice(2), opt = Object.fromEntries(rest.map((x) => x.split("=")));
fs.mkdirSync(out, { recursive: true });
const TRAIL = "F:/temp/eval-pair-r290/r290tmp/plain/trail/";
const engine = pw[opt.engine ?? "chromium"];
const browser = await engine.launch(engine === pw.chromium ? { args: ["--autoplay-policy=no-user-gesture-required"] } : {});

const hook = (locked) => {
  const S = window.__snd = { els: [], log: [], t0: performance.now(), errs: [] };
  const vol = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "volume");
  if (locked) Object.defineProperty(HTMLMediaElement.prototype, "volume", { configurable: true, get() { return 1; }, set() {} });
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { if (!S.els.includes(this)) S.els.push(this); const p = play.apply(this, arguments); p?.catch?.((e) => S.errs.push({ t: Math.round(performance.now()), name: e.name, src: this.src.split("/").pop(), msg: String(e.message).slice(0, 120) })); return p; };
  const gains = new WeakMap(), AC = window.AudioContext; // Playwright's WebKit on Windows has no WebAudio
  if (AC) { const make = AC.prototype.createMediaElementSource, link = AudioNode.prototype.connect;
  AC.prototype.createMediaElementSource = function (el) { const node = make.call(this, el); node.__el = el; return node; };
  AudioNode.prototype.connect = function (to) { if (this.__el && to instanceof GainNode) gains.set(this.__el, to); return link.apply(this, arguments); }; }
  setInterval(() => {
    S.els = S.els.filter((e) => !e.paused || e.__keep || performance.now() - (e.__seen ?? performance.now()) < 5000);
    const on = [];
    for (const e of S.els) { if (e.paused || e.ended) continue; e.__seen = performance.now(); const g = gains.get(e); on.push({ f: decodeURIComponent((e.currentSrc || e.src).split("/").pop()), k: /\/bgm\//.test(e.src) ? "bgm" : /\/tts\//.test(e.src) ? "voice" : /HUM/.test(e.src) ? "hum" : "sfx", v: +(vol.get.call(e) * (g ? g.gain.value : 1)).toFixed(4), g: g ? 1 : 0, r: e.readyState, ct: +e.currentTime.toFixed(2) }); }
    S.log.push({ t: Math.round(performance.now()), on, duck: window.__part1AudioDebug?.bgmDuckFactor ?? null, why: window.__part1AudioDebug?.bgmDuckReasons ?? [] });
  }, 50);
  // hidden tab on request (headless pages are never hidden by themselves)
  let hidden = false;
  Object.defineProperty(Document.prototype, "hidden", { configurable: true, get: () => hidden });
  Object.defineProperty(Document.prototype, "visibilityState", { configurable: true, get: () => (hidden ? "hidden" : "visible") });
  window.__hide = (v) => { hidden = v; document.dispatchEvent(new Event("visibilitychange")); };
};
const errors = [], report = [];
const page0 = async (save) => {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  await ctx.addInitScript(hook, opt.locked === "1");
  await seed(ctx, { ...SETTINGS, ...(save ? readSave(`${TRAIL}${save}.save.json`) : {}) });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`page ${e.message.slice(0, 160)}`)); page.on("console", (m) => { if (m.type() === "error") errors.push(`console ${m.text().slice(0, 160)}`); });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  return { ctx, page };
};
const analyse = (name, log, errs, marks) => {
  const steady = (f) => { const v = log.flatMap((s) => s.on.filter((o) => o.f === f).map((o) => o.v)); return Math.max(...v, 0.0001); };
  const level = new Map(); log.forEach((s) => s.on.forEach((o) => { if (o.k === "bgm" && !level.has(o.f)) level.set(o.f, steady(o.f)); }));
  let overlap = 0, longest = 0, from = null, silent = 0, worst = 0, worstAt = 0; const tracks = [];
  let started = false;
  for (let i = 1; i < log.length; i += 1) {
    const s = log[i], dt = s.t - log[i - 1].t, bgm = s.on.filter((o) => o.k === "bgm"), loud = bgm.filter((o) => o.v > level.get(o.f) * .25 * (s.duck ?? 1));
    if (new Set(loud.map((o) => o.f)).size > 1 || loud.length > 1) { from ??= s.t; longest = Math.max(longest, s.t - from); overlap += dt; } else from = null;
    const heard = bgm.some((o) => o.v > 0); if (heard) started = true;
    if (started && !heard && !s.hiddenMark) { silent += dt; if (silent > worst) { worst = silent; worstAt = s.t; } } else silent = 0;
    const main = bgm.sort((a, b) => b.v - a.v)[0]?.f; if (main && tracks.at(-1)?.f !== main) tracks.push({ f: main, t: s.t });
  }
  const cuts = [];
  for (let i = 1; i < log.length; i += 1) for (const o of log[i - 1].on) if (o.k === "bgm" && o.v > level.get(o.f) * .5 && !log[i].on.some((x) => x.k === "bgm" && x.f === o.f) && log[i].t - log[i - 1].t < 200) cuts.push({ f: o.f, t: log[i].t, v: o.v });
  const voiced = log.filter((s) => s.on.some((o) => o.k === "voice" && o.v > 0)), during = voiced.flatMap((s) => s.on.filter((o) => o.k === "bgm").map((o) => o.v)), lastVoice = voiced.at(-1)?.t;
  const after = lastVoice ? log.filter((s) => s.t > lastVoice + 1700).flatMap((s) => s.on.filter((o) => o.k === "bgm").map((o) => o.v)) : [];
  const med = (a) => (a.length ? [...a].sort((x, y) => x - y)[a.length >> 1] : null);
  const row = { name, samples: log.length, tracks: tracks.map((x) => `${x.f.replace(/P1_BGM_|\.mp3/g, "")}@${x.t}`), overlapMs: overlap, longestOverlapMs: longest, worstSilenceMs: worst, worstAt, cuts, voice: med(voiced.flatMap((s) => s.on.filter((o) => o.k === "voice").map((o) => o.v))), bgmInVoice: med(during), bgmAfter: med(after), hum: med(log.flatMap((s) => s.on.filter((o) => o.k === "hum").map((o) => o.v))), errs, marks };
  report.push(row); console.log(JSON.stringify(row));
  fs.writeFileSync(`${out}/${name}.json`, JSON.stringify({ row, log }));
};
const grab = (page) => page.evaluate(() => ({ log: window.__snd.log, errs: window.__snd.errs }));
const go = async (page, marks, seconds) => {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const { screen, did } = await stepOnce(page, { slowVoice: marks.length % 2 === 0 }); const t = await page.evaluate(() => Math.round(performance.now()));
    if (did && did !== "voice") marks.push([t, screen, did.slice(0, 60)]);
    await wait(did ? 1100 : 500);
  }
};
const SECONDS = Number(opt.sec ?? 45), want = (name) => !opt.only || opt.only.split(",").some((part) => name.startsWith(part));
// 1. a new game: prologue, briefing, first events
if (want("new_game")) { const { ctx, page } = await page0(null), marks = []; await newGame(page); await go(page, marks, SECONDS); const g = await grab(page); analyse("new_game", g.log, g.errs, marks); await ctx.close(); }
// 2. saves in front of a change: into and out of an ordinary and a boss fight, over each chapter border, the ending
for (const [name, save] of [["fight_ch01", "0010_EVENT_CH01"], ["boss_ch01", "0044_EVENT_CH01"], ["to_ch02", "0060_RESULT_CH01"], ["to_ch03", "0099_RESULT_CH02"], ["to_ch04", "0137_RESULT_CH03"], ["to_ch05", "0179_RESULT_CH04"], ["boss_ch04", "0164_EVENT_CH04"], ["ending", "0214_EVENT_CH05"], ["border_ch01", "0059_EVENT_CH01"], ["border_ch02", "0098_EVENT_CH02"], ["border_ch03", "0136_EVENT_CH03"], ["border_ch04", "0178_EVENT_CH04"], ["boss_out_ch01", "0050_BATTLE_CH01"], ["boss_out_ch04", "0171_BATTLE_CH04"], ["boss_out_ch05", "0211_BATTLE_CH05"]]) {
  if (!want(name)) continue;
  const { ctx, page } = await page0(save), marks = [[0, await resume(page).catch(async (e) => { await page.screenshot({ path: `${out}/${name}_noopen.png` }); console.log("no resume", errors.slice(0, 4), (await page.evaluate(() => document.body.innerText)).slice(0, 200)); return null; }), "resume"]];
  await go(page, marks, SECONDS); const g = await grab(page); analyse(name, g.log, g.errs, marks);
  await page.screenshot({ path: `${out}/${name}.png` }); await ctx.close();
}
// 3. hidden tab: gone for 4 s, back, and the press that brings the sound back
if (want("hidden")) { const { ctx, page } = await page0("0014_CHAPTER_MAP_CH01"); await resume(page); await wait(3500);
  const at = async () => page.evaluate(() => ({ t: Math.round(performance.now()), on: window.__snd.log.at(-1).on.filter((o) => o.k !== "sfx") }));
  const before = await at(); await page.evaluate(() => window.__hide(true)); await wait(4000); const hid = await at(); await page.evaluate(() => window.__hide(false)); await wait(1500); const back = await at(); const prompt = await page.evaluate(() => [...document.querySelectorAll("button")].map((b) => b.textContent.trim()).filter((t) => /소리|다시 재생|이어/.test(t)).slice(0, 5));
  await page.screenshot({ path: `${out}/hidden_back.png` }); await page.mouse.click(195, 300); await wait(2500); const pressed = await at();
  console.log("hidden", JSON.stringify({ before, hid, back, prompt, pressed })); const g = await grab(page); report.push({ name: "hidden", before, hid, back, prompt, pressed, errs: g.errs }); await ctx.close(); }
fs.writeFileSync(`${out}/_report.json`, JSON.stringify({ report, errors }, null, 1));
console.log("errors", errors.length, errors.slice(0, 5));
await browser.close();
