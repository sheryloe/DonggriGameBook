// LCP element + resource timeline for a cold title load. Usage: node probe_lcp_detail.mjs <runs> <label=url> [<label=url> ...]   (375x812, runs interleaved between the urls)
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const runs = Number(process.argv[2]);
const targets = process.argv.slice(3).map((a) => { const i = a.indexOf("="); return { label: a.slice(0, i), url: a.slice(i + 1), rows: [] }; });
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
for (let r = 0; r < runs; r++) for (const t of targets) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  const page = await ctx.newPage();
  await page.addInitScript(() => { window.__l = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__l.push({ t: Math.round(e.startTime), tag: e.element?.tagName, cls: String(e.element?.className || "").slice(0, 40), url: (e.url || "").split("/").pop(), size: e.size }); }).observe({ type: "largest-contentful-paint", buffered: true }); } catch {} });
  await page.goto(t.url, { waitUntil: "networkidle", timeout: 60000 }); await new Promise((s) => setTimeout(s, 800));
  const d = await page.evaluate(() => {
    const res = performance.getEntriesByType("resource"); const ms = (e) => Math.round(e.responseEnd);
    const img = res.filter((e) => /generated\/images/.test(e.name)).map((e) => ({ n: e.name.split("/").pop().slice(0, 28), s: Math.round(e.startTime), end: ms(e) }));
    const lastImg = img.reduce((m, x) => Math.max(m, x.end), 0);
    const boot = res.find((e) => /bootstrap/.test(e.name)); const nav = performance.getEntriesByType("navigation")[0];
    return { lcp: window.__l.at(-1), cand: window.__l.length, imgFirstStart: img.length ? Math.min(...img.map((x) => x.s)) : null, lastImgEnd: lastImg, bootEnd: boot ? ms(boot) : null, dcl: Math.round(nav.domContentLoadedEventEnd), load: Math.round(nav.loadEventEnd) };
  });
  t.rows.push(d); await ctx.close();
}
for (const t of targets) { console.log("==", t.label); for (const d of t.rows) console.log(JSON.stringify(d)); }
await browser.close();
