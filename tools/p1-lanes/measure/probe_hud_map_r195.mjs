// r195 (row 30): the HUD on the map screen at a phone width. For every chapter save: reaches CHAPTER_MAP, then reports the HUD height, every child
// of .hud-actions (text, display, width, font size, cut, outside the viewport) and whether any two overlap.
//   node probe_hud_map_r195.mjs <savesDir> <w> <h> <base> [out.json]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [dir, w = "375", h = "812", base = "http://127.0.0.1:5181/", outFile] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const rows = [];
for (const ch of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const f = `${dir}/save_${ch}.json`;
  if (!fs.existsSync(f)) continue;
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v }) => { localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); }, { k: KEY, v: fs.readFileSync(f, "utf8") });
  await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
  const screen = async () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
  let s = await screen();
  for (let i = 0; i < 12 && !(s === "CHAPTER_MAP" && await page.locator(".map-canvas .map-node").count()); i++) {
    const b = page.getByRole("button", { name: /작전 계속|작전 지역 진입|알겠습니다|기록선에 진입|건너뛰기/ }).first();
    if (await b.count()) await b.click().catch(() => {});
    await sleep(900); s = await screen();
  }
  await sleep(1500);
  const r = await page.evaluate(() => {
    const hud = document.querySelector(".hud-container");
    const hb = hud?.getBoundingClientRect();
    const kids = [...document.querySelectorAll(".hud-container .hud-actions > *")].map((c) => {
      const b = c.getBoundingClientRect(); const cs = getComputedStyle(c);
      return { text: c.textContent.trim().slice(0, 22), cls: (c.className || "").toString().slice(0, 30), disp: cs.display, w: Math.round(b.width), h: Math.round(b.height), x: Math.round(b.x), y: Math.round(b.y), right: Math.round(b.right), fs: parseFloat(cs.fontSize), cut: c.scrollWidth > c.clientWidth + 1, off: b.right > innerWidth + 1 || b.x < -1 };
    }).filter((k) => k.w > 0 || k.disp === "none" || k.cls.includes("status-chip"));
    const vis = kids.filter((k) => k.w > 0 && k.h > 0);
    let overlaps = 0;
    for (let i = 0; i < vis.length; i++) for (let j = i + 1; j < vis.length; j++) { const a = vis[i], b = vis[j]; if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 1) overlaps++; }
    const chip = document.querySelector(".hud-container [data-hud-actions]");
    const cb = chip?.getBoundingClientRect();
    return { hudH: Math.round(hb?.height ?? 0), docW: document.documentElement.scrollWidth, chip: chip ? { text: chip.textContent.trim(), w: Math.round(cb.width), h: Math.round(cb.height), fs: parseFloat(getComputedStyle(chip).fontSize), disp: getComputedStyle(chip).display, cut: chip.scrollWidth > chip.clientWidth + 1 } : null, overlaps, kids };
  });
  rows.push({ ch, screen: s, ...r });
  if (outFile) await page.screenshot({ path: outFile.replace(/\.json$/, `_${ch}.png`), clip: { x: 0, y: 0, width: Number(w), height: 200 } });
  await ctx.close();
}
for (const r of rows) console.log(JSON.stringify({ ch: r.ch, screen: r.screen, hudH: r.hudH, docW: r.docW, chip: r.chip, overlaps: r.overlaps, kids: r.kids.map((k) => `${k.text}|${k.disp}|${k.w}x${k.h}@${k.x},${k.y}${k.cut ? "|CUT" : ""}${k.off ? "|OFF" : ""}`) }));
if (outFile) fs.writeFileSync(outFile, JSON.stringify(rows, null, 1));
await browser.close();
