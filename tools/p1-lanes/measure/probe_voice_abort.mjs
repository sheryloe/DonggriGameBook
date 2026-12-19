// Fast scene transitions at CH01: click through events as soon as anything is clickable, with no wait for the voice lines, and report the
// play() rejections (AbortError) the page saw, how often play() was called per element, and whether the 「브라우저가 오디오 재생을 막았습니다」 banner appeared.
// Usage: [P1_FAST=ms between clicks] [P1_LAT=network latency ms, makes play() wait for the file] node probe_voice_abort.mjs <url> <w> <h> [steps=70]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const [base, w, h, steps = 70] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), Number(process.argv[5] ?? 70)];
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.addInitScript(() => {
  window.__v = { plays: [], rejects: [], perEl: new WeakMap(), banner: 0, dbl: 0 };
  const o = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    const n = (window.__v.perEl.get(this) ?? 0) + 1; window.__v.perEl.set(this, n); if (n === 2) window.__v.dbl++;
    const src = this.currentSrc || this.src; window.__v.plays.push(src);
    const p = o.apply(this, arguments);
    if (p && p.catch) p.catch((e) => window.__v.rejects.push({ src: src.split("/").pop(), name: e && e.name }));
    return p;
  };
  new MutationObserver(() => { if (document.querySelector(".audio-status-banner")) window.__v.banner++; }).observe(document, { childList: true, subtree: true });
});
if (process.env.P1_LAT) { const cdp = await page.context().newCDPSession(page); await cdp.send("Network.enable"); await cdp.send("Network.setCacheDisabled", { cacheDisabled: true }); await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: Number(process.env.P1_LAT), downloadThroughput: 400 * 1024, uploadThroughput: 400 * 1024 }); }
await page.goto(base, { waitUntil: "networkidle", timeout: 120000 }); await sleep(600);
const clickText = async (t, wait = 600, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(300); } return false; };
await clickText("기록 재생", 800); await clickText("건너뛰기", 800, 60); await clickText("기록선에 진입", 400); await clickText("알겠습니다", 400); await clickText("작전 지역 진입", 600);
for (let i = 0; i < steps; i++) {
  const clicked = await page.evaluate(() => {
    const pick = document.querySelector(".event-reveal-skip") ?? document.querySelector(".choice-card:not([disabled]):not(.is-unavailable)") ?? document.querySelector('[data-testid="outcome-progression-control"]:not([disabled])') ?? document.querySelector("button[data-map-node-id].reachable:not(.current)") ?? document.querySelector("button.primary-action:not([disabled])");
    if (!pick) return false; pick.click(); return true;
  });
  await sleep(clicked ? Number(process.env.P1_FAST ?? 120) : 150);
}
const r = await page.evaluate(() => ({ plays: window.__v.plays.length, uniq: new Set(window.__v.plays).size, doublePlayElements: window.__v.dbl, rejects: window.__v.rejects, banner: window.__v.banner, bannerNow: !!document.querySelector(".audio-status-banner"), screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") }));
console.log(JSON.stringify({ ...r, rejects: r.rejects.length, rejectNames: [...new Set(r.rejects.map((x) => x.name))] }));
await browser.close();
