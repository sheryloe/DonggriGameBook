// r243 (USER-20261206-P1-R243-NARROW-READING, rubric 34): probe_boss_first_r234.mjs + NOTE=1 (the first-fight note is drawn on the DEV server too: the visit counter is seeded with -1, because StrictMode runs the counting initialiser twice)
// + ITEMS=itm_a,itm_b (added to the seeded record's inventory, e.g. itm_emergency_line_reel for the 「구조 라인」 chip, so the chip row wraps to two lines at the large text size). DEV server only (window.__part1Store).
// r234 (rubric 33): the boss fight's first screen at 320x640 (and other widths). The r228 probe tapped the boss rule card away before measuring, so it never saw the screen a player meets first:
// the card over the stage, the hand underneath. This probe records both states per hand (A = card showing, B = after the card is tapped away).
// Usage: node probe_boss_first_r234.mjs <url> <saveFile> <outPrefix> [K=10]    env FRESH=1 (first-fight note and key-rule long text not yet seen, like a new browser; default = both seen)  EVENT=<event id>|none (sourceEventId, default EV_CH03_BOSS_GARDEN: makes it a key fight like the real run)  SIZES='[[320,640,0],[360,740,1]]'  TABLE=enc_ch03_boss_garden  INJECT_CSS=<file>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outPrefix, K = "10"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = (() => { const text = fs.readFileSync(saveFile, "utf8"); if (!process.env.ITEMS) return text; const rec = JSON.parse(text); const st = rec.state ?? rec; st.inventory = [...(st.inventory ?? [])]; for (const id of process.env.ITEMS.split(",")) if (!st.inventory.some((e) => e.item_id === id)) st.inventory.push({ item_id: id, quantity: 1 }); return JSON.stringify(rec); })();
const browser = await chromium.launch({ headless: true });
const out = [];
const measure = () => {
  const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
  const cards = [...document.querySelectorAll(".bp-card")].map((c) => rc(c));
  const q = (s) => rc(document.querySelector(s));
  const small = [...document.querySelectorAll("#part1-main *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() && e.getBoundingClientRect().height > 0 && parseFloat(getComputedStyle(e).fontSize) < 12).length;
  const ox = [...document.querySelectorAll("#part1-main *")].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 0 && (b.right > innerWidth + 1 || b.left < -1); }).length;
  return { H, cards, fully: cards.filter((c) => c && c.bottom <= H).length, card2Bottom: cards[1] ? cards[1].bottom : null, header: q(".encounter-header"), stage: q(".encounter-stage"), bossCard: q("[data-part1-boss-card='true']"), hud: q(".hud, [data-part1-hud]"), small, ox,
    headNote: q(".encounter-head-note-fold"), autoWhy: q("[data-part1-auto-why]"), tags: q(".encounter-tags"), receipt: q(".last-choice-receipt"), actions: q(".encounter-actions"), buttonsHead: q(".encounter-buttons-head"), survivor: q(".survivor-panel"), h1: q(".encounter-header h1"), ambush: q(".encounter-ambush-line"), bossRule: q(".encounter-boss-rule"), keyRule: q(".encounter-key-rule"), hint: q(".encounter-hint"), fatalLine: (document.querySelector("[data-part1-fatal-lose]") || {}).textContent || null };
};
for (const [w, h, large] of (process.env.SIZES ? JSON.parse(process.env.SIZES) : [[320, 640, 0]])) {
  const table = process.env.TABLE || "enc_ch03_boss_garden";
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(({ v, large, fresh, note }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); if (!fresh) { localStorage.setItem("donggri-part1-battle-note-v1", "1"); localStorage.setItem("donggri-part1-key-rule-v1", "1"); } if (note) localStorage.setItem("donggri-part1-battle-note-v1", "-1"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { v: raw, large, fresh: process.env.FRESH === "1", note: process.env.NOTE === "1" });
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
  if (process.env.INJECT_CSS) await page.addStyleTag({ content: fs.readFileSync(process.env.INJECT_CSS, "utf8") });
  const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
  const hands = [];
  for (let k = 0; k < Number(K); k += 1) {
    if (process.env.NOTE === "1") await page.evaluate(() => localStorage.setItem("donggri-part1-battle-note-v1", "-1"));
    await page.evaluate((t) => { const st = window.__part1Store.getState(); st.endBattle(); window.__part1EventRunner.startBattle(t.table, t.event ? { sourceEventId: t.event } : {}); }, { table, event: process.env.EVENT === "none" ? null : (process.env.EVENT || "EV_CH03_BOSS_GARDEN") });
    await sleep(k === 0 ? 2600 : 1600);
    const A = await page.evaluate(measure);
    if (k === 0) await page.screenshot({ path: `${outPrefix}_bossA_${w}${large ? "L" : ""}.png` });
    const bossCard = page.locator("[data-part1-boss-card='true']").first(); if (await bossCard.count()) { await bossCard.click({ timeout: 1500 }).catch(() => {}); await sleep(700); }
    const B = await page.evaluate(measure);
    hands.push({ A, B });
  }
  const sumA = { twoFully: hands.filter((x) => x.A.fully >= 2).length, card2Bottom: hands.map((x) => x.A.card2Bottom), stageH: hands.map((x) => x.A.stage && x.A.stage.h), headerH: hands.map((x) => x.A.header && x.A.header.h), bossCardH: hands.map((x) => x.A.bossCard && x.A.bossCard.h) };
  const sumB = { twoFully: hands.filter((x) => x.B.fully >= 2).length, card2Bottom: hands.map((x) => x.B.card2Bottom), stageH: hands.map((x) => x.B.stage && x.B.stage.h), headerH: hands.map((x) => x.B.header && x.B.header.h) };
  await page.screenshot({ path: `${outPrefix}_boss_${w}${large ? "L" : ""}.png` });
  out.push({ w, h, large, table, errors: errors.length, n: hands.length, A: sumA, B: sumB, small: Math.max(...hands.map((x) => Math.max(x.A.small, x.B.small))), ox: Math.max(...hands.map((x) => Math.max(x.A.ox, x.B.ox))), hands });
  console.log(JSON.stringify({ w, h, large, table, n: hands.length, errors: errors.length, A: { two: `${sumA.twoFully}/${hands.length}`, c2: sumA.card2Bottom, stage: [Math.min(...sumA.stageH), Math.max(...sumA.stageH)], header: [Math.min(...sumA.headerH), Math.max(...sumA.headerH)] }, B: { two: `${sumB.twoFully}/${hands.length}`, c2: sumB.card2Bottom, stage: [Math.min(...sumB.stageH), Math.max(...sumB.stageH)] }, small: out[out.length - 1].small, ox: out[out.length - 1].ox }));
  await ctx.close();
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(out, null, 1));
await browser.close();
