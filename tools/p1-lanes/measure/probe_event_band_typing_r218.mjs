// r218: the choice band while the typewriter still runs (t=700ms): shown? press → typing finished, first card under the HUD? Also checks a keyboard Tab reaches the band, and that the band does not exist at >480px.
// Usage: node probe_event_band_typing_r218.mjs <url> <saveDir> <w> <h> <out.json> [large=0]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, w, h, outFile, large = "0"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1"; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ids = { CH02: "EV_CH02_ENTRY", CH03: "EV_CH03_ENTRY", CH05: "EV_CH05_ENTRY" };
const browser = await chromium.launch({ headless: true }); const out = [];
for (const [ch, id] of Object.entries(ids)) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } }); const page = await ctx.newPage();
  await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); if (large === "1") localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: "large", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: true })); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8"), large });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
  await page.evaluate((eid) => { const st = window.__part1Store.getState(); st.setScreen("EVENT"); st.setEvent(eid); }, id); await sleep(700);
  const read = () => page.evaluate(() => { const b = document.querySelector("[data-event-choice-band]"); const c = document.querySelector(".novel-choice-card"); const hud = document.querySelector(".hud-container"); return { typing: document.querySelectorAll(".typing-rest").length, band: b?.getAttribute("data-event-choice-band"), bandTop: b ? Math.round(b.getBoundingClientRect().top) : null, bandH: b ? Math.round(b.getBoundingClientRect().height) : null, card: c ? Math.round(c.getBoundingClientRect().top) : null, hudBottom: hud ? Math.round(hud.getBoundingClientRect().bottom) : null, scrollY: Math.round(scrollY), innerH: innerHeight, ox: document.documentElement.scrollWidth - innerWidth, label: (b?.innerText || "").replace(/\s+/g, " ") }; });
  const during = await read(); await page.screenshot({ path: outFile.replace(/\.json$/, "") + `_${id}_${w}_typing.png` });
  // keyboard: Tab until the band button is focused (max 40)
  let tabs = null; for (let i = 0; i < 40; i++) { await page.keyboard.press("Tab"); if (await page.evaluate(() => document.activeElement?.classList.contains("event-choice-band-go"))) { tabs = i + 1; break; } }
  await page.evaluate(() => { document.activeElement?.blur?.(); scrollTo(0, 0); }); await sleep(300);
  await page.locator("[data-event-choice-band] button").first().click({ timeout: 3000 }); await sleep(1400);
  const after = await read(); await page.screenshot({ path: outFile.replace(/\.json$/, "") + `_${id}_${w}_pressed.png` });
  out.push({ id, w, large, during, tabs, after, typingDone: after.typing === 0, cardUnderHud: after.card != null && after.card >= after.hudBottom - 1, cardVisible: after.card != null && after.card < after.innerH });
  console.log(JSON.stringify(out.at(-1)));
  await ctx.close();
}
// wide screen: no band shown
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const page = await ctx.newPage();
await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_CH03.json`, "utf8") });
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500); const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
await page.evaluate(() => { const st = window.__part1Store.getState(); st.setScreen("EVENT"); st.setEvent("EV_CH03_ENTRY"); }); await sleep(1500);
out.push({ wide1280: await page.evaluate(() => { const b = document.querySelector("[data-event-choice-band]"); return { exists: !!b, display: b ? getComputedStyle(b).display : null, state: b?.getAttribute("data-event-choice-band") }; }) });
console.log(JSON.stringify(out.at(-1)));
fs.writeFileSync(outFile, JSON.stringify(out, null, 1)); await browser.close();
