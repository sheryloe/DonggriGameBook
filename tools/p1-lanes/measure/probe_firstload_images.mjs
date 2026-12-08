// First-load weight to the CH01 briefing + LCP median. Works on a deployed build or a vite server (no DEV hooks).
// Usage: node probe_firstload_images.mjs <url> <w> <h> <outJson> [lcpRuns=8]
// Output: per-resource list (name, kind, decoded/encoded/transfer, startTime) at the moment the CH01 briefing is on screen, plus LCP of cold title loads.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, w, h, outJson] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5]];
const lcpRuns = Number(process.argv[6] ?? 8);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = { url: base, w, h, lcp: [], briefing: null };
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : null; };

for (let i = 0; i < lcpRuns; i++) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = Math.round(e.startTime); }).observe({ type: "largest-contentful-paint", buffered: true }); } catch {} });
  await page.goto(base, { waitUntil: "networkidle", timeout: 60000 });
  await sleep(800);
  const snap = await page.evaluate(() => {
    const res = performance.getEntriesByType("resource"); const nav = performance.getEntriesByType("navigation")[0];
    const sum = (k) => res.reduce((s, e) => s + (e[k] || 0), 0);
    return { lcp: window.__lcp ?? null, n: res.length, decoded: sum("decodedBodySize") + (nav?.decodedBodySize || 0), transfer: sum("transferSize") + (nav?.transferSize || 0),
      images: res.filter((e) => /\.(webp|png|jpe?g|svg)(\?|$)/.test(e.name)).map((e) => ({ name: e.name.replace(/^https?:\/\/[^/]+/, ""), dec: e.decodedBodySize, t: Math.round(e.startTime) })) };
  });
  out.lcp.push(snap.lcp); (out.titleLoads ??= []).push(snap);
  await ctx.close();
}
out.lcpMedian = median(out.lcp.filter((v) => v != null));
out.titleDecodedKB = out.titleLoads.map((l) => +(l.decoded / 1024).toFixed(1)); out.titleTransferKB = out.titleLoads.map((l) => +(l.transfer / 1024).toFixed(1));
out.titleImages = out.titleLoads[0].images;

const ctx = await browser.newContext({ viewport: { width: w, height: h } });
const page = await ctx.newPage();
const failed = [];
page.on("response", (r) => { if (r.status() >= 400) failed.push({ status: r.status(), url: r.url() }); });
await page.goto(base, { waitUntil: "networkidle", timeout: 60000 });
await sleep(600);
const clickText = async (re, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: re }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
await clickText("기록 재생", 1500);
// let the prologue play (do not skip) until the enter button appears, then enter
for (let i = 0; i < 240 && !(await page.locator(".prologue-sequence__enter").count()); i++) await sleep(500);
const enter = page.locator(".prologue-sequence__enter");
if (await enter.count()) await enter.click();
await sleep(1500);
await clickText(/알겠습니다/, 900, 6);
const screen = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
for (let i = 0; i < 16 && (await screen()) !== "BRIEFING"; i++) await sleep(500);
await sleep(1500);
out.screen = await screen();
const res = await page.evaluate(() => {
  const nav = performance.getEntriesByType("navigation")[0];
  const rows = performance.getEntriesByType("resource").map((e) => ({ name: e.name, type: e.initiatorType, t: Math.round(e.startTime), dec: e.decodedBodySize, enc: e.encodedBodySize, tr: e.transferSize }));
  return { nav: nav ? { dec: nav.decodedBodySize, enc: nav.encodedBodySize, tr: nav.transferSize } : null, rows };
});
const shortName = (u) => u.replace(/^https?:\/\/[^/]+/, "");
const classify = (n) => /\/generated\/images\/|\.webp(\?|$)|\.png(\?|$)|\.jpe?g(\?|$)/.test(n) ? "image" : /\.(mp3|ogg|wav|m4a)(\?|$)/.test(n) ? "audio" : /\.js(\?|$)/.test(n) ? "js" : /\.css(\?|$)/.test(n) ? "css" : /\.json(\?|$)/.test(n) ? "json" : "other";
const rows = res.rows.map((r) => ({ ...r, name: shortName(r.name), kind: classify(r.name) }));
const sum = (arr, k) => arr.reduce((s, e) => s + (e[k] || 0), 0) + 0;
const byKind = {};
for (const r of rows) { byKind[r.kind] ??= { n: 0, dec: 0, tr: 0 }; byKind[r.kind].n++; byKind[r.kind].dec += r.dec; byKind[r.kind].tr += r.tr; }
out.briefing = { nav: res.nav, totalDecodedBytes: sum(rows, "dec") + (res.nav?.dec ?? 0), totalTransferBytes: sum(rows, "tr") + (res.nav?.tr ?? 0), byKind, images: rows.filter((r) => r.kind === "image"), rows, failed };
await page.screenshot({ path: outJson.replace(/\.json$/, "_briefing.png"), fullPage: false });
fs.writeFileSync(outJson, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ screen: out.screen, lcp: out.lcp, lcpMedian: out.lcpMedian, titleDecodedKB: out.titleDecodedKB, titleTransferKB: out.titleTransferKB, titleImages: out.titleImages.map((r) => ({ name: r.name.split('/').pop(), decKB: +(r.dec / 1024).toFixed(1), t: r.t })), totalDecodedKB: +(out.briefing.totalDecodedBytes / 1024).toFixed(1), totalTransferKB: +(out.briefing.totalTransferBytes / 1024).toFixed(1), byKind: Object.fromEntries(Object.entries(byKind).map(([k, v]) => [k, { n: v.n, decKB: +(v.dec / 1024).toFixed(1) }])), images: out.briefing.images.map((r) => ({ name: r.name, decKB: +(r.dec / 1024).toFixed(1), t: r.t })), failed }, null, 1));
await browser.close();
