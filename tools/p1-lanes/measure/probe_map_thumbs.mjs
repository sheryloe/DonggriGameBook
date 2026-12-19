// Takes the first choice on every event until the chapter map shows, then reports the thumbnail focus point of every node
// (computed transform-origin of .map-node-thumb), the closest pair, and the HUD chips (width, cut). DEV server (window.__part1Store).
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const base = process.argv[2] ?? "http://localhost:5173/", w = Number(process.argv[3] ?? 1280), h = Number(process.argv[4] ?? 800);
const shot = process.argv[5] ?? `F:/temp/map_thumbs_${w}.png`;
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
const errors = []; page.on("pageerror", (e) => errors.push(String(e))); page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(base, { waitUntil: "networkidle" });
const clickText = async (t, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
await clickText("기록 재생", 1500); await clickText("건너뛰기", 1500, 30); await clickText("기록선에 진입"); await clickText("알겠습니다"); await clickText("작전 지역 진입", 3500);
for (let i = 0; i < 20; i++) {
  if (await page.evaluate(() => window.__part1Store.getState().currentScreenId) === "CHAPTER_MAP") break;
  const card = page.locator(".choice-card.is-available").first();
  if (await card.count()) { await card.click().catch(() => {}); await sleep(1200); } else await sleep(700);
}
await sleep(1500);
const out = await page.evaluate(() => {
  const nodes = [...document.querySelectorAll(".map-node")].map((el) => {
    const img = el.querySelector(".map-node-thumb"); if (!img) return null;
    const [x, y] = getComputedStyle(img).transformOrigin.split(" ").map(parseFloat); const r = img.getBoundingClientRect();
    return { id: el.getAttribute("data-node-id") ?? el.id ?? el.textContent.trim().slice(0, 12), fx: Math.round(x / (img.offsetWidth || 1) * 100), fy: Math.round(y / (img.offsetHeight || 1) * 100), w: Math.round(r.width) };
  }).filter(Boolean);
  let min = 1e9; for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) min = Math.min(min, Math.hypot(nodes[i].fx - nodes[j].fx, nodes[i].fy - nodes[j].fy));
  const chips = [...document.querySelectorAll(".hud-container .hud-actions > .status-chip")].map((c) => ({ text: c.textContent.trim().slice(0, 14), w: Math.round(c.getBoundingClientRect().width * 10) / 10, cut: c.scrollWidth > c.clientWidth + 1 }));
  return { screen: window.__part1Store.getState().currentScreenId, count: nodes.length, closestPair: Math.round(min * 10) / 10, nodes, chips };
});
await page.screenshot({ path: shot });
console.log(JSON.stringify({ w, ...out, errors }, null, 1));
await browser.close();
