// Screenshots of CH01 briefing + first event at 375 (dpr 2) with the small copies and with the originals (small copies forced to 404).
// Usage: node probe_m750_visual.mjs <url> <outDir>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, outDir] = [process.argv[2], process.argv[3]];
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
for (const mode of ["small", "orig"]) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  if (mode === "orig") await page.route((u) => /_m750\.webp$/.test(u.pathname), (r) => r.fulfill({ status: 404, body: "x" }));
  await page.goto(base, { waitUntil: "networkidle" });
  await sleep(500);
  const click = async (t, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
  await click("기록 재생", 1500);
  await sleep(3500); await page.screenshot({ path: `${outDir}/${mode}_prologue.png` });
  for (let i = 0; i < 240 && !(await page.locator(".prologue-sequence__enter").count()); i++) await sleep(500);
  await page.locator(".prologue-sequence__enter").click(); await sleep(1500);
  await click(/알겠습니다/, 900, 6);
  await sleep(2000); await page.screenshot({ path: `${outDir}/${mode}_briefing.png` });
  await click("작전 지역 진입", 3000);
  await sleep(1500); await page.screenshot({ path: `${outDir}/${mode}_event1.png` });
  console.log(mode, await page.evaluate(() => performance.getEntriesByType("resource").filter((e) => /generated\/images/.test(e.name)).map((e) => e.name.split("/").pop() + ":" + e.decodedBodySize).join(" ")));
  await ctx.close();
}
await browser.close();
