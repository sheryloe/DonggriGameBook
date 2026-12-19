// light art (375: _m750, 1280: _d1024): which file does each viewport request, and does the original take over when a small copy 404s?
// Usage: node probe_light_art_fallback.mjs <url> <outJson>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, outJson] = [process.argv[2], process.argv[3]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const names = ["poster_ch01_yeouido_ash", "teaser_ch01_preclimax", "teaser_ch01_pressure", "teaser_ch01_entry", "portrait_npc_yoon_haein_ch01_anchor", "bg_ch01_yeouido_ash_primary_v02", "bg_ch01_yeouido_ash_primary"];
async function run(label, w, h, { block = null, dpr = 1 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  const reqs = [];
  page.on("response", (r) => { if (/\/generated\/images\//.test(r.url())) reqs.push({ s: r.status(), n: r.url().split("/").pop() }); });
  if (block) await page.route((u) => u.pathname.endsWith(block), (route) => route.fulfill({ status: 404, contentType: "text/plain", body: "gone" }));
  await page.goto(base, { waitUntil: "networkidle", timeout: 60000 });
  await sleep(1500);
  const prologueImgs = await page.evaluate(() => [...document.querySelectorAll("img")].map((i) => ({ src: i.currentSrc.split("/").pop(), ok: i.complete && i.naturalWidth > 0, nw: i.naturalWidth })));
  const res = await page.evaluate(() => performance.getEntriesByType("resource").filter((e) => /\/generated\/images\//.test(e.name)).map((e) => ({ n: e.name.split("/").pop(), dec: e.decodedBodySize })));
  await ctx.close();
  const isCopy = (r) => /_(m750|d1024)\.webp$/.test(r.n); const small = reqs.filter(isCopy); const orig = reqs.filter((r) => !isCopy(r));
  return { label, w, block, requested: reqs, smallCount: small.length, originalCount: orig.length, decodedKB: +(res.reduce((s, r) => s + r.dec, 0) / 1024).toFixed(1), prologueImgs };
}
const out = [];
out.push(await run("mobile375", 375, 812));
out.push(await run("desktop1280", 1280, 800));
out.push(await run("mobile375-block-poster", 375, 812, { block: "poster_ch01_yeouido_ash_m750.webp" }));
out.push(await run("mobile375-block-prologue-entry", 375, 812, { block: "teaser_ch01_entry_m750.webp" }));
out.push(await run("desktop1280-block-poster", 1280, 800, { block: "poster_ch01_yeouido_ash_d1024.webp" }));
out.push(await run("desktop1280-block-prologue-entry", 1280, 800, { block: "teaser_ch01_entry_d1024.webp" }));
out.push(await run("desktop1280-block-portrait", 1280, 800, { block: "portrait_npc_yoon_haein_ch01_anchor_d1024.webp" }));
fs.writeFileSync(outJson, JSON.stringify(out, null, 1));
for (const o of out) console.log(o.label, "small", o.smallCount, "orig", o.originalCount, "decKB", o.decodedKB, "\n  ", o.requested.map((r) => r.s + " " + r.n).join("\n   "), "\n  prologue:", JSON.stringify(o.prologueImgs));
await browser.close();
