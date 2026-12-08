// r227 (rubric 4/11/26/36): the event screen at rest (text typed through the skip button) on a phone, first screen = scroll 0. Per event opened with setEvent (DEV):
// is the first choice card, the in-flow 「다음 행동 · 선택 N개」 line (data-event-inline-band), the top line for long scenes (data-event-long-note) or the fixed bar inside the first screen (an indicator that a choice waits),
// where the carry-over box (.route-summary-receipt) sits (top/bottom, fully inside the first screen?), the fixed bar's overlap with text, errors.
// Usage: node probe_event_first_r227.mjs <url> <saveDir> <eventsJson> <w> <h> <outPrefix> [large=0] [chapters=CH02,CH03,CH04,CH05]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, evFile, w, h, outPrefix, large = "0", only = "CH02,CH03,CH04,CH05"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const events = JSON.parse(fs.readFileSync(evFile, "utf8"));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
const MEASURE = () => {
  const H = innerHeight; const hud = document.querySelector(".hud-container"); const hs = hud ? getComputedStyle(hud) : null;
  const hudBottom = hud && hs && ["sticky", "fixed"].includes(hs.position) ? Math.round(hud.getBoundingClientRect().bottom) : 0;
  const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2) return null; return { top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY), h: Math.round(b.height) }; };
  const inView = (r) => !!r && r.top >= hudBottom && r.bottom <= H;
  const card = R(document.querySelector(".novel-choice-card, .choice-card")); const inline = R(document.querySelector("[data-event-inline-band]")); const note = R(document.querySelector("[data-event-long-note]"));
  const fixedEl = [...document.querySelectorAll(".event-choice-band")].find((b) => b.dataset.eventChoiceBand === "shown"); const fixed = fixedEl ? R(fixedEl) : null;
  const carry = R(document.querySelector(".route-summary-receipt"));
  const textEls = [...document.querySelectorAll(".event-screen .scene-block, .event-screen .event-title")].map(R).filter(Boolean);
  const textBottom = textEls.length ? Math.max(...textEls.map((r) => r.bottom)) : 0;
  const fixedTextOverlap = fixed ? Math.max(0, ...textEls.map((t) => Math.max(0, Math.min(t.bottom, fixed.bottom) - Math.max(t.top, fixed.top)))) : 0;
  const rail = document.querySelector(".event-screen .novel-choice-rail");
  return { H, hudBottom, docH: document.documentElement.scrollHeight, ox: document.documentElement.scrollWidth - innerWidth, card, cardIn: !!card && card.top < H, inline, inlineIn: inView(inline), note, noteIn: inView(note), fixed, fixedIn: !!fixed, carry, carryIn: inView(carry), carryTopIn: !!carry && carry.top < H, fixedTextOverlap, textBottom, railHidden: rail ? getComputedStyle(rail).display === "none" : null, screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), title: (document.querySelector(".event-title")?.innerText || "").replace(/\s+/g, " ").slice(0, 40), nCards: document.querySelectorAll(".novel-choice-card, .choice-card").length };
};
for (const [ch, ids] of Object.entries(events)) {
  if (!only.split(",").includes(ch)) continue;
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
  await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large === "1" ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false })); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8"), large });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
  for (const id of ids) {
    await page.evaluate((eid) => { const st = window.__part1Store.getState(); st.setScreen("EVENT"); st.setEvent(eid); }, id);
    await sleep(450);
    const sk = page.locator(".event-reveal-skip").first(); if (await sk.count()) { await sk.click({ timeout: 1500 }).catch(() => {}); }
    // wait for the typed state to settle (no skip button, no pending lines)
    for (let i = 0; i < 40; i += 1) { const done = await page.evaluate(() => !document.querySelector(".event-reveal-skip") && document.querySelectorAll(".event-copy .typing-rest").length === 0 && document.querySelectorAll(".event-copy .typing-container.is-pending").length === 0); if (done) break; await sleep(150); }
    await sleep(500);
    await page.evaluate(() => scrollTo(0, 0)); await sleep(250);
    const m = await page.evaluate(MEASURE);
    if (process.env.SHOTS && (m.carry || process.env.SHOTS === "all")) await page.screenshot({ path: `${outPrefix}_${id}_${w}.png` });
    const indicator = m.cardIn || m.inlineIn || m.noteIn || m.fixedIn;
    out.push({ ch, id, w, large, errors: errors.length, indicator, ...m });
    console.log(JSON.stringify({ id, w, screen: m.screen, cards: m.nCards, cardTop: m.card?.top ?? null, cardIn: m.cardIn, inlineTop: m.inline?.top ?? null, inlineIn: m.inlineIn, note: !!m.note, noteIn: m.noteIn, fixed: m.fixedIn, ind: indicator, carry: m.carry ? [m.carry.top, m.carry.bottom] : null, carryIn: m.carryIn, ovl: m.fixedTextOverlap }));
  }
  await ctx.close();
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(out, null, 1));
await browser.close();
