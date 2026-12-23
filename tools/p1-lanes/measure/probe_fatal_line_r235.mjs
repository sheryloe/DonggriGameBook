// r235 (rubric 22/23): the 「치명」 line under the hand, on screen (DEV build: window.__part1Store / __part1EventRunner).
// For each chapter boss x starting gauges (low / near the end of the record / infection near the end) x width: the fight is opened the way a player opens it (boss event + its fight choice, boss card tapped away),
// the line's text, height, font size and right edge are read, a photo of the line is taken (scrolled into view), and then a card that shows 「치명」 is pressed with the dice forced to land a FAILURE and a FATAL roll (Math.random
// stubbed to .999 / .5 / 0 for the three rolls of that press). After the settlement the autosaved gauges on the first screen after the fight (map, or the failure screen) are compared with the line's total for that card
// (the details the line carries in data-part1-fatal-detail), and the 「기록이 끝납니다」 warning against whether the record really ended.
// Usage: node probe_fatal_line_r235.mjs <url> <saveDir> <outPrefix>    env WIDTHS='[[320,640,0],[375,812,0],[360,740,1]]'  BOSSES='[1,2,3,4,5]'  STARTS='["low","high","inf"]'  COMPARE=0 (layout only)
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, outPrefix] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BOSS = { 1: { node: "YD-06", ev: "EV_CH01_BOSS_BROADCAST", choice: "ch01_boss_fight" }, 2: { node: "NR-06", ev: "EV_CH02_SLUICE_BOSS", choice: "ch02_sluice_open" }, 3: { node: "JS-08", ev: "EV_CH03_BOSS_GARDEN", choice: "ch03_boss_clear" }, 4: { node: "MJ-05", ev: "EV_CH04_BOSS_PICKER", choice: "ch04_boss_clear" }, 5: { node: "PG-07", ev: "EV_CH05_BOSS_LINES", choice: "ch05_core_preserve" } };
const STARTS = { low: { injury: 20, infection: 8 }, high: { injury: 78, infection: 30 }, inf: { injury: 30, infection: 80 } };
const widths = process.env.WIDTHS ? JSON.parse(process.env.WIDTHS) : [[320, 640, 0]];
const bosses = process.env.BOSSES ? JSON.parse(process.env.BOSSES) : [1, 2, 3, 4, 5];
const starts = process.env.STARTS ? JSON.parse(process.env.STARTS) : ["low", "high", "inf"];
const compare = process.env.COMPARE !== "0";
const browser = await chromium.launch({ headless: true });
const READ_LS = () => { try { const o = JSON.parse(localStorage.getItem("donggri-part1-survival-save-v1") || "null"); const st = o && (o.state ?? o).stats; return st ? { injury: Number(st.injury ?? 0), infection: Number(st.infection ?? 0) } : null; } catch { return null; } };
const out = [];
for (const [w, h, large] of widths) {
  for (const startKey of starts) {
    for (const b of bosses) {
      const save = fs.readFileSync(`${saveDir}/save_CH0${b}.json`, "utf8");
      const ctx = await browser.newContext({ viewport: { width: w, height: h } });
      await ctx.addInitScript(({ v, large }) => { if (!sessionStorage.getItem("__seeded")) { sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-survival-save-v1", v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-battle-note-v1", "1"); localStorage.setItem("donggri-part1-key-rule-v1", "1"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { v: save, large });
      const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(String(e.message).slice(0, 160)));
      await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
      const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(700); }
      const g = STARTS[startKey];
      await page.evaluate(async ({ t, g }) => {
        const st = window.__part1Store; const run = window.__part1EventRunner;
        st.setState({ currentNodeId: t.node, stats: { ...st.getState().stats, injury: g.injury, infection: g.infection, contamination: g.infection } });
        run.triggerEvent(t.ev); await new Promise((r) => setTimeout(r, 500));
        const event = run.getCurrentEvent(t.ev); const choice = event && (event.choices || []).find((c) => c.choice_id === t.choice); if (choice) run.selectChoice(choice);
      }, { t: BOSS[b], g });
      await sleep(2400);
      const bossCard = page.locator("[data-part1-boss-card='true']").first(); if (await bossCard.count()) { await bossCard.click({ timeout: 1500 }).catch(() => {}); await sleep(600); }
      const info = await page.evaluate(() => {
        const el = document.querySelector("[data-part1-fatal-lose]"); if (!el) return { line: null, screen: document.querySelector("[data-screen-id]")?.getAttribute("data-screen-id") };
        const r = el.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(el).lineHeight);
        const buttons = document.querySelectorAll("#part1-main button").length;
        return { line: el.textContent, detail: JSON.parse(el.getAttribute("data-part1-fatal-detail") || "[]"), h: Math.round(r.height), lines: Math.round(r.height / lh), font: parseFloat(getComputedStyle(el).fontSize), right: Math.round(r.right), left: Math.round(r.left), vw: innerWidth, docOverflow: document.documentElement.scrollWidth - innerWidth, buttons, screen: document.querySelector("[data-screen-id]")?.getAttribute("data-screen-id") };
      });
      const rec = { w, large, start: startKey, boss: b, errs: errs.length, ...info };
      if (info.line) {
        await page.locator("[data-part1-fatal-lose]").scrollIntoViewIfNeeded(); await sleep(300);
        await page.screenshot({ path: `${outPrefix}_${startKey}_ch${b}_${w}${large ? "L" : ""}.png` });
        // buttons without the line (the line is a <p>): remove it and count again
        rec.buttonsWithout = await page.evaluate(() => { const el = document.querySelector("[data-part1-fatal-lose]"); const save = el.parentNode; const next = el.nextSibling; el.remove(); const n = document.querySelectorAll("#part1-main button").length; save.insertBefore(el, next); return n; });
      }
      if (info.line && compare) {
        const pick = (info.detail || []).find((d) => d.outcome === "failure");
        if (pick) {
          const pre = await page.evaluate(READ_LS);
          const card = page.locator(".bp-card").filter({ hasText: pick.label }).first();
          await page.evaluate(() => { const seq = [0.999, 0.5, 0.0]; let i = 0; const orig = Math.random; window.__rndOrig = orig; Math.random = () => (i < seq.length ? seq[i++] : (Math.random = orig, orig())); });
          await card.click({ timeout: 3000 }).catch((e) => { rec.clickErr = String(e.message).slice(0, 80); });
          await sleep(500);
          const cardOnly = await page.evaluate(READ_LS);
          const settle = await page.evaluate(() => { const e = document.querySelector("[data-part1-encounter-settlement]"); return e ? { kind: e.getAttribute("data-part1-encounter-settlement"), cause: (e.querySelector("[data-part1-settlement-cause]")?.textContent ?? "").slice(0, 140) } : null; });
          // settlement auto-advance (3.2 s, longer when the first-fight tip shows): wait for the next screen
          let screen = null; for (let i = 0; i < 40; i += 1) { await sleep(500); screen = await page.evaluate(() => document.querySelector("[data-screen-id]")?.getAttribute("data-screen-id")); if (screen && screen !== "BATTLE") break; }
          await sleep(800);
          const end = await page.evaluate(READ_LS);
          // the roll .999 is a partial result for a card whose success chance is 82% or more: read which outcome landed from the settlement's cause line and compare with that outcome's row
          const landed = /\(부분 성공\)/u.test(settle?.cause ?? "") ? "partial" : /\(실패\)/u.test(settle?.cause ?? "") ? "failure" : null;
          const useRow = (info.detail || []).find((d) => d.label === pick.label && d.outcome === landed) ?? null;
          rec.landed = landed; rec.rowFound = Boolean(useRow);
          if (!useRow) { rec.compare = { label: pick.label, landed, unclaimed: true, settle, end, screen }; out.push(rec); console.log(JSON.stringify({ w, large, start: startKey, boss: b, line: true, h: info.h, lines: info.lines, font: info.font, right: info.right, vw: info.vw, buttons: rec.buttons, buttonsWithout: rec.buttonsWithout, cmp: { unclaimed: true, landed }, errs: errs.length })); await ctx.close(); continue; }
          const shownEnded = useRow.ended;
          const realEnded = screen === "FAILURE";
          rec.compare = { label: pick.label, landed, fatalChance: useRow.fatalChance, pre, shownCardOnly: useRow.cardOnly, cardOnlyReal: cardOnly, shownTotal: useRow.total, end, screen, settle, shownEnded, realEnded };
          rec.compare.cardOnlyOk = cardOnly ? Math.ceil(cardOnly.injury) === Math.ceil(useRow.cardOnly.injury) && Math.ceil(cardOnly.infection) === Math.ceil(useRow.cardOnly.infection) : null;
          rec.compare.totalOk = end ? Math.ceil(end.injury) === Math.ceil(useRow.total.injury) && Math.ceil(end.infection) === Math.ceil(useRow.total.infection) : null;
          rec.compare.endedOk = shownEnded === realEnded;
        }
      }
      out.push(rec);
      console.log(JSON.stringify({ w, large, start: startKey, boss: b, line: Boolean(info.line), h: info.h, lines: info.lines, font: info.font, right: info.right, vw: info.vw, buttons: rec.buttons, buttonsWithout: rec.buttonsWithout, cmp: rec.compare ? { cardOnlyOk: rec.compare.cardOnlyOk, totalOk: rec.compare.totalOk, endedOk: rec.compare.endedOk, shown: rec.compare.shownTotal, end: rec.compare.end, screen: rec.compare.screen, label: rec.compare.label } : null, errs: errs.length, text: info.line ? info.line.slice(0, 400) : null }));
      await ctx.close();
    }
  }
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(out, null, 1));
await browser.close();
