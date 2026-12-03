// Reaches the first event at the given width and dumps the inner layout of each choice card (heights, paddings, font sizes).
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const base = process.argv[2] ?? "http://localhost:5173/", w = Number(process.argv[3] ?? 375), h = Number(process.argv[4] ?? 812), shot = process.argv[5] ?? "F:/temp/p1-lane-measure/choice_cards.png";
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(base, { waitUntil: "networkidle" });
const clickText = async (t, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
await clickText("기록 재생", 1500); await clickText("건너뛰기", 1500, 30); await clickText("기록선에 진입"); await clickText("알겠습니다"); await clickText("작전 지역 진입", 3500);
const info = await page.evaluate(() => [...document.querySelectorAll(".choice-card")].map((c) => { const r = c.getBoundingClientRect(), cs = getComputedStyle(c); return { h: Math.round(r.height), pad: cs.padding, gap: cs.rowGap, kids: [...c.children].map((k) => { const b = k.getBoundingClientRect(), ks = getComputedStyle(k); return { cls: (k.className?.toString() ?? "").slice(0, 36), h: Math.round(b.height), fs: ks.fontSize, lh: ks.lineHeight, mt: ks.marginTop, text: (k.innerText ?? "").replace(/\s+/g, " ").slice(0, 28) }; }) }; }));
await page.locator(".choice-card").first().scrollIntoViewIfNeeded().catch(() => {});
await page.screenshot({ path: shot });
console.log(JSON.stringify(info, null, 1));
await browser.close();
