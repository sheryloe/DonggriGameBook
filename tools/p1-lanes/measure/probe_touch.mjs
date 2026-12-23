// Reaches the CH01 map and lists every visible control under 44px (size + computed min-height) at the given viewport.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const [base, w, h] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4])];
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(base, { waitUntil: "networkidle" });
const clickText = async (t, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
const scan = (tag) => page.evaluate((tag) => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  return [...document.querySelectorAll("button, a[href], [role=button], summary, input, select")].filter(vis).map((el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return { tag, k: (el.className.toString().split(" ").slice(0, 3).join(".")) + "|" + (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 24), w: +r.width.toFixed(1), h: +r.height.toFixed(1), minH: s.minHeight, pad: s.padding, bs: s.boxSizing }; }).filter((x) => x.h < 44);
}, tag);
const seen = new Map(); const add = async (tag) => { for (const x of await scan(tag)) if (!seen.has(x.k)) seen.set(x.k, x); };
await clickText("기록 재생", 1500); await clickText("건너뛰기", 1500, 30); await clickText("기록선에 진입"); await clickText("알겠습니다"); await clickText("작전 지역 진입", 2500);
await add("event");
for (let i = 0; i < 40 && !(await page.locator(".map-canvas .map-node").count()); i++) {
  const cards = page.locator("[class*=choice]").locator("button:visible");
  if (await cards.count()) await cards.first().click().catch(() => {});
  await sleep(1500); await add("event-after");
  for (const t of ["다음", "계속", "지도"]) await clickText(t, 900, 2);
}
await sleep(1500); await add("map");
console.log(JSON.stringify([...seen.values()], null, 1));
await browser.close();
