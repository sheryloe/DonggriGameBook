// r182: prints every map node card + thumbnail rect (and the card that covers the thumb centre) for a chapter save. Usage: node probe_thumb_rects_r182.mjs <save.json> <w> <h> <url> [chapter]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [file, w, h, base] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: w, height: h } });
const page = await ctx.newPage();
await page.addInitScript(({ k, v }) => { localStorage.setItem(k, v); }, { k: "donggri-part1-survival-save-v1", v: fs.readFileSync(file, "utf8") });
await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
for (let i = 0; i < 12 && !(await page.locator("button[data-map-node-id]").count()); i++) {
  const b = page.getByRole("button", { name: /작전 계속|작전 지역 진입|알겠습니다|기록선에 진입|건너뛰기/ }).first();
  if (await b.count()) await b.click().catch(() => {});
  await sleep(900);
  const card = page.locator(".choice-card.is-available").first();
  if (!(await page.locator("button[data-map-node-id]").count()) && await card.count()) { await card.click({ force: true }).catch(() => {}); await sleep(1500); }
}
await sleep(2000);
const rows = await page.evaluate(() => [...document.querySelectorAll("button[data-map-node-id]")].map((n) => {
  const r = n.getBoundingClientRect(); const t = n.querySelector("img")?.getBoundingClientRect();
  const cx = t ? t.x + t.width / 2 : 0, cy = t ? t.y + t.height / 2 : 0;
  const top = t ? document.elementFromPoint(cx, cy) : null;
  return { id: n.dataset.mapNodeId, card: [r.x, r.y + scrollY, r.width, r.height].map(Math.round), thumb: t ? [t.x, t.y + scrollY, t.width, t.height].map(Math.round) : null, topAtThumbCentre: top?.closest("button[data-map-node-id]")?.dataset.mapNodeId ?? top?.className ?? null };
}));
console.log(JSON.stringify(rows));
await browser.close();
