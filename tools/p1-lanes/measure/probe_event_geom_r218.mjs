// r218: dialogue-heavy event first screen — block geometry of the event head, the band and the first card; shots at scroll 0 (settled) and after the band is pressed.
// Usage: node probe_event_geom_r218.mjs <url> <saveDir> <eventsJson> <w> <h> <outPrefix> [large=0]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, evFile, w, h, outPrefix, large = "0"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const events = JSON.parse(fs.readFileSync(evFile, "utf8"));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
for (const [ch, ids] of Object.entries(events)) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); if (large === "1") localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: "large", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: true })); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8"), large });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
  for (const id of ids) {
    await page.evaluate((eid) => { const st = window.__part1Store.getState(); st.setScreen("EVENT"); st.setEvent(eid); }, id);
    await sleep(900);
    const geom = () => page.evaluate(() => {
      const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { y: Math.round(b.top + scrollY), h: Math.round(b.height), b: Math.round(b.bottom + scrollY) }; };
      const cards = [...document.querySelectorAll(".novel-choice-card, .choice-card")];
      const band = document.querySelector("[data-event-choice-band]");
      const bandVisible = band ? (band.getAttribute("data-event-choice-band") === "shown" && getComputedStyle(band).visibility !== "hidden" && band.getBoundingClientRect().height > 0) : false;
      // pixels of any card/button covered by the band
      let cover = 0;
      if (band && bandVisible) { const br = band.getBoundingClientRect(); for (const el of document.querySelectorAll("button, a, .choice-card, summary")) { if (band.contains(el)) continue; const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.display === "none") continue; const ow = Math.min(br.right, r.right, innerWidth) - Math.max(br.left, r.left, 0); const oh = Math.min(br.bottom, r.bottom, innerHeight) - Math.max(br.top, r.top, 0); if (ow > 0 && oh > 0) cover += ow * oh; } }
      return {
        innerH: innerHeight, scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight,
        hud: R(document.querySelector(".part1-hud, header.hud, [class*=hud]")),
        meta: R(document.querySelector(".novel-event-meta")), title: R(document.querySelector(".event-title")), header: R(document.querySelector(".novel-event-header")),
        focus: R(document.querySelector(".ch01-scene-focus")), stack: R(document.querySelector(".novel-scene-stack")),
        carry: R(document.querySelector(".event-carry-line")), rail: R(document.querySelector(".novel-choice-rail")),
        firstCardTop: cards[0] ? Math.round(cards[0].getBoundingClientRect().top) : null, cards: cards.length,
        cardTopVisible: cards[0] ? cards[0].getBoundingClientRect().top < innerHeight - 1 : false,
        band: band ? { state: band.getAttribute("data-event-choice-band"), visible: bandVisible, rect: R(band), fixedTop: Math.round(band.getBoundingClientRect().top), text: (band.innerText || "").replace(/\s+/g, " ").trim() } : null,
        coverPx: Math.round(cover), overflowX: document.documentElement.scrollWidth - innerWidth,
      };
    });
    for (let i = 0; i < 50; i += 1) { const t = await page.evaluate(() => document.querySelectorAll(".typing-rest").length); if (!t) break; await sleep(600); }
    await sleep(500);
    await page.evaluate(() => scrollTo(0, 0)); await sleep(300);
    const g0 = await geom();
    await page.screenshot({ path: `${outPrefix}_${id}_${w}_first.png` });
    let pressed = null, g1 = null;
    const band = page.locator("[data-event-choice-band] button").first();
    if (g0.band?.visible && await band.count()) { await band.click({ timeout: 2000 }).catch(() => {}); await sleep(1200); g1 = await geom(); await page.screenshot({ path: `${outPrefix}_${id}_${w}_after.png` }); pressed = true; }
    // scroll through the page: band must not cover buttons at any point
    let maxCover = g0.coverPx; const stepsY = []; for (let y = 0; y < g0.docH; y += Math.max(100, Math.round(g0.innerH * 0.4))) { await page.evaluate((yy) => scrollTo(0, yy), y); await sleep(250); const g = await geom(); maxCover = Math.max(maxCover, g.coverPx); stepsY.push({ y, band: g.band?.visible ?? false, cover: g.coverPx }); }
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await sleep(300); const gEnd = await geom();
    out.push({ ch, id, first: g0, pressed, after: g1, maxCover, end: gEnd, scrollSteps: stepsY });
    console.log(JSON.stringify({ id, w, firstCardTop: g0.firstCardTop, cardTopVisible: g0.cardTopVisible, band: g0.band && { v: g0.band.visible, t: g0.band.text }, pressed, afterCardTop: g1?.firstCardTop, maxCover, endBand: gEnd.band?.visible, hdr: g0.header?.h, meta: g0.meta?.h, title: g0.title?.h }));
  }
  await ctx.close();
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(out, null, 1));
await browser.close();
