// r247 (USER-20261206-P1-R247-SHORTCUT-BOSS, r246 report ⑥-3): the hand of the folded large-text boss fight under 375px. DEV server only (window.__part1Store starts the fight from a chapter save).
// Per boss table and size, for hands 1..HANDS (auto-advance off, the entry card pressed away, the first enabled card played each time):
//   every card's height and its data-bp-tight, whether its notes are cut (two lines / one line / none), the first two cards' boxes, how much of the second card is inside the window,
//   the first-fight note row (drawn or not), and right after each card the result stamp's box against the pressure box (overlap in px, goal 0).
// Then 「설명 ▾」 is pressed on the second hand (and pressed again): no card may keep data-bp-tight and every note must be whole. Text under 12px, targets under 44px, page overflow, axe when AXE=<axe.min.js>.
// Usage: node probe_boss_cards_r247.mjs <devUrl> <saveFile> <out.json>   env SIZES='[[320,640,1],[360,740,1]]' TABLES='enc_ch04_boss_picker:EV_CH04_BOSS_PICKER,...' HANDS=5 AXE NOTE=1 (first-fight note drawn by itself)
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const axeSrc = process.env.AXE ? fs.readFileSync(process.env.AXE, "utf8") : null;
const SIZES = JSON.parse(process.env.SIZES || "[[320,640,1],[360,740,1]]");
const TABLES = (process.env.TABLES || "enc_ch04_boss_picker:EV_CH04_BOSS_PICKER").split(",").map((x) => x.split(":"));
const HANDS = Number(process.env.HANDS || 5); const NOTE = process.env.NOTE === "1";
const browser = await chromium.launch({ headless: true });
const snap = () => {
  const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return b.width < 1 || b.height < 1 ? null : { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
  const screen = document.querySelector(".encounter-screen");
  const cards = [...document.querySelectorAll(".encounter-buttons .bp-card")].map((c) => { const notes = c.querySelector(".bp-card-notes"); const ns = notes ? getComputedStyle(notes) : null; const lh = ns ? parseFloat(ns.lineHeight) : 0;
    return { ...rc(c), tight: c.dataset.bpTight ?? null, title: (c.querySelector(".bp-card-title")?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 30), notes: notes ? { display: ns.display, h: Math.round(notes.getBoundingClientRect().height), lines: lh && notes.getBoundingClientRect().height ? Math.round(notes.getBoundingClientRect().height / lh) : 0, cut: ns.display !== "contents" && notes.scrollHeight > notes.clientHeight + 1, text: notes.textContent.slice(0, 90) } : null, costs: (c.querySelector(".bp-card-costs")?.textContent || "").slice(0, 40), chance: (c.querySelector(".bp-chance")?.textContent || "").slice(0, 20) }; });
  const small = [...document.querySelectorAll(".encounter-screen *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() && e.getBoundingClientRect().height > 0 && parseFloat(getComputedStyle(e).fontSize) < 12).length;
  const smallTargets = [...document.querySelectorAll(".encounter-screen button, .encounter-screen [role='button']")].filter((e) => { const b = e.getBoundingClientRect(); return b.height > 0 && (b.height < 43.5 || b.width < 43.5); }).length;
  const note = document.querySelector(".encounter-head-note-fold, .encounter-first-note"); 
  return { H, fold: screen?.dataset.bossHeadFold ?? null, firstHand: screen?.dataset.bossFirstHand ?? null, settlement: !!document.querySelector(".encounter-settlement"), cards, maxCardH: Math.max(0, ...cards.map((c) => c.h ?? 0)), card2TopRoom: cards[1] ? H - cards[1].top : null, card2Whole: cards[1] ? cards[1].bottom <= H : null, noteRow: note && note.getBoundingClientRect().height > 0 ? Math.round(note.getBoundingClientRect().height) : 0, small, smallTargets, ox: document.documentElement.scrollWidth > innerWidth };
};
const stampSnap = () => { const st = document.querySelector(".encounter-stamp"); const box = document.querySelector(".encounter-pressure"); if (!st || !box) return null; const a = st.getBoundingClientRect(), b = box.getBoundingClientRect(); const head = document.querySelector(".encounter-header")?.getBoundingClientRect(); const firstCard = document.querySelector(".encounter-buttons .encounter-action-card")?.getBoundingClientRect();
  return { stamp: [Math.round(a.top), Math.round(a.bottom)], box: [Math.round(b.top), Math.round(b.bottom)], overBox: Math.max(0, Math.round(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))), overHand: firstCard ? Math.max(0, Math.round(a.bottom - firstCard.top)) : 0, aboveWindow: a.top < 0, headTop: head ? Math.round(head.top) : null, text: st.textContent.slice(0, 60), fold: document.querySelector(".encounter-screen")?.dataset.bossHeadFold ?? null }; };
const out = [];
for (const [table, event] of TABLES) for (const [w, h, large] of SIZES) {
  const row = { table, w, h, large, hands: [], stamps: [] };
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(({ v, large, note }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); if (!note) localStorage.setItem("donggri-part1-battle-note-v1", "-1"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false })); } }, { v: raw, large: !!large, note: NOTE });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
  const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
  await page.evaluate((t) => { const st = window.__part1Store.getState(); st.endBattle(); window.__part1EventRunner.startBattle(t.table, { sourceEventId: t.event }); }, { table, event });
  await sleep(2400);
  row.entry = await page.evaluate(snap);
  await page.locator("[data-part1-boss-card='true']").first().click().catch(() => {}); await sleep(700);
  const axe = async (name) => { if (!axeSrc) return; await page.evaluate(axeSrc); row[name] = await page.evaluate(async () => { const r = await window.axe.run(document, { resultTypes: ["violations"] }); return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0, 2).map((x) => x.target.join(" ")) })); }); };
  const tag = `${table}_${w}${large ? "L" : ""}`;
  for (let k = 1; k <= HANDS; k += 1) {
    const s = await page.evaluate(snap); if (s.settlement || s.cards.length === 0) break;
    row.hands.push({ hand: k, ...s }); if (k <= 3) await page.screenshot({ path: outFile.replace(/\.json$/, `_${tag}_hand${k}.png`) });
    if (k === 1) await axe("axeHand1"); if (k === 2) await axe("axeHand2");
    if (k === 2) { const more = page.locator(".encounter-head-more").first(); if (await more.count()) { await more.click(); await sleep(350); const o = await page.evaluate(snap); row.opened = { fold: o.fold, maxCardH: o.maxCardH, tight: o.cards.filter((c) => c.tight).length, cut: o.cards.filter((c) => c.notes?.cut).length, notesDisplay: [...new Set(o.cards.map((c) => c.notes?.display ?? "-"))] }; await axe("axeOpened"); await page.screenshot({ path: outFile.replace(/\.json$/, `_${tag}_opened.png`) }); await page.locator(".encounter-head-more").first().click(); await sleep(350); const c = await page.evaluate(snap); row.closedAgain = { fold: c.fold, maxCardH: c.maxCardH, same: JSON.stringify(c.cards.map((x) => x.h)) === JSON.stringify(s.cards.map((x) => x.h)) }; } }
    if (k === HANDS) break;
    const btn = page.locator(".encounter-buttons .bp-card:not([disabled])").first(); if (!(await btn.count())) break;
    await btn.click(); await sleep(380);
    const st = await page.evaluate(stampSnap); if (st) { row.stamps.push({ afterHand: k, ...st }); if (k <= 2) await page.screenshot({ path: outFile.replace(/\.json$/, `_${tag}_stamp${k}.png`) }); }
    await sleep(2500);
  }
  row.errors = errors; out.push(row); await ctx.close();
  const folded = row.hands.filter((x) => x.fold);
  console.log(`${table} ${w}x${h}${large ? " large" : ""}: hands ${row.hands.length} folded ${folded.length} | card heights ${row.hands.map((x) => x.cards.map((c) => c.h + (c.tight ? "t" + c.tight : "")).join("/")).join(" | ")} | max ${Math.max(0, ...folded.map((x) => x.maxCardH))} | second card inside ${row.hands.map((x) => x.card2TopRoom).join(",")} | note row ${row.hands.map((x) => x.noteRow).join(",")} | stamp over box ${row.stamps.map((x) => x.overBox).join(",")} over hand ${row.stamps.map((x) => x.overHand).join(",")} | opened ${JSON.stringify(row.opened ?? null)} closed again ${JSON.stringify(row.closedAgain ?? null)} | small ${Math.max(0, ...row.hands.map((x) => x.small))} targets ${Math.max(0, ...row.hands.map((x) => x.smallTargets))} ox ${row.hands.some((x) => x.ox)} | axe ${["axeHand1", "axeHand2", "axeOpened"].map((n) => (row[n] ? row[n].length : "-")).join("/")} | errors ${errors.length}`);
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await browser.close();
