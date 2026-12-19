// Rescore probe (absolute criteria): title screen, first-load weight + LCP, prologue timing, briefing, settings/audio panel reach.
// Usage: node probe_rescore_front.mjs <url> <w> <h> <outJson>
// Works on a deployed build (no DEV hooks). One browser, one page at a time.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, w, h, outJson] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = { url: base, w, h, loads: [] };

// ---- 4 cold loads: LCP + first-load bytes (new context each time = empty cache)
for (let i = 0; i < 4; i++) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = Math.round(e.startTime); }).observe({ type: "largest-contentful-paint", buffered: true }); } catch {} });
  const t0 = Date.now();
  await page.goto(base, { waitUntil: "networkidle", timeout: 60000 });
  await sleep(800);
  const r = await page.evaluate(() => {
    const res = performance.getEntriesByType("resource");
    const sum = (k) => res.reduce((s, e) => s + (e[k] || 0), 0);
    const js = res.filter((e) => /\.js(\?|$)/.test(e.name));
    return { lcp: window.__lcp ?? null, n: res.length, transfer: sum("transferSize"), encoded: sum("encodedBodySize"), decoded: sum("decodedBodySize"), js: js.map((e) => ({ n: e.name.split("/").pop(), enc: e.encodedBodySize, dec: e.decodedBodySize })), nav: performance.getEntriesByType("navigation")[0]?.duration };
  });
  out.loads.push({ ...r, wallMs: Date.now() - t0 });
  await ctx.close();
}

// ---- title / prologue / briefing / settings
const ctx = await browser.newContext({ viewport: { width: w, height: h } });
const page = await ctx.newPage();
await page.goto(base, { waitUntil: "networkidle" });
await sleep(600);
const rect = (sel) => page.evaluate((sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), bottom: Math.round(r.bottom) }; }, sel);
out.title = {
  h1: await page.evaluate(() => { const e = document.querySelector("h1"); if (!e) return null; const r = e.getBoundingClientRect(); return { t: e.innerText.slice(0, 40), y: Math.round(r.y), bottom: Math.round(r.bottom) }; }),
  play: await rect(".prologue-sequence__play"),
  service: await rect(".prologue-sequence__service-info"),
  viewportH: h,
  settingsToggleVisible: await page.evaluate(() => !!document.querySelector("[data-part1-settings-toggle]")),
  docH: await page.evaluate(() => document.documentElement.scrollHeight),
  favicon: await page.evaluate(() => [...document.querySelectorAll("link[rel~=icon]")].map((l) => l.href)),
  ogImage: await page.evaluate(() => document.querySelector('meta[property="og:image"]')?.content ?? null),
};
// typing copy: sample the copy text until it stops changing
const samples = [];
const tStart = Date.now();
for (let i = 0; i < 40; i++) { samples.push({ t: Date.now() - tStart, len: await page.evaluate(() => (document.querySelector(".prologue-sequence__copy, .prologue-screen")?.innerText ?? "").length) }); await sleep(250); }
let lastChange = 0; for (let i = 1; i < samples.length; i++) if (samples[i].len !== samples[i - 1].len) lastChange = samples[i].t;
out.title.copyStableAtMs = lastChange; out.title.copySamples = samples.filter((_, i) => i % 4 === 0);

