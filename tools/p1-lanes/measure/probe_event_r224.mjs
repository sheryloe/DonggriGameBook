// r224 (rubric 36 / 26): event screens on a phone. Per event (opened with setEvent in DEV): while the scene types (every 100 ms) the fixed 「선택 N개」 bar's state and its overlap with scene text and with controls;
// after typing: the in-flow bar (`[data-event-inline-band]`, r224) or, for older builds, the fixed bar; overlap of whatever bar is fixed with text/controls at scroll 0 and at the end of the page, the first card's top (on the first screen?),
// the top line for long scenes (`[data-event-long-note]`), and what a tap on the bar does. Usage: node probe_event_r224.mjs <url> <saveDir> <eventsJson> <w> <h> <outPrefix> [large=0]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, evFile, w, h, outPrefix, large = "0"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const events = JSON.parse(fs.readFileSync(evFile, "utf8"));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
const OVERLAP = () => {
  const inter = (a, b) => (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 ? Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : 0);
  const fixedBars = [...document.querySelectorAll(".event-choice-band")].filter((b) => b.dataset.eventChoiceBand === "shown");
  let textPx = 0, textMax = 0, ctlPx = 0, ctlMax = 0, ctlKey = null;
  for (const bar of fixedBars) {
    const br = bar.getBoundingClientRect();
    for (const p of document.querySelectorAll(".event-screen .scene-block .typing-container, .event-screen .event-title")) { const rr = p.getBoundingClientRect(); if (rr.width < 2 || rr.height < 2) continue; const v = inter(br, rr); if (v > 0) { textPx += v; textMax = Math.max(textMax, v); } }
    for (const c of document.querySelectorAll(".event-screen button, .event-screen summary, .event-screen a[href]")) { if (c.closest(".event-choice-band")) continue; const rr = c.getBoundingClientRect(); if (rr.width < 2 || rr.height < 2) continue; const v = inter(br, rr); if (v > 0) { ctlPx += v; ctlMax = Math.max(ctlMax, v); ctlKey ??= (c.innerText || "").replace(/\s+/g, " ").slice(0, 24); } }
  }
  const inline = document.querySelector("[data-event-inline-band]"); const ir = inline ? inline.getBoundingClientRect() : null;
  const longNote = document.querySelector("[data-event-long-note]"); const lr = longNote ? longNote.getBoundingClientRect() : null;
  const card = document.querySelector(".novel-choice-card, .choice-card"); const r = card ? card.getBoundingClientRect() : null; const vis = !!r && r.width > 0 && r.height > 0;
  const rail = document.querySelector(".event-screen .novel-choice-rail");
  return {
    fixedShown: fixedBars.length, fixedH: fixedBars[0] ? Math.round(fixedBars[0].getBoundingClientRect().height) : 0, textPx: Math.round(textPx), textMax: Math.round(textMax), ctlPx: Math.round(ctlPx), ctlMax: Math.round(ctlMax), ctlKey,
    inline: !!inline && ir.width > 0 && ir.height > 0, inlineTop: ir ? Math.round(ir.top + scrollY) : null, inlineH: ir ? Math.round(ir.height) : 0, inlineText: inline ? (inline.innerText || "").replace(/\s+/g, " ").slice(0, 60) : null,
    longNote: !!longNote && lr.height > 0, longNoteText: longNote ? (longNote.innerText || "").replace(/\s+/g, " ").slice(0, 80) : null,
    held: rail ? rail.dataset.revealHold === "true" : null, cardY: vis ? Math.round(r.top + scrollY) : null, cardTopView: vis ? Math.round(r.top) : null, innerH: innerHeight, scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, ox: document.documentElement.scrollWidth - innerWidth,
    bodyBottom: (() => { const bs = [...document.querySelectorAll(".event-screen .scene-block")].filter((b) => b.getBoundingClientRect().height > 2); const l = bs.at(-1); return l ? Math.round(l.getBoundingClientRect().bottom + scrollY) : null; })(),
  };
};
for (const [ch, ids] of Object.entries(events)) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200))); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large === "1" ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8"), large });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
  for (const id of ids) {
    await page.evaluate((eid) => { const st = window.__part1Store.getState(); st.setScreen("EVENT"); st.setEvent(eid); }, id);
    await sleep(120);
    const samples = []; const t0 = Date.now();
    while (Date.now() - t0 < 30000) {
      const s = await page.evaluate(() => {
        const cs = [...document.querySelectorAll(".event-copy .typing-container")];
        return { skip: Boolean(document.querySelector(".event-reveal-skip")), rest: document.querySelectorAll(".event-copy .typing-rest").length, pending: cs.filter((c) => c.classList.contains("is-pending")).length, n: cs.length };
      });
      const o = await page.evaluate(OVERLAP);
      samples.push({ t: Date.now() - t0, ...s, ...o });
      if (!s.skip && s.rest === 0 && s.pending === 0 && Date.now() - t0 > 800) break;
      await sleep(100);
    }
    await sleep(700);
    const typing = samples.slice(0, -1);
    await page.evaluate(() => scrollTo(0, 0)); await sleep(500);
    const atTop = await page.evaluate(OVERLAP);
    await page.screenshot({ path: `${outPrefix}_${id}_${w}.png` });
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await sleep(500);
    const atEnd = await page.evaluate(OVERLAP);
    await page.evaluate(() => scrollTo(0, 0)); await sleep(400);
    let tap = null;
    const barSel = atTop.inline ? "[data-event-inline-band] button" : atTop.fixedShown ? ".event-choice-band-go" : null;
    if (barSel) {
      await page.locator(barSel).first().click({ timeout: 3000 }).catch(() => {}); await sleep(1300);
      tap = await page.evaluate(() => { const c = document.querySelector(".novel-choice-card, .choice-card"); const r = c ? c.getBoundingClientRect() : null; const hud = document.querySelector(".hud-container"); return { cardTop: r ? Math.round(r.top) : null, hudBottom: hud ? Math.round(hud.getBoundingClientRect().bottom) : 0, onScreen: !!r && r.height > 0 && r.top >= 0 && r.top < innerHeight }; });
    }
    const row = {
      ch, id, w, large, doneMs: samples.at(-1).t, nSamples: samples.length,
      typingFixedShown: typing.filter((s) => s.fixedShown).length, typingTextMax: Math.max(0, ...typing.map((s) => s.textMax)), typingCtlMax: Math.max(0, ...typing.map((s) => s.ctlMax)),
      cardYFirstSeen: (typing.map((s) => s.cardY).find((y) => y !== null) ?? null), heldSamples: typing.filter((s) => s.held).length,
      atTop, atEnd, tap, errors: errors.length,
      cardFirstScreen: atTop.cardTopView !== null && atTop.cardTopView < atTop.innerH,
    };
    out.push(row);
    console.log(JSON.stringify({ id, w, done: row.doneMs, typFixed: row.typingFixedShown, typText: row.typingTextMax, typCtl: row.typingCtlMax, topFixed: atTop.fixedShown, topText: atTop.textMax, topCtl: atTop.ctlMax, inline: atTop.inline, longNote: atTop.longNote, cardY: atTop.cardY, first: row.cardFirstScreen, tap: tap?.onScreen ?? null, endText: atEnd.textMax, endCtl: atEnd.ctlMax, ox: atTop.ox }));
  }
  await ctx.close();
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(out, null, 1));
await browser.close();
