// r189 rescore: font-size of the docked autosave badge ("저장됨") at a viewport, caught with a MutationObserver while clicking through a chapter save.
// Usage: node probe_badge_r189.mjs <save.json> <w> <h> <url> <out.json> [clicks=12]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [file, w, h, base, outFile, clicks = "12"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
await page.addInitScript(({ k, v }) => {
  if (!sessionStorage.getItem("__p")) { localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); }
  window.__badge = [];
  const rec = (el) => { const cs = getComputedStyle(el); const r = el.getBoundingClientRect(); window.__badge.push({ fs: parseFloat(cs.fontSize), text: el.innerText, docked: el.getAttribute("data-docked"), w: Math.round(r.width), h: Math.round(r.height) }); };
  new MutationObserver(() => { document.querySelectorAll(".autosave-badge").forEach((el) => { if (!el.__seen) { el.__seen = 1; setTimeout(() => rec(el), 60); } }); }).observe(document, { childList: true, subtree: true });
}, { k: KEY, v: fs.readFileSync(file, "utf8") });
await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first();
if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
for (let i = 0; i < Number(clicks); i++) {
  const b = page.locator("button:visible").filter({ hasText: /이동|열기|조사|계속|선택|확인|다음|탐색/ }).first();
  if (await b.count()) await b.click({ timeout: 3000 }).catch(() => {});
  await sleep(2200);
}
const res = await page.evaluate(() => window.__badge);
fs.writeFileSync(outFile, JSON.stringify(res, null, 1));
console.log(w + "x" + h, "badges seen", res.length, "fontSizes", [...new Set(res.map((x) => x.fs))].join(","), JSON.stringify(res.slice(0, 3)));
await browser.close();
