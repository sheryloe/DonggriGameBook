// r229 (rubric 23, and the r228 second-card-on-the-first-screen metric): the cost line of a card now says the partial result can be fatal too (「치명 7% (부분도 4%)」). This probe puts the player at three wound levels
// (injury/infection 5/5, 40/20, 70/45) in an ordinary and a boss fight at 320, 360 and large-text 360, takes K hands each, and reports per hand the first two cards' heights, how many cards end inside the window,
// and the card cost lines (with their line count), so the cost of the sentence in height can be read on the same hands.
// Usage: node probe_card_text_r229.mjs <devUrl> <saveFile> <outJson> [K=8]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, K = "8"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const browser = await chromium.launch({ headless: true });
const out = [];
const LEVELS = [[5, 5], [40, 20], [70, 45]];
for (const [w, h, large] of [[320, 640, 0], [360, 740, 0], [360, 740, 1]]) {
  for (const [label, table] of [["ordinary", "enc_ch03_tower_mid"], ["boss", "enc_ch03_boss_garden"]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(({ v, large }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination", "auto-run-tip"])); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large ? "large" : "normal", browserTts: false, screenShake: false, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { v: raw, large });
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
    const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(900); }
    for (const [inj, inf] of LEVELS) {
      for (let k = 0; k < Number(K); k += 1) {
        await page.evaluate(({ t, inj, inf }) => { const st = window.__part1Store; const s = st.getState(); s.endBattle(); st.setState({ stats: { ...s.stats, injury: inj, infection: inf, stamina: 90, noise: 20 } }); window.__part1EventRunner.startBattle(t, {}); }, { t: table, inj, inf });
        await sleep(k === 0 ? 2400 : 1400);
        const bossCard = page.locator("[data-part1-boss-card='true']").first(); if (await bossCard.count()) { await bossCard.click({ timeout: 1500 }).catch(() => {}); await sleep(600); }
        const m = await page.evaluate(() => { const H = innerHeight; const cards = [...document.querySelectorAll(".bp-card")]; const rc = (e) => { const b = e.getBoundingClientRect(); return { top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY), h: Math.round(b.height) }; }; const lh = (e) => { const cs = getComputedStyle(e); const l = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3; return Math.round(e.getBoundingClientRect().height / l * 10) / 10; }; return { H, n: cards.length, fully: cards.filter((c) => c.getBoundingClientRect().bottom + scrollY <= H).length, cardHs: cards.slice(0, 2).map((c) => rc(c).h), c2b: cards[1] ? rc(cards[1]).bottom : null, costs: cards.map((c) => { const e = c.querySelector(".bp-card-costs"); const p = c.querySelector(".bp-card-partial-key"); return { t: (e?.innerText ?? "").replace(/\s+/g, " "), lines: e ? lh(e) : null, partialKeyTop: p ? Math.round(p.getBoundingClientRect().top - c.getBoundingClientRect().top) : null, costTop: e ? Math.round(e.getBoundingClientRect().top - c.getBoundingClientRect().top) : null }; }), partialFatalText: cards.filter((c) => /부분도/.test(c.innerText)).length }; });
        out.push({ w, large, label, inj, inf, k, ...m });
      }
    }
    await ctx.close();
  }
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
const agg = {}; for (const o of out) { const key = `${o.w}${o.large ? "L" : ""}/${o.label}/inj${o.inj}`; const a = (agg[key] ??= { hands: 0, two: 0, h1: 0, h2: 0, withText: 0 }); a.hands += 1; a.two += o.fully >= 2 ? 1 : 0; a.h1 += o.cardHs[0] ?? 0; a.h2 += o.cardHs[1] ?? 0; a.withText += o.partialFatalText > 0 ? 1 : 0; }
for (const [k, a] of Object.entries(agg)) console.log(k, `two ${a.two}/${a.hands}`, `mean h1 ${(a.h1 / a.hands).toFixed(1)} h2 ${(a.h2 / a.hands).toFixed(1)}`, `hands with the new text ${a.withText}`);
await browser.close();
