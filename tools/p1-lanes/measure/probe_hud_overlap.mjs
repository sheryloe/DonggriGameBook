// Opens the chapter map from a saved run and, at each width, lists every pair of HUD items (vitals cards, chips, buttons) whose
// boxes overlap, the HUD bar height and the text each chip shows (ellipsis check: scrollWidth > clientWidth).
//   node probe_hud_overlap.mjs <base_url> <save.json> <width> [<width> ...]
//   P1_HUD_HIDE_SUB=1 hides the small 오염 line in the infection card (baseline bar height without it).
//   P1_HUD_EXTRA_REST=1 adds a 「휴식 가능」 chip (the fourth chip: deadline, 추가 탐색, 휴식 가능, 치료 가능) to see the crowded case.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, savePath, ...widths] = process.argv.slice(2);
const save = fs.readFileSync(savePath, "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
for (const w of (widths.length ? widths : ["1280"]).map(Number)) {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
  await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: save });
  const page = await ctx.newPage();
  await page.goto(base, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /작전 계속/ }).first().click(); await sleep(2500);
  await page.evaluate(() => window.__part1Store?.getState?.().setScreen?.("CHAPTER_MAP")); await sleep(2500);
  if (process.env.P1_HUD_EXTRA_REST) await page.evaluate(() => {
    const row = document.querySelector(".hud-actions");
    if (row.querySelector('[title="휴식 가능"]')) return;
    const chip = document.createElement("span");
    chip.className = "status-chip tactical-frame"; chip.title = "휴식 가능"; chip.textContent = "휴식 가능";
    chip.setAttribute("style", "background: rgba(156,207,214,0.12); border: none");
    const heal = row.querySelector('[title="치료 가능"]');
    row.insertBefore(chip, heal);
  });
  if (process.env.P1_HUD_HIDE_SUB) await page.addStyleTag({ content: ".hud-mini-sub{display:none!important}" });
  await sleep(300);
  const out = await page.evaluate(() => {
    const hud = document.querySelector(".hud-container");
    const hr = hud.getBoundingClientRect();
    const items = [...hud.querySelectorAll(".hud-status-group > .hud-stat-card, .hud-mini-stats > *, .hud-actions > *, .hud-chapter")]
      .filter((el) => el.getBoundingClientRect().width > 0)
      .map((el) => { const r = el.getBoundingClientRect(); return { t: (el.innerText || el.className || "").replace(/\s+/g, " ").trim().slice(0, 24), x: Math.round(r.left), y: Math.round(r.top), r: Math.round(r.right), b: Math.round(r.bottom), cut: el.scrollWidth > el.clientWidth + 1 }; });
    const pairs = [];
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      const ox = Math.min(a.r, b.r) - Math.max(a.x, b.x), oy = Math.min(a.b, b.b) - Math.max(a.y, b.y);
      if (ox > 1 && oy > 1) pairs.push(`${a.t} × ${b.t} (${ox}×${oy})`);
    }
    return { hudH: Math.round(hr.height), hudTop: Math.round(hr.top), docW: document.documentElement.scrollWidth, pairs, left: items.filter((i) => i.x < 0).map((i) => i.t), chips: [...hud.querySelectorAll(".hud-actions > .status-chip")].filter((el) => el.getBoundingClientRect().width > 0).map((el) => el.innerText.replace(/\s+/g, " ").trim().slice(0, 14)) };
  });
  await page.screenshot({ path: `F:/temp/hud_overlap_${w}.png`, clip: { x: 0, y: 0, width: w, height: 160 } });
  console.log(JSON.stringify({ w, ...out }));
  await browser.close();
}
