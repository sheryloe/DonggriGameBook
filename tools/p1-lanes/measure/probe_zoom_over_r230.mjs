// r230: which elements leave a 180-188px page (200% zoom of a 360-375 phone) on an event screen. Usage: node probe_zoom_over_r230.mjs <url> <saveFile> <eventId> <w> <h> [zoom=2]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import { openPage, sleep } from "./_c16.mjs";
const [url, save, ev, W, H, zoom = "2"] = process.argv.slice(2);
const z = Number(zoom); const browser = await chromium.launch({ headless: true });
const { ctx, page } = await openPage(browser, url, { w: Math.round(W / z), h: Math.round(H / z), save, settings: { textSpeed: "instant", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: true }, dpr: z });
await page.evaluate((e) => { const s = window.__part1Store.getState(); s.setScreen("EVENT"); s.setEvent(e); }, ev); await sleep(1500);
for (let i = 0; i < 40; i += 1) { if (!(await page.locator(".choice-card.is-locked").count())) break; await sleep(500); } await sleep(300);
console.log(JSON.stringify(await page.evaluate(() => { const vw = document.documentElement.clientWidth; const out = []; for (const el of document.body.querySelectorAll("*")) { const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; if (r.right > vw + 0.5) out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(/\s+/).slice(0, 2).join(".")} right=${Math.round(r.right)} w=${Math.round(r.width)} ws=${getComputedStyle(el).whiteSpace}`); } return { vw, sw: document.documentElement.scrollWidth, out: out.slice(0, 14) }; }), null, 1));
await browser.close();
