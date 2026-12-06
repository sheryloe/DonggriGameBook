// eval r213 (E3 regression): on a slow connection, does the 15 s CSS-only "could not open" layer show while the main script is still downloading?
// Usage: node probe_slowboot.mjs <url> <outDir> <kbps> [latencyMs=400] [maxSec=75]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, outDir, kbps = "150", latency = "400", maxSec = "75"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send("Network.enable");
await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: Number(latency), downloadThroughput: (Number(kbps) * 1000) / 8, uploadThroughput: (Number(kbps) * 1000) / 8 });
const res = { url, kbps: Number(kbps), samples: [], bytes: {} };
page.on("response", async (r) => { const u = r.url(); if (/\/assets\/.*\.(js|css)/.test(u)) { const len = Number(r.headers()["content-length"] ?? 0); res.bytes[u.split("/").pop()] = len; } });
const t0 = Date.now();
page.goto(url, { waitUntil: "commit" }).catch(() => {});
let mountedAt = null; let lateFirst = null; let lateShot = false;
while ((Date.now() - t0) / 1000 < Number(maxSec)) {
  await sleep(1000);
  const s = await page.evaluate(() => { const late = document.querySelector("[data-part1-boot-late]"); return { late: late ? getComputedStyle(late).visibility : null, app: Boolean(document.querySelector(".part1-app")), screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null, text: (document.getElementById("root")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 90) }; }).catch(() => null);
  if (!s) continue;
  const t = Math.round((Date.now() - t0) / 100) / 10;
  if (s.late === "visible" && lateFirst === null) lateFirst = t;
  if (s.late === "visible" && !lateShot) { lateShot = true; await page.screenshot({ path: path.join(outDir, `slowboot_${kbps}_late_visible.png`) }); }
  if (s.app && mountedAt === null) { mountedAt = t; await page.screenshot({ path: path.join(outDir, `slowboot_${kbps}_mounted.png`) }); }
  if ([5, 10, 14, 16, 20, 30, 45, 60].includes(Math.round(t)) || s.app) res.samples.push({ t, ...s });
  if (mountedAt !== null && t > mountedAt + 2) break;
}
res.lateVisibleAt = lateFirst; res.mountedAt = mountedAt; res.falseAlarmSeconds = lateFirst !== null && mountedAt !== null ? Math.round((mountedAt - lateFirst) * 10) / 10 : lateFirst !== null ? "never mounted in window" : 0;
fs.writeFileSync(path.join(outDir, `slowboot_${kbps}.json`), JSON.stringify(res, null, 1));
console.log(JSON.stringify({ kbps: res.kbps, lateVisibleAt: lateFirst, mountedAt, falseAlarm: res.falseAlarmSeconds, samples: res.samples.slice(0, 12) }));
await browser.close();
