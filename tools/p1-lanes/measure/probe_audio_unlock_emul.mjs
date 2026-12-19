import pw from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const url = process.argv[2];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const name of ["iPhone 13", "iPhone SE", "Pixel 7", "Galaxy S9+"]) {
  const dev = pw.devices[name];
  // default autoplay policy (a user gesture is required), like a phone browser; no --autoplay-policy flag
  const browser = await pw.chromium.launch({ headless: true });
  const ctx = await browser.newContext({ ...dev, hasTouch: true });
  await ctx.addInitScript(() => {
    window.__au = { t0: null, plays: [], ctx: [], rejects: [] };
    const origPlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const src = (this.currentSrc || this.src || "").split("/").slice(-2).join("/");
      const t = performance.now();
      let p; try { p = origPlay.apply(this, arguments); } catch (e) { window.__au.rejects.push({ src, t: Math.round(t), err: String(e).slice(0, 60) }); throw e; }
      if (p && p.then) p.then(() => window.__au.plays.push({ src, t: Math.round(t), ok: Math.round(performance.now()) }), (e) => window.__au.rejects.push({ src, t: Math.round(t), err: String(e && e.name || e).slice(0, 40) }));
      return p;
    };
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) {
      const Wrapped = function (...a) { const c = new AC(...a); window.__au.ctx.push({ created: Math.round(performance.now()), state: c.state }); c.addEventListener("statechange", () => window.__au.ctx.push({ at: Math.round(performance.now()), state: c.state })); return c; };
      Wrapped.prototype = AC.prototype; window.AudioContext = Wrapped; if (window.webkitAudioContext) window.webkitAudioContext = Wrapped;
    }
  });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  await sleep(1500);
  const pre = await page.evaluate(() => JSON.stringify({ plays: window.__au.plays.length, rejects: window.__au.rejects.length, ctx: window.__au.ctx }));
  const btn = page.getByRole("button", { name: /기록 재생/ }).first();
  await page.evaluate(() => { window.__au.t0 = performance.now(); });
  await btn.tap();
  await sleep(2500);
  const out = await page.evaluate(() => { const a = window.__au; const t0 = a.t0; return { sinceTapFirstPlayOkMs: a.plays.length ? Math.round(a.plays[0].ok - t0) : null, firstPlaySrc: a.plays[0]?.src ?? null, playsAfterTap: a.plays.length, rejects: a.rejects.slice(0, 3), ctx: a.ctx.slice(0, 4).map((c) => c.state + (c.at ? "@" + Math.round(c.at - t0) : "@create")), ua: navigator.userAgent.slice(0, 50) }; });
  console.log(name, JSON.stringify({ before: JSON.parse(pre), after: out }));
  await browser.close();
}
