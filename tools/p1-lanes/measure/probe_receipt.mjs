// Plays the first events at 375px and measures the "방금 선택" receipt strip (name line) after a choice.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const base = process.argv[2] ?? "http://localhost:5173/";
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: 375, height: 812 } })).newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(base, { waitUntil: "networkidle" });
const clickText = async (t, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
await clickText("기록 재생", 1500); await clickText("건너뛰기", 1500, 30); await clickText("기록선에 진입"); await clickText("알겠습니다"); await clickText("작전 지역 진입", 2500);
const out = [];
for (let round = 0; round < 12; round++) {
  const info = await page.evaluate(() => {
    const r = document.querySelector(".last-choice-receipt > header > div strong");
    if (!r) return null;
    const b = r.getBoundingClientRect(), cs = getComputedStyle(r);
    return { text: r.textContent.trim(), w: Math.round(b.width), h: Math.round(b.height), lines: Math.round(b.height / parseFloat(cs.lineHeight)), scrollH: r.scrollHeight, clientH: r.clientHeight, clamp: cs.webkitLineClamp, display: cs.display };
  });
  if (info) { out.push(info);
    const long = await page.evaluate(() => { const r = document.querySelector(".last-choice-receipt > header > div strong"); r.textContent = "데이터실을 먼저 확보하고 구조를 미루는 쪽으로 선택을 굳힌다"; const b = r.getBoundingClientRect(); const hdr = r.closest("header").getBoundingClientRect(); return { w: Math.round(b.width), h: Math.round(b.height), headerH: Math.round(hdr.height), scrollH: r.scrollHeight, clientH: r.clientHeight }; });
    out.push({ longName: long }); await page.locator(".last-choice-receipt").first().scrollIntoViewIfNeeded().catch(() => {}); await page.screenshot({ path: "receipt_strip.png" }); break; }
  // pick the first choice in the list, then continue the event
  const choice = page.locator("button").filter({ has: page.locator("text=/현장 선택|선택/") }).first();
  const cards = page.locator("[class*=choice]").locator("button:visible");
  if (await cards.count()) await cards.first().click().catch(() => {}); else await choice.click().catch(() => {});
  await sleep(1800);
  await clickText("다음", 1200, 4); await clickText("계속", 1200, 2);
}
console.log(JSON.stringify(out, null, 1));
await browser.close();
