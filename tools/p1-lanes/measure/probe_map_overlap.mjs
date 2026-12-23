// Reaches the CH01 map and compares node cards: overlaps between cards, cards cut by the canvas, lock-sentence clamp.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const [base, w, h, shot] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5]];
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(base, { waitUntil: "networkidle" });
const clickText = async (t, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
await clickText("기록 재생", 1500); await clickText("건너뛰기", 1500, 30); await clickText("기록선에 진입"); await clickText("알겠습니다"); await clickText("작전 지역 진입", 2500);
// finish the first event(s) until the map is shown
for (let i = 0; i < 40 && !(await page.locator(".map-canvas .map-node").count()); i++) {
  const cards = page.locator("[class*=choice]").locator("button:visible");
  if (await cards.count()) await cards.first().click().catch(() => {});
  await sleep(1500);
  for (const t of ["다음", "계속", "지도"]) await clickText(t, 900, 2);
}
await sleep(1500);
const r = await page.evaluate(() => {
  const nodes = [...document.querySelectorAll(".map-canvas .map-node")].map((n) => { const b = n.getBoundingClientRect(); const why = n.querySelector(".map-node-key-why"); return { id: n.dataset.mapNodeId, x: b.x, y: b.y + scrollY, w: b.width, h: b.height, why: why ? { text: why.textContent.trim().slice(0, 50), h: Math.round(why.getBoundingClientRect().height), scrollH: why.scrollHeight, clientH: why.clientHeight, fs: getComputedStyle(why).fontSize } : null }; });
  let overlaps = 0; const pairs = [];
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) { const a = nodes[i], b = nodes[j]; const ix = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), iy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (ix > 2 && iy > 2) { overlaps++; pairs.push([a.id, b.id, Math.round(ix), Math.round(iy)]); } }
  const canvas = document.querySelector(".map-canvas").getBoundingClientRect();
  return { count: nodes.length, overlaps, pairs: pairs.slice(0, 6), whyNodes: nodes.filter((n) => n.why).map((n) => ({ id: n.id, cardH: Math.round(n.h), ...n.why })), canvasH: Math.round(canvas.height), docW: document.documentElement.scrollWidth, vw: innerWidth };
});
await page.screenshot({ path: shot, fullPage: false });
console.log(JSON.stringify({ base, w, ...r }));
await browser.close();
