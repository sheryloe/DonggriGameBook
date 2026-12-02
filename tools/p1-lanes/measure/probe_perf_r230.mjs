// r230 (rubric 44): load cost on a throttled phone. Chromium + CDP: Fast 4G (1.6 Mbps down / 750 Kbps up / 150 ms RTT, the DevTools "Fast 4G" numbers) and CPU 4x slowdown, 375x812, cold cache.
// Per run: LCP (cold title), transfer bytes (CDP encodedDataLength, summed) at the first paint idle and at the first event screen, time from navigation to (a) the prologue's 「enter」 button, (b) the first
// .event-screen after clicking through the prologue/briefing/map (button.primary-action, the map's open-event button). Variant "nobig": the two large PNGs are answered with a 1x1 PNG (route.fulfill) so the
// difference they make is read from the same flow. Tables only: nothing is changed.
// Usage: node probe_perf_r230.mjs <url> <outJson> [runs=3] [variants=full,nobig] [bigPattern]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, outFile, runsArg = "3", variantsArg = "full,nobig", bigPattern = "bust_npc_oh_taesik|threat_p1_ch01_broadcast_hall_infected"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PX = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const rows = [];
for (let run = 0; run < Number(runsArg); run += 1) {
  for (const variant of variantsArg.split(",")) {
    const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, serviceWorkers: "block" });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable"); await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: Math.round((1.6 * 1024 * 1024) / 8), uploadThroughput: Math.round((750 * 1024) / 8) });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    let bytes = 0; const big = []; const reqs = new Map(); const inflight = new Set(); let t0g = Date.now();
    cdp.on("Network.requestWillBeSent", (e) => { reqs.set(e.requestId, e.request.url); inflight.add(e.requestId); });
    cdp.on("Network.loadingFailed", (e) => inflight.delete(e.requestId));
    cdp.on("Network.loadingFinished", (e) => { inflight.delete(e.requestId); bytes += e.encodedDataLength; const u = reqs.get(e.requestId) ?? ""; if (new RegExp(bigPattern).test(u)) big.push({ u: u.split("/").pop(), b: e.encodedDataLength, atMs: Date.now() - t0g }); });
    if (variant === "nobig") await page.route(new RegExp(bigPattern), (route) => route.fulfill({ status: 200, contentType: "image/png", body: PX }));
    await page.addInitScript(() => { window.__lcp = null; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = { t: Math.round(e.startTime), tag: e.element?.tagName, src: String(e.element?.currentSrc || e.element?.src || e.element?.className || "").slice(-60) }; }).observe({ type: "largest-contentful-paint", buffered: true }); } catch {} localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false })); });
    const t0 = Date.now(); t0g = t0; const rec = { run, variant };
    await page.goto(url, { waitUntil: "load", timeout: 120000 }); rec.loadMs = Date.now() - t0;
    for (let i = 0; i < 400; i += 1) { if (await page.locator(".prologue-sequence__enter, .prologue-sequence__play, .prologue-sequence__skip").count()) break; await sleep(100); }
    rec.promptMs = Date.now() - t0; rec.bytesAtPrompt = bytes; rec.lcp = await page.evaluate(() => window.__lcp);
    // click through to the first event
    let reachedEvent = false;
    for (let step = 0; step < 160 && !reachedEvent; step += 1) {
      const sid = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? "");
      if (sid === "EVENT" && await page.locator(".event-screen").count()) { reachedEvent = true; break; }
      const pick = async (sel) => { const l = page.locator(sel).first(); if (await l.count()) { await l.click({ timeout: 1500 }).catch(() => {}); return true; } return false; };
      if (await pick(".prologue-sequence__enter")) { await sleep(400); continue; }
      if (await pick(".prologue-sequence__play")) { await sleep(400); continue; }
      if (await pick(".prologue-sequence__skip")) { await sleep(600); continue; }
      if (sid === "BRIEFING") { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click({ timeout: 1500 }).catch(() => {}); await sleep(500); continue; }
      if (sid === "CHAPTER_MAP") { const b = page.locator(".map-primary-action button.primary-action:not([disabled]), button.primary-action:not([disabled])").first(); if (await b.count()) await b.click({ timeout: 1500 }).catch(() => {}); await sleep(600); continue; }
      await sleep(300);
    }
    rec.firstEventMs = reachedEvent ? Date.now() - t0 : null; rec.bytesAtEvent = bytes; rec.big = big;
    rec.inflightAtEvent = inflight.size; rec.bigRequestedAtEvent = [...reqs.values()].filter((u) => new RegExp(bigPattern).test(u)).map((u) => u.split("/").pop());
    for (let i = 0; i < 400 && inflight.size > 0; i += 1) await sleep(100);
    rec.idleMs = Date.now() - t0; rec.bytesAfter = bytes; rec.lcpFinal = await page.evaluate(() => window.__lcp);
    rows.push(rec); console.log(JSON.stringify(rec));
    await ctx.close();
  }
}
fs.writeFileSync(outFile, JSON.stringify(rows, null, 1));
const med = (a) => { const s = a.filter((x) => x != null).sort((x, y) => x - y); return s.length ? s[Math.floor((s.length - 1) / 2)] : null; };
for (const v of variantsArg.split(",")) { const r = rows.filter((x) => x.variant === v); console.log(JSON.stringify({ variant: v, runs: r.length, loadMs: med(r.map((x) => x.loadMs)), promptMs: med(r.map((x) => x.promptMs)), lcp: med(r.map((x) => x.lcp?.t)), firstEventMs: med(r.map((x) => x.firstEventMs)), idleMs: med(r.map((x) => x.idleMs)), kbAtPrompt: Math.round(med(r.map((x) => x.bytesAtPrompt)) / 1024), kbAtEvent: Math.round(med(r.map((x) => x.bytesAtEvent)) / 1024), kbAfter: Math.round(med(r.map((x) => x.bytesAfter)) / 1024), bigKb: Math.round(med(r.map((x) => x.big.reduce((a, b) => a + b.b, 0))) / 1024), bigAtMs: med(r.map((x) => x.big.length ? Math.max(...x.big.map((b) => b.atMs)) : null)) })); }
await browser.close();
