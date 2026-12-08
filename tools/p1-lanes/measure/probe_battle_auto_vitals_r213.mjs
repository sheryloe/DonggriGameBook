// r213: the auto run keeps going at injury 80%+ and at stamina 0, and says so above the record. Screenshots + the vitals line's font size / overflow.
// Usage: node probe_battle_auto_vitals_r213.mjs <devUrl> <saveFile> <outDir> [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveFile, outDir, w = "375", h = "812"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8"));
const browser = await chromium.launch({ headless: true });
const result = {};
async function session(tag, table, stats) {
  const obj = JSON.parse(JSON.stringify(raw)); const st = obj.state ?? obj; Object.assign(st.stats, stats);
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  await ctx.addInitScript((v) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, JSON.stringify(obj));
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
  const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
  await page.evaluate((t) => window.__part1EventRunner.startBattle(t, {}), table); await sleep(2200);
  const read = () => page.evaluate(() => {
    const e = document.querySelector("[data-part1-auto-vitals]");
    const b = e?.getBoundingClientRect(); const cs = e ? getComputedStyle(e) : null;
    const de = document.documentElement;
    return { vitals: e ? { text: e.textContent, x: Math.round(b.x), w: Math.round(b.width), h: Math.round(b.height), fs: parseFloat(cs.fontSize), color: cs.color, clipped: e.scrollWidth > e.clientWidth + 1 } : null,
      panel: document.querySelector("[data-part1-auto-panel]")?.getAttribute("data-part1-auto-panel") ?? null,
      log: [...document.querySelectorAll("[data-part1-auto-log] li")].map((l) => l.textContent), note: document.querySelector("[data-part1-auto-note]")?.textContent ?? null,
      toggleDisabled: document.querySelector("[data-part1-auto-run]")?.disabled ?? null, hOverflow: de.scrollWidth > de.clientWidth, screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") };
  });
  result[`${tag}_before`] = await read();
  await page.locator("[data-part1-auto-run]").click();
  // poll while the run is going: the warning line only exists while it runs
  let seen = null;
  for (let i = 0; i < 40 && !seen; i += 1) { await sleep(100); const r = await read(); if (r.vitals) { seen = r; await page.screenshot({ path: path.join(outDir, `auto_${tag}_running_${w}.png`) }); } if (r.panel === "stopped") break; }
  result[`${tag}_running`] = seen ?? await read();
  await page.locator("[data-part1-auto-skip]").click().catch(() => {}); await sleep(4000);
  result[`${tag}_after`] = await read(); await page.screenshot({ path: path.join(outDir, `auto_${tag}_after_${w}.png`) });
  await ctx.close();
}
await session("injury85", "enc_ch03_tower_mid", { injury: 85, stamina: 60 });
await session("stamina0", "enc_ch03_tower_mid", { stamina: 0 });
fs.writeFileSync(path.join(outDir, `auto_vitals_${w}.json`), JSON.stringify(result, null, 1));
console.log(JSON.stringify(result, null, 1).slice(0, 4000));
await browser.close();
