// Taps the HUD noise number (and the contamination line) from a saved run and reports where the rules block sits in the 「내 정보」 window.
//   node probe_hud_stats_tap.mjs <base_url> <save.json> <width> [<width> ...]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, savePath, ...widths] = process.argv.slice(2);
const save = fs.readFileSync(savePath, "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const w of widths.map(Number)) {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 812 : 900 } });
  await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: save });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: "networkidle" });
  const resume = page.getByRole("button", { name: /작전 계속/ }).first();
  if (await resume.count()) { await resume.click(); await sleep(2500); }
  await page.evaluate(() => window.__part1Store.getState().setScreen("CHAPTER_MAP")); await sleep(2000);
  const res = [];
  for (const key of ["noise", "contamination", "infection"]) {
    const target = page.locator(`[data-hud-explain="${key}"]`).first();
    if (!(await target.count())) { res.push({ key, present: false }); continue; }
    await target.click(); await sleep(700);
    const m = await page.evaluate(() => {
      const dlg = document.querySelector('[role="dialog"][aria-labelledby="stats-title"]');
      if (!dlg) return { open: false };
      const d = dlg.getBoundingClientRect(); const rules = dlg.querySelector("[data-stat-rules]").getBoundingClientRect();
      const firstRow = dlg.querySelector(".stat-detail-item")?.getBoundingClientRect();
      return { open: true, windowH: Math.round(d.height), scrollH: dlg.scrollHeight, rulesTop: Math.round(rules.top - d.top), rulesBottom: Math.round(rules.bottom - d.top), firstStatTop: firstRow ? Math.round(firstRow.top - d.top) : null, innerH: window.innerHeight, rulesVisibleWithoutScroll: rules.bottom <= Math.min(d.bottom, window.innerHeight) };
    });
    res.push({ key, ...m });
    await page.keyboard.press("Escape"); await sleep(400);
  }
  console.log(JSON.stringify({ w, res }));
  await browser.close();
}