const tPlay = Date.now();
await page.getByRole("button", { name: "기록 재생" }).first().click();
out.prologue = { settingsToggleVisible: null };
let enterMs = null, skipMs = null; const tp = Date.now();
while (Date.now() - tp < 60000) {
  const st = await page.evaluate(() => ({ enter: !!document.querySelector(".prologue-sequence__enter"), skip: !!document.querySelector(".prologue-sequence__skip"), set: !!document.querySelector("[data-part1-settings-toggle]") }));
  if (st.skip && skipMs === null) {
    skipMs = Date.now() - tp;
    out.skipHit = await page.evaluate(() => {
      const b = document.querySelector(".prologue-sequence__skip"); if (!b) return null;
      const r = b.getBoundingClientRect(); const pts = [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]];
      const hits = pts.map(([fx, fy]) => { const e = document.elementFromPoint(r.left + r.width * fx, r.top + r.height * fy); return !!e && (e === b || b.contains(e)); });
      return { w: Math.round(r.width), h: Math.round(r.height), hits, allHit: hits.every(Boolean), offsetW: b.offsetWidth, offsetH: b.offsetHeight };
    });
  }
  if (out.prologue.settingsToggleVisible === null) out.prologue.settingsToggleVisible = st.set;
  if (st.enter) { enterMs = Date.now() - tp; break; }
  await sleep(200);
}
out.prologue.enterButtonMs = enterMs; out.prologue.skipButtonMs = skipMs;
const enter = page.locator(".prologue-sequence__enter");
if (await enter.count()) await enter.click();
await sleep(1500);
// onboarding / briefing
for (let i = 0; i < 6; i++) {
  const b = page.getByRole("button", { name: /알겠습니다/ }).first();
  if (await b.count()) { out.onboarding = await page.evaluate(() => { const d = document.querySelector('[role="dialog"]'); const r = d?.getBoundingClientRect(); return d ? { h: Math.round(r.height), scrolls: d.scrollHeight > d.clientHeight + 1, vh: innerHeight } : null; }); await b.click(); await sleep(900); break; }
  await sleep(500);
}
const screen = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
for (let i = 0; i < 8 && (await screen()) !== "BRIEFING"; i++) await sleep(500);
await sleep(1200);
out.briefing = await page.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].find((b) => /작전 지역 진입/.test(b.innerText));
  const r = btn?.getBoundingClientRect();
  const main = document.querySelector("#part1-main");
  return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), docH: document.documentElement.scrollHeight, enterBtn: r ? { y: Math.round(r.y + scrollY), bottom: Math.round(r.bottom + scrollY), h: Math.round(r.height) } : null, viewportH: innerHeight, text: (main?.innerText ?? "").replace(/\s+/g, " ").slice(0, 700) };
});
await page.screenshot({ path: outJson.replace(/\.json$/, "_briefing.png"), fullPage: true });
// settings + audio panels on a non-prologue screen
out.settings = { toggle: await page.evaluate(() => !!document.querySelector("[data-part1-settings-toggle]")) };
if (out.settings.toggle) {
  await page.locator("[data-part1-settings-toggle]").first().click(); await sleep(400);
  out.settings.rows = await page.evaluate(() => [...document.querySelectorAll("#part1-player-settings .audio-mixer-row")].map((r) => r.innerText.replace(/\s+/g, " ").trim().slice(0, 40)));
  await page.locator("[data-part1-audio-mixer-toggle]").first().click(); await sleep(400);
  out.audioPanel = await page.evaluate(() => ({ ranges: [...document.querySelectorAll("#part1-audio-mixer input[type=range]")].length, mutes: [...document.querySelectorAll("[data-part1-audio-mute]")].length, text: (document.querySelector("#part1-audio-mixer")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 200) }));
}
// resume gate (reload with a save): is settings reachable?
await page.reload({ waitUntil: "networkidle" }); await sleep(1500);
out.resumeGate = await page.evaluate(() => ({ gate: !!document.querySelector("[data-part1-resume-gate]"), settingsToggle: !!document.querySelector("[data-part1-settings-toggle]") }));
fs.writeFileSync(outJson, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ lcp: out.loads.map((l) => l.lcp), transferKB: out.loads.map((l) => Math.round(l.transfer / 1024)), decodedKB: out.loads.map((l) => Math.round(l.decoded / 1024)), title: out.title, prologue: out.prologue, briefing: { docH: out.briefing.docH, enterBtn: out.briefing.enterBtn }, settings: out.settings, audioPanel: out.audioPanel, resumeGate: out.resumeGate }));
await browser.close();
