// r223 (rubric 26 / 36): event screens. Per event, while the scene types (every 100 ms): the first choice card's document y (null = the rail is held back, not drawn), the bar state,
// then after typing: whether the first card's top is on the first screen, the bar's overlap with scene text blocks and with controls at scroll 0 and at the end of the page,
// and what a tap on the bar does. Usage: node probe_event_r223.mjs <url> <saveDir> <eventsJson> <w> <h> <outPrefix> [large=0]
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
  await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large === "1" ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8"), large });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
  for (const id of ids) {
    await page.evaluate((eid) => { const st = window.__part1Store.getState(); st.setScreen("EVENT"); st.setEvent(eid); }, id);
    const samples = []; const t0 = Date.now();
    while (Date.now() - t0 < 30000) {
      const s = await page.evaluate(() => {
        const cs = [...document.querySelectorAll(".event-copy .typing-container")];
        const rest = document.querySelectorAll(".event-copy .typing-rest").length;
        const pending = cs.filter((c) => c.classList.contains("is-pending")).length;
        const card = document.querySelector(".novel-choice-card, .choice-card");
        const r = card ? card.getBoundingClientRect() : null;
        const visible = !!r && r.width > 0 && r.height > 0;
        const band = document.querySelector(".event-choice-band");
        const br = band ? band.getBoundingClientRect() : null;
        return { rest, pending, n: cs.length, cardY: visible ? Math.round(r.top + scrollY) : null, held: !!card && !visible, docH: document.documentElement.scrollHeight, band: band?.dataset.eventChoiceBand ?? null, bandH: br ? Math.round(br.height) : 0 };
      });
      samples.push({ t: Date.now() - t0, ...s });
      if (s.rest === 0 && s.pending === 0 && Date.now() - t0 > 800) break;
      await sleep(100);
    }
    await sleep(600);
    const visibleY = samples.map((s) => s.cardY).filter((y) => y !== null);
    const heldSamples = samples.filter((s) => s.held).length;
    const shiftWhileTyping = visibleY.length > 1 ? Math.max(...visibleY) - Math.min(...visibleY) : 0;
    const firstVisibleY = visibleY[0] ?? null; const lastY = visibleY.at(-1) ?? null;
    await page.evaluate(() => scrollTo(0, 0)); await sleep(400);
    const measure = () => page.evaluate(() => {
      const band = document.querySelector(".event-choice-band"); const bandShown = band?.dataset.eventChoiceBand === "shown";
      const br = band ? band.getBoundingClientRect() : null;
      const inter = (a, b) => Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) * (Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) > 0 ? 1 : 0);
      let textPx = 0, ctlPx = 0, lines = 0, ctl = 0;
      if (bandShown && br) {
        for (const p of document.querySelectorAll(".event-screen .scene-block .typing-container, .event-screen .event-title")) {
          const rr = p.getBoundingClientRect(); if (rr.width < 2 || rr.height < 2) continue;
          const v = inter(br, rr); if (v > 0) { textPx += v; lines += 1; }
        }
        for (const c of document.querySelectorAll(".event-screen button, .event-screen summary, .event-screen a[href]")) {
          const rr = c.getBoundingClientRect(); if (rr.width < 2 || rr.height < 2 || c.closest(".event-choice-band")) continue;
          const v = inter(br, rr); if (v > 0) { ctlPx += v; ctl += 1; }
        }
      }
      const card = document.querySelector(".novel-choice-card, .choice-card"); const r = card ? card.getBoundingClientRect() : null;
      return { bandShown, bandH: br ? Math.round(br.height) : 0, bandTop: br ? Math.round(br.top) : null, textOverlapPx: Math.round(textPx), textLines: lines, controlOverlapPx: Math.round(ctlPx), controls: ctl, cardTopInView: !!r && r.height > 0 && r.top < innerHeight, cardTop: r ? Math.round(r.top) : null, innerH: innerHeight, docH: document.documentElement.scrollHeight, ox: document.documentElement.scrollWidth - innerWidth };
    });
    const atTop = await measure();
    await page.screenshot({ path: `${outPrefix}_${id}_${w}.png` });
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await sleep(500);
    const atEnd = await measure();
    await page.evaluate(() => scrollTo(0, 0)); await sleep(400);
    let tap = null;
    if (atTop.bandShown) {
      await page.locator(".event-choice-band-go").click({ timeout: 3000 }).catch(() => {}); await sleep(1200);
      tap = await page.evaluate(() => { const c = document.querySelector(".novel-choice-card, .choice-card"); const r = c ? c.getBoundingClientRect() : null; const hud = document.querySelector(".hud-container"); return { cardTop: r ? Math.round(r.top) : null, hudBottom: hud ? Math.round(hud.getBoundingClientRect().bottom) : 0, onScreen: !!r && r.height > 0 && r.top >= 0 && r.top < innerHeight }; });
    }
    const cardSeries = visibleY.filter((y, i) => i === 0 || y !== visibleY[i - 1]);
    const row = { ch, id, w, large, cardSeries, doneMs: samples.at(-1).t, heldSamples, nSamples: samples.length, visibleSamples: visibleY.length, firstVisibleY, lastY, shiftWhileVisible: shiftWhileTyping, bandShownWhileTyping: samples.filter((s) => s.band === "shown").length, atTop, atEnd, tap };
    out.push(row);
    console.log(JSON.stringify({ id, w, doneMs: row.doneMs, held: heldSamples, vis: visibleY.length, shift: shiftWhileTyping, top: [atTop.bandShown, atTop.textOverlapPx, atTop.controlOverlapPx, atTop.cardTopInView], end: [atEnd.bandShown, atEnd.textOverlapPx, atEnd.controlOverlapPx], tap: tap?.onScreen }));
  }
  await ctx.close();
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(out, null, 1));
await browser.close();
