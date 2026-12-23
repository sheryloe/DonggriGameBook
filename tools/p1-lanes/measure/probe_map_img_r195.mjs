// r195 (row 90): per chapter save, opens the map and lists every <img> in .map-canvas (and the screen background) with natural size, rendered size and an upscale flag (rendered height > natural height).
//   node probe_map_img_r195.mjs <savesDir> <w> <h> <base> [css-to-inject]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [dir, w = "375", h = "812", base = "http://127.0.0.1:5181/", css = ""] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
for (const ch of ["CH02", "CH03", "CH04", "CH05"]) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  await page.addInitScript(({ v }) => { localStorage.setItem("donggri-part1-survival-save-v1", v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); }, { v: fs.readFileSync(`${dir}/save_${ch}.json`, "utf8") });
  await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
  for (let i = 0; i < 12 && !(await page.locator(".map-canvas .map-node").count()); i++) { const b = page.getByRole("button", { name: /작전 계속|작전 지역 진입|알겠습니다|기록선에 진입|건너뛰기/ }).first(); if (await b.count()) await b.click().catch(() => {}); await sleep(900); }
  await sleep(2000);
  if (css) { await page.addStyleTag({ content: css }); await sleep(500); }
  const r = await page.evaluate(() => {
    const imgs = [...document.querySelectorAll(".map-canvas img, .map-screen > img")].map((i) => { const b = i.getBoundingClientRect(); const cs = getComputedStyle(i); return { cls: i.className, src: (i.currentSrc || i.src).split("/").pop(), nat: `${i.naturalWidth}x${i.naturalHeight}`, shown: `${Math.round(b.width)}x${Math.round(b.height)}`, fit: cs.objectFit, up: b.height > i.naturalHeight + 1 || b.width > i.naturalWidth + 1 }; });
    const cv = document.querySelector(".map-canvas")?.getBoundingClientRect();
    return { canvas: cv ? `${Math.round(cv.width)}x${Math.round(cv.height)}` : null, docH: document.documentElement.scrollHeight, docW: document.documentElement.scrollWidth, imgs };
  });
  console.log(ch, JSON.stringify(r));
  await page.screenshot({ path: `F:/temp/r195-runs/mapimg_${css ? "after" : "before"}_${ch}.png`, fullPage: true });
  await ctx.close();
}
await browser.close();
