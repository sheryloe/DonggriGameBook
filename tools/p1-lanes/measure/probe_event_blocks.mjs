// Plays the first events at 375px and dumps the document height and the tall blocks of every event screen.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const base = process.argv[2] ?? "http://localhost:5173/";
const w = Number(process.argv[3] ?? 375), h = Number(process.argv[4] ?? 812), outFile = process.argv[5] ?? "F:/temp/p1-lane-measure/event_blocks.json";
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(base, { waitUntil: "networkidle" });
const clickText = async (t, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
await clickText("기록 재생", 1500); await clickText("건너뛰기", 1500, 30); await clickText("기록선에 진입"); await clickText("알겠습니다"); await clickText("작전 지역 진입", 2500);
const events = [];
for (let round = 0; round < 14 && events.length < 5; round++) {
  await sleep(2500); // let the text finish revealing
  const info = await page.evaluate(() => {
    const root = document.querySelector(".event-layout") ?? document.querySelector(".event-screen");
    if (!root || !document.querySelector(".event-copy")) return null;
    const rows = [];
    const walk = (el, d) => { for (const c of [...el.children]) { const r = c.getBoundingClientRect(); if (r.height > 40) rows.push({ d, tag: c.tagName.toLowerCase(), cls: (c.className?.toString() ?? "").slice(0, 50), y: Math.round(r.top + scrollY), h: Math.round(r.height), text: (c.innerText ?? "").replace(/\s+/g, " ").slice(0, 36) }); if (d < 1) walk(c, d + 1); } };
    walk(root, 0);
    return { title: document.querySelector(".event-copy h1, .event-copy h2")?.textContent?.trim() ?? "", docH: document.documentElement.scrollHeight, rows };
  });
  if (info) { events.push(info); if (process.env.P1_SHOT) await page.screenshot({ path: `${process.env.P1_SHOT}_${events.length}.png`, fullPage: true }); }
  const cards = page.locator("[class*=choice]").locator("button:visible");
  if (await cards.count()) await cards.first().click().catch(() => {});
  await sleep(1800);
  for (const t of ["다음", "계속", "지도"]) await clickText(t, 900, 2);
}
fs.writeFileSync(outFile, JSON.stringify(events, null, 1));
console.log(events.map((e) => `${e.docH}px ${e.title}`).join("\n"));
await browser.close();
