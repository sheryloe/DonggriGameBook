// r295: the iPhone sound path (element.volume stays 1, the level goes through a gain node) after the app was hidden and came back.
// The signal itself is measured (an analyser on every gain that goes to the speakers), not only play()/paused: a source routed into a suspended AudioContext "plays" in silence.
// Cases: hide = the page is hidden and shown again; interrupt = the system suspends the context while the page stays visible (a call, Siri).
// Usage: node sound_resume_r295.mjs <url> <out.json> [locked=0]
import fs from "node:fs"; import { chromium } from "playwright"; import { readSave, resume, seed, SETTINGS, wait } from "./walk_r295.mjs";
const [url, out, flag] = process.argv.slice(2), locked = flag !== "locked=0", T = "F:/temp/eval-pair-r290/r290tmp/plain/trail/", rows = [];
const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
const hook = (lock) => {
  const S = window.__s = { ctx: null, taps: [], els: [] };
  if (lock) Object.defineProperty(HTMLMediaElement.prototype, "volume", { configurable: true, get() { return 1; }, set() {} });
  const play = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!S.els.includes(this)) S.els.push(this); return play.apply(this, arguments); };
  const link = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to) { if (this instanceof GainNode && to === this.context.destination) { const a = this.context.createAnalyser(); a.fftSize = 2048; link.call(this, a); S.taps.push(a); S.ctx = this.context; } return link.apply(this, arguments); };
  let hidden = false; Object.defineProperty(Document.prototype, "hidden", { configurable: true, get: () => hidden }); Object.defineProperty(Document.prototype, "visibilityState", { configurable: true, get: () => (hidden ? "hidden" : "visible") });
  window.__hide = (v) => { hidden = v; document.dispatchEvent(new Event("visibilitychange")); };
};
const heard = (page) => page.evaluate(async () => { const S = window.__s; let peak = 0; for (let i = 0; i < 40; i += 1) { if (S.ctx?.state === "running") for (const a of S.taps) { const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); for (const v of d) peak = Math.max(peak, Math.abs(v)); } await new Promise((r) => setTimeout(r, 40)); } return { context: S.ctx?.state ?? null, peak: +peak.toFixed(4), playing: S.els.filter((e) => !e.paused && !e.ended).map((e) => decodeURIComponent(e.src.split("/").pop())) }; });
for (const name of ["hide", "interrupt"]) for (const save of ["0014_CHAPTER_MAP_CH01", "0010_EVENT_CH01"]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true }); await ctx.addInitScript(hook, locked); await seed(ctx, { ...SETTINGS, ...readSave(`${T}${save}.save.json`) });
  const page = await ctx.newPage(), errors = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(url); await resume(page); await wait(3500); const row = { name, save, locked, before: await heard(page) };
  if (name === "hide") { await page.evaluate(() => window.__hide(true)); await wait(3000); row.away = await heard(page); await page.evaluate(() => window.__hide(false)); await wait(1000); row.back = await heard(page); }
  else { await page.evaluate(() => window.__s.ctx?.suspend()); await wait(1500); row.away = await heard(page); }
  // A press on an empty spot of the page, as a returning player would touch it.
  await page.mouse.click(195, 300); await wait(1500); row.pressed = await heard(page); row.errors = errors; row.ok = row.before.peak > 0.001 && row.pressed.peak > 0.001 && row.pressed.context === "running" && !errors.length;
  rows.push(row); console.log(JSON.stringify(row)); await ctx.close();
}
fs.writeFileSync(out, JSON.stringify(rows, null, 1)); await browser.close(); process.exit(rows.every((r) => r.ok) ? 0 : 1);
