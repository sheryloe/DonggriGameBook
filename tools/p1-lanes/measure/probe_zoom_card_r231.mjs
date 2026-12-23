// r231 (rubric 48): at 200% zoom (180px page) which parts of an event's choice card leave the page, and what a candidate CSS does. Usage: node probe_zoom_card_r231.mjs <url> <saveFile> <eventId> <w> <h> [zoom=2] [cssFile]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import { openPage, sleep } from "./_c16.mjs";
import fs from "node:fs";
const [url, save, ev, W, H, zoom = "2", cssFile = ""] = process.argv.slice(2);
const z = Number(zoom); const browser = await chromium.launch({ headless: true });
const { ctx, page } = await openPage(browser, url, { w: Math.round(W / z), h: Math.round(H / z), save, settings: { textSpeed: "instant", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: true }, dpr: z });
await page.evaluate((e) => { const s = window.__part1Store.getState(); s.setScreen("EVENT"); s.setEvent(e); }, ev); await sleep(1500);
for (let i = 0; i < 40; i += 1) { if (!(await page.locator(".choice-card.is-locked").count())) break; await sleep(500); } await sleep(300);
if (cssFile) { await page.evaluate((css) => { const t = document.createElement("style"); t.textContent = css; document.head.appendChild(t); }, fs.readFileSync(cssFile, "utf8")); await sleep(400); }
console.log(JSON.stringify(await page.evaluate(() => {
  const vw = document.documentElement.clientWidth; const out = [];
  for (const card of document.querySelectorAll(".choice-card")) {
    const cr = card.getBoundingClientRect();
    const kids = []; for (const el of card.querySelectorAll("*")) { const r = el.getBoundingClientRect(); if (r.width < 1) continue; if (r.right > vw + 0.5 || r.right > cr.right + 0.5) kids.push(`${el.tagName.toLowerCase()}.${String(el.className).split(/\s+/).slice(0, 2).join(".")} right=${Math.round(r.right)} w=${Math.round(r.width)} "${(el.textContent || "").trim().slice(0, 16)}"`); }
    const cs = getComputedStyle(card); const par = card.parentElement.getBoundingClientRect(); out.push({ id: card.getAttribute("data-choice-id"), cls: String(card.className).slice(0,80), tr: cs.transform, minW: cs.minWidth, mar: cs.margin, bw: cs.borderWidth, boxSizing: cs.boxSizing, parentCls: String(card.parentElement.className).slice(0,60), parent: [Math.round(par.left), Math.round(par.right)], offW: card.offsetWidth, left: Math.round(cr.left), right: Math.round(cr.right), w: Math.round(cr.width), kids: kids.slice(0, 6) });
  }
  return { vw, sw: document.documentElement.scrollWidth, cards: out };
}), null, 1));
await browser.close();
