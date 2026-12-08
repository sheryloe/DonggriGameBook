// r234 (rubric 10/22/27): the two new notes on screen, DEV build (window.__part1Store / __part1EventRunner).
//  - 「치명」 line: a fight hand with a 「치명 N%」 card shows one line (data-part1-fatal-lose) built from the event's defeat effects and the current gauges. Per width: the line text, its height, whether every
//    button of the battle screen is the same set as without the line (the line is a <p>: button count read with the line and again with it removed from the DOM), cards that name it in aria-describedby.
//  - axis note: the folded phone HUD (event screen, under 400px) shows the long text on the first expansion in a browser, the short text on the next; the map's 「이동 규칙 더 보기」 fold the same.
// Usage: node probe_notes_r234.mjs <url> <saveFileCH03> <outJson>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile] = process.argv.slice(2);
const raw = fs.readFileSync(saveFile, "utf8");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const out = { fatal: [], axis: [] };
const seed = ({ v, large }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-battle-note-v1", "1"); localStorage.setItem("donggri-part1-key-rule-v1", "1"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "fast", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } };
const open = async (w, h, large, fresh) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(seed, { v: raw, large });
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e.message).slice(0, 140)));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
  return { ctx, page, errs };
};
for (const [w, h, large] of [[320, 640, 0], [375, 812, 0], [360, 740, 1]]) {
  for (const [label, table, event] of [["ordinary", "enc_ch03_tower_mid", "EV_CH03_STAIR_AMBUSH"], ["boss", "enc_ch03_boss_garden", "EV_CH03_BOSS_GARDEN"]]) {
    const { ctx, page, errs } = await open(w, h, large);
    const rows = [];
    for (let k = 0; k < 6; k += 1) {
      await page.evaluate((t) => { window.__part1Store.getState().endBattle(); window.__part1EventRunner.startBattle(t.table, { sourceEventId: t.event }); }, { table, event });
      await sleep(k === 0 ? 2600 : 1500);
      const bossCard = page.locator("[data-part1-boss-card='true']").first(); if (await bossCard.count()) { await bossCard.click({ timeout: 1500 }).catch(() => {}); await sleep(500); }
      rows.push(await page.evaluate(() => {
        const line = document.querySelector("[data-part1-fatal-lose]");
        const buttons = [...document.querySelectorAll(".battle-screen button")].length;
        const fatalCards = [...document.querySelectorAll(".bp-card")].filter((c) => /치명/.test(c.textContent || ""));
        const describing = fatalCards.filter((c) => (c.getAttribute("aria-describedby") || "").includes("encounter-fatal-lose")).length;
        const r = line ? line.getBoundingClientRect() : null;
        let buttonsWithout = buttons; if (line) { const keep = line.parentNode; const next = line.nextSibling; line.remove(); buttonsWithout = [...document.querySelectorAll(".battle-screen button")].length; keep.insertBefore(line, next); }
        const fs = line ? parseFloat(getComputedStyle(line).fontSize) : null;
        return { text: line ? line.textContent : null, h: r ? Math.round(r.height) : null, w: r ? Math.round(r.width) : null, right: r ? Math.round(r.right) : null, font: fs, fatalCards: fatalCards.length, describing, buttons, buttonsWithout };
      }));
    }
    out.fatal.push({ w, h, large, label, errors: errs.length, hands: rows.length, withLine: rows.filter((r) => r.text).length, withFatalCards: rows.filter((r) => r.fatalCards > 0).length, lineButCardsMissing: rows.filter((r) => r.text && r.describing !== r.fatalCards).length, buttonsSame: rows.every((r) => r.buttons === r.buttonsWithout), maxH: Math.max(...rows.map((r) => r.h ?? 0)), minFont: Math.min(...rows.filter((r) => r.font).map((r) => r.font)), maxRight: Math.max(...rows.map((r) => r.right ?? 0)), sample: rows.find((r) => r.text)?.text ?? null });
    const last = out.fatal[out.fatal.length - 1]; console.log(JSON.stringify({ w, large, label, hands: last.hands, withLine: last.withLine, withFatalCards: last.withFatalCards, describedOk: last.lineButCardsMissing === 0, buttonsSame: last.buttonsSame, maxH: last.maxH, minFont: last.minFont, errors: last.errors }));
    if (label === "boss" && w === 375) { const el = page.locator("[data-part1-fatal-lose]").first(); if (await el.count()) { await el.scrollIntoViewIfNeeded(); await page.screenshot({ path: outFile.replace(/\.json$/, "") + `_fatal_${w}.png` }); } }
    await ctx.close();
  }
}
// axis note: a fresh browser (long first, then short), event screen with the folded HUD at 360
for (const [w, h] of [[360, 740], [320, 640]]) {
  const { ctx, page, errs } = await open(w, h, 0);
  const rec = { w, h, hud: [], map: [] };
  await page.evaluate(() => { window.__part1Store.setState({ currentNodeId: "JS-02", currentEventId: "EV_CH03_BASEMENT_MEET", currentScreenId: "EVENT" }); }); await sleep(2500);
  for (let k = 0; k < 2; k += 1) {
    const tgl = page.locator("[data-hud-fold-toggle='true']").first(); if (!(await tgl.count())) { rec.hud.push({ k, toggle: false, screen: await page.evaluate(() => window.__part1Store.getState().currentScreenId) }); break; }
    await tgl.click(); await sleep(500);
    rec.hud.push(await page.evaluate(() => { const n = document.querySelector("[data-hud-axis-note]"); const r = n?.getBoundingClientRect(); const hud = document.querySelector(".hud-container")?.getBoundingClientRect(); return { kind: n?.getAttribute("data-hud-axis-note") ?? null, text: n?.textContent ?? null, h: r ? Math.round(r.height) : null, font: n ? parseFloat(getComputedStyle(n).fontSize) : null, hudH: hud ? Math.round(hud.height) : null, right: r ? Math.round(r.right) : null }; }));
    if (k === 0) await page.screenshot({ path: outFile.replace(/\.json$/, "") + `_hudnote_${w}.png` });
    await page.locator("[data-hud-fold-toggle='true']").first().click(); await sleep(400);
  }
  // map: leave the event, open the rule fold twice (closing in between)
  await page.evaluate(() => { const s = window.__part1Store; s.setState({ currentScreenId: "CHAPTER_MAP", currentEventId: null }); }); await sleep(1500);
  for (let k = 0; k < 2; k += 1) {
    const sum = page.locator("details.map-help-fold > summary").first(); if (!(await sum.count())) { rec.map.push({ k, summary: false }); break; }
    await sum.click(); await sleep(400);
    rec.map.push(await page.evaluate(() => { const n = document.querySelector("[data-map-axis-stat-note]"); return { kind: n?.getAttribute("data-map-axis-stat-note") ?? null, text: n?.textContent ?? null, font: n ? parseFloat(getComputedStyle(n).fontSize) : null, visible: n ? n.getBoundingClientRect().height > 0 : false }; }));
    await page.locator("details.map-help-fold > summary").first().click(); await sleep(300);
  }
  rec.errors = errs.length; out.axis.push(rec); console.log(JSON.stringify({ w, hud: rec.hud.map((x) => [x.kind, x.h, x.font]), map: rec.map.map((x) => [x.kind, x.visible, x.font]), errors: rec.errors }));
  await ctx.close();
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await browser.close();
