// Opens the between-chapter RESULT screen from a saved run (DEV store hook) and reports the unseen-ending scene hints, their size and whether any is cut off.
//   node probe_ending_scene_hint.mjs <base_url> <save.json> <width> [<width> ...]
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
  await page.evaluate(() => window.__part1Store.getState().setScreen("RESULT"));
  await sleep(3500);
  let more = page.getByRole("button", { name: /다른 결말 \d+곳의 조건 보기/ }).first();
  if (await more.count()) { await more.click(); await sleep(800); }
  const out = await page.evaluate(() => {
    const hints = [...document.querySelectorAll("[data-ending-scene-hint]")].map((el) => { const r = el.getBoundingClientRect(); return { id: el.dataset.endingSceneHint, text: el.textContent, w: Math.round(r.width), h: Math.round(r.height), cut: el.scrollWidth > el.clientWidth + 1 }; });
    const lean = [...document.querySelectorAll(".ending-compass-lean")].map((el) => el.textContent);
    return { screen: window.__part1Store.getState().currentScreenId, compass: !!document.querySelector(".ending-compass"), hints, lean, docW: document.documentElement.scrollWidth };
  });
  const el = await page.$(".ending-compass");
  if (el) await el.screenshot({ path: `F:/temp/ending_scene_hint_${w}.png` });
  console.log(JSON.stringify({ w, ...out }));
  await browser.close();
}
