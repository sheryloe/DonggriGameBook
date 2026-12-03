// Reaches the first event, checks the choice coach line, opens the 「내 정보」 modal and reports the noise/contamination rule block:
// text, whether any line is cut (scrollWidth > clientWidth), and how far the modal body has to scroll. Saves a screenshot per width.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const base = process.argv[2] ?? "http://localhost:5173/", w = Number(process.argv[3] ?? 375), h = Number(process.argv[4] ?? 812);
const shot = process.argv[5] ?? `F:/temp/stats_modal_${w}.png`;
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(base, { waitUntil: "networkidle" });
const clickText = async (t, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
await clickText("기록 재생", 1500); await clickText("건너뛰기", 1500, 30); await clickText("기록선에 진입"); await clickText("알겠습니다"); await clickText("작전 지역 진입", 3500);
const coach = await page.evaluate(() => document.querySelector("[data-part1-choice-coach]")?.textContent?.trim() ?? null);
const opened = await clickText(/내 정보|상태/, 800, 6);
const out = await page.evaluate(() => {
  const el = document.querySelector("[data-stat-rules]"); const modal = document.querySelector("#stats-title")?.closest("section");
  if (!el || !modal) return { found: false };
  const r = el.getBoundingClientRect(), m = modal.getBoundingClientRect();
  return { found: true, text: el.innerText, cutX: el.scrollWidth > el.clientWidth + 1, blockH: Math.round(r.height), blockW: Math.round(r.width), modalW: Math.round(m.width), modalH: Math.round(m.height), modalScrolls: modal.scrollHeight > modal.clientHeight + 1 };
});
await page.screenshot({ path: shot });
console.log(JSON.stringify({ w, coach, opened, ...out, errors }, null, 1));
await browser.close();
