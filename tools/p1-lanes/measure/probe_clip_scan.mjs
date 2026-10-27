// Opens a screen from a saved run (DEV store hook) and lists every element whose text is cut: scrollWidth > clientWidth (+1) or an ellipsis that is active,
// with its box, the cut amount, text-overflow and the key (class + text) the driver uses; also lists interactive targets under 44px high.
//   node probe_clip_scan.mjs <base_url> <save.json> <SCREEN_ID> <width> [<width> ...]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, savePath, screenId, ...widths] = process.argv.slice(2);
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
  await page.evaluate((id) => window.__part1Store.getState().setScreen(id), screenId); await sleep(3500);
  const out = await page.evaluate(() => {
    const cut = [], small = [];
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility === "hidden" || cs.display === "none") continue;
      if (el.scrollWidth > el.clientWidth + 1 && (cs.overflow !== "visible" || cs.textOverflow === "ellipsis") && el.clientWidth > 0 && (el.textContent || "").trim()) {
        cut.push({ k: `${(el.className || el.tagName).toString().split(" ").slice(0, 2).join(".")}|${(el.textContent || "").trim().slice(0, 24)}`, sw: el.scrollWidth, cw: el.clientWidth, ellipsis: cs.textOverflow === "ellipsis", overflow: cs.overflow, wrap: cs.whiteSpace, pad: `${cs.paddingLeft}/${cs.paddingRight}`, ls: cs.letterSpacing, fs: cs.fontSize, chain: (() => { const c = []; let n = el.parentElement; for (let i = 0; i < 4 && n; i += 1, n = n.parentElement) c.push(`${n.tagName.toLowerCase()}.${(n.className || "").toString().split(" ").slice(0, 2).join(".")}${n.dataset?.collapsed ? "[collapsed]" : ""}`); return c.join(" < "); })() });
      }
      if ((el.matches("button, a[href], [role=button], input, select") ) && r.height < 44 && r.height > 8) small.push({ k: `${(el.className || el.tagName).toString().split(" ").slice(0, 2).join(".")}|${(el.textContent || "").trim().slice(0, 20)}`, w: Math.round(r.width), h: Math.round(r.height), disabled: el.disabled === true });
    }
    return { cut, small, docH: document.documentElement.scrollHeight };
  });
  console.log(JSON.stringify({ w, screen: screenId, docH: out.docH, cut: out.cut, small: out.small }));
  await browser.close();
}
