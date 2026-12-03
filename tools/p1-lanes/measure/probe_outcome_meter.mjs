// Opens a routine outcome event through the DEV event runner hook and reports the auto-advance meter: its buttons, widths,
// whether the countdown text is cut, and whether 「바로 넘김」 moves the scene on. DEV server only (window.__part1EventRunner).
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const base = process.argv[2] ?? "http://localhost:5173/", w = Number(process.argv[3] ?? 375), h = Number(process.argv[4] ?? 812);
const eventId = process.argv[5] ?? "EV_CH01_AGENCY_OUTCOME_CH01_LOBBY_CORRIDOR", shot = process.argv[6] ?? `F:/temp/outcome_meter_${w}.png`;
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(base, { waitUntil: "networkidle" });
const clickText = async (t, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
await clickText("기록 재생", 1500); await clickText("건너뛰기", 1500, 30); await clickText("기록선에 진입"); await clickText("알겠습니다"); await clickText("작전 지역 진입", 3500);
// Real path: take the first available choice on every event, walk the map with the runner, until an outcome shows its auto meter.
const nodes = ["YD-02", "YD-03", "YD-04", "YD-05"]; let ni = 0, reached = false;
for (let i = 0; i < 40 && !reached; i++) {
  if (await page.locator("[data-outcome-auto-meter]").count()) { reached = true; break; }
  const st = await page.evaluate(() => window.__part1Store.getState().currentScreenId);
  if (st === "CHAPTER_MAP") { await page.evaluate((n) => window.__part1EventRunner.enterNode(n), nodes[Math.min(ni++, nodes.length - 1)]); await sleep(1200); continue; }
  const card = page.locator(".choice-card.is-available").first();
  if (await card.count()) { await card.click().catch(() => {}); await sleep(900); } else await sleep(500);
}
const before = await page.evaluate(() => {
  const meter = document.querySelector("[data-outcome-auto-meter]"); if (!meter) return { found: false, event: window.__part1Store.getState().currentEventId };
  const r = meter.getBoundingClientRect(), small = meter.querySelector("small").getBoundingClientRect();
  return { found: true, event: window.__part1Store.getState().currentEventId, state: meter.getAttribute("data-outcome-auto-meter"), text: meter.querySelector("small").innerText, meterW: Math.round(r.width), meterH: Math.round(r.height), textW: Math.round(small.width), textH: Math.round(small.height),
    buttons: [...meter.querySelectorAll("button")].map((b) => ({ t: b.innerText.trim(), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height), x: Math.round(b.getBoundingClientRect().left) })), overflowX: document.documentElement.scrollWidth > window.innerWidth };
});
await page.screenshot({ path: shot });
let after = null;
if (before.found) { await page.locator("[data-outcome-skip]").click(); await sleep(1500); after = await page.evaluate(() => ({ event: window.__part1Store.getState().currentEventId, screen: window.__part1Store.getState().currentScreenId })); }
console.log(JSON.stringify({ w, eventId, before, after, errors }, null, 1));
await browser.close();
