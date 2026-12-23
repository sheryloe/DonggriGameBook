// r228 (copy of probe_battle_layout_r225.mjs): env INJECT_CSS=<file> adds that CSS after load (to try a rule on the same hands), env SIZES='[[320,640,0],...]' picks the sizes, 'left'/'right' edge overflow counted per hand (element right > window).
// r225 (copy of probe_battle_layout_r224.mjs): also records the height (with margins) of the threat-move line, [data-part1-threat-move], and counts the hands that would still show two cards without it (the r224 layout), so the cost of the new line is read from the same hands.
// r224 (rubric 34/33): the battle screen's first screen per width. Per table (ordinary / boss) and width (375, 360, 320, large-text 360): the HUD height, every card's top/bottom, how many cards are fully / partly on the first screen,
// the auto toggle and head rows, overflow, text under 12px. Usage: node probe_battle_layout_r224.mjs <devUrl> <saveFile> <outPrefix>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outPrefix, K = "8"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const browser = await chromium.launch({ headless: true });
const out = [];
for (const [w, h, large] of (process.env.SIZES ? JSON.parse(process.env.SIZES) : process.env.ONLY_LARGE ? [[360, 740, 1]] : [[375, 812, 0], [360, 740, 0], [320, 640, 0], [360, 740, 1]])) {
  for (const [label, table] of [["ordinary", "enc_ch03_tower_mid"], ["boss", "enc_ch03_boss_garden"]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(({ v, large }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-battle-note-v1", "1"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { v: raw, large });
    const page = await ctx.newPage();
    const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
    await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
    if (process.env.INJECT_CSS) await page.addStyleTag({ content: fs.readFileSync(process.env.INJECT_CSS, "utf8") });
    const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
    const hands = [];
    for (let k = 0; k < Number(K); k += 1) {
      await page.evaluate((t) => { const st = window.__part1Store.getState(); st.endBattle(); window.__part1EventRunner.startBattle(t, {}); }, table);
      await sleep(k === 0 ? 2600 : 1500);
      // a boss first shows its rule card; tap it away so the hand is on the screen
      const bossCard = page.locator("[data-part1-boss-card='true'] button, [data-part1-boss-card='true']").first(); if (await bossCard.count()) { await bossCard.click({ timeout: 1500 }).catch(() => {}); await sleep(700); }
      hands.push(await page.evaluate(() => {
        const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
        const cards = [...document.querySelectorAll(".bp-card")].map((c) => rc(c));
        const mv = document.querySelector("[data-part1-threat-move]"); const mvH = mv ? (() => { const cs = getComputedStyle(mv); return Math.round(mv.getBoundingClientRect().height + parseFloat(cs.marginTop) + parseFloat(cs.marginBottom)); })() : 0; const mvLines = mv ? Math.round(mv.getBoundingClientRect().height / parseFloat(getComputedStyle(mv).lineHeight || 16)) : 0;
        const small = [...document.querySelectorAll("#part1-main *")].filter((e) => e.children.length === 0 && (e.textContent || "").trim() && e.getBoundingClientRect().height > 0 && parseFloat(getComputedStyle(e).fontSize) < 12).length;
        return { mvH, mvLines, mvText: mv ? mv.textContent : null, withoutLineFully: cards.filter((c) => c && c.bottom - mvH <= H).length, H, cards, fully: cards.filter((c) => c && c.bottom <= H).length, partly: cards.filter((c) => c && c.top < H).length, docH: document.documentElement.scrollHeight, ox: document.documentElement.scrollWidth - innerWidth, small, detail: document.querySelector(".encounter-buttons")?.getAttribute("data-detail") };
      }));
    }
    const m = { mvH: hands.map((x) => x.mvH), mvLines: hands.map((x) => x.mvLines), twoWithoutLine: hands.filter((x) => x.withoutLineFully >= 2).length, hands, twoFully: hands.filter((x) => x.fully >= 2).length, n: hands.length, card2BottomMax: Math.max(...hands.map((x) => x.cards[1]?.bottom ?? 9999)), card2BottomMin: Math.min(...hands.map((x) => x.cards[1]?.bottom ?? 9999)), fullyMin: Math.min(...hands.map((x) => x.fully)), ox: Math.max(...hands.map((x) => x.ox)), small: Math.max(...hands.map((x) => x.small)), docH: hands.at(-1).docH, H: hands[0].H };
    await page.screenshot({ path: `${outPrefix}_${label}_${w}${large ? "L" : ""}.png` });
    out.push({ w, h, large, label, errors: errors.length, ...m });
    console.log(JSON.stringify({ w, large, label, mvH: [Math.min(...m.mvH), Math.max(...m.mvH)], mvLines: [Math.min(...m.mvLines), Math.max(...m.mvLines)], twoWithoutLine: `${m.twoWithoutLine}/${m.n}`, twoFully: `${m.twoFully}/${m.n}`, card2Bottom: [m.card2BottomMin, m.card2BottomMax], H: m.H, fullyMin: m.fullyMin, ox: m.ox, small: m.small }));
    await ctx.close();
  }
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(out, null, 1));
await browser.close();
