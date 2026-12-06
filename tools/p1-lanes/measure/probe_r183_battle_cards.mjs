// r183 (plan step 3, rows 32/39/40/63): number tokens and heights of every battle card, and the settlement card.
// DEV hooks: for each combat event of CH01..CH05 starts its encounter table (several re-rolls each) and measures what a player sees by default.
//  - tokens: number-like tokens in the card's visible innerText (same regex as driver_scan.mjs); the card count over 5 tokens is reported
//  - first viewport: how many cards have their top inside the viewport / are fully inside it
//  - with P1_NOTE=1 the first-two-visits note shows (localStorage counter 0), otherwise the counter is set to 2 (note hidden)
// Usage: node probe_r183_battle_cards.mjs <url> <saveDir> <out.json> <w> <h> [rerolls=3]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";

const [url = "http://localhost:5173/", saveDir = "F:/temp/rescore-r181/runs/scan375", outFile = "F:/temp/r183-runs/battle_cards.json", w = "375", h = "812", rerolls = "3"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1";
const events = [];
for (const c of ["ch01", "ch02", "ch03", "ch04", "ch05"]) {
  const j = JSON.parse(fs.readFileSync(`G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/${c}.json`, "utf8"));
  for (const e of j.events) if (e.combat?.encounter_table_id) events.push({ chapter: j.chapter_id ?? c.toUpperCase(), save: c.toUpperCase(), id: e.event_id, table: e.combat.encounter_table_id, node: e.node_id ?? null });
}
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = { w: Number(w), h: Number(h), cards: [], battles: [] };
for (const chapter of ["CH01", "CH02", "CH03", "CH04", "CH05"]) {
  const save = fs.readFileSync(`${saveDir}/save_${chapter}.json`, "utf8");
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  await ctx.addInitScript(({ k, v, note }) => { if (!sessionStorage.getItem("__s")) { localStorage.setItem(k, v); sessionStorage.setItem("__s", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-battle-note-v1", note ? "0" : "2"); } }, { k: KEY, v: save, note: Boolean(process.env.P1_NOTE) });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  const resume = page.getByRole("button", { name: /작전 계속/ }).first();
  if (await resume.count()) { await resume.click(); await sleep(2500); }
  for (const ev of events.filter((e) => e.chapter === chapter)) {
    for (let r = 0; r < Number(rerolls); r += 1) {
      await page.evaluate(({ chapterId, ev }) => {
        const st = window.__part1Store; const s = st.getState();
        if (s.battleState) s.endBattle();
        st.setState({ currentChapterId: chapterId, currentEventId: ev.id, currentNodeId: ev.node ?? s.currentNodeId });
        st.getState().startBattle(ev.table, { sourceEventId: ev.id });
        st.getState().setScreen("BATTLE");
      }, { chapterId: chapter, ev });
      await sleep(700);
      const boss = page.locator("[data-part1-boss-card]").first();
      if (await boss.count()) { await boss.click().catch(() => {}); await sleep(250); }
      await page.evaluate(() => window.scrollTo(0, 0));
      // P1_BEFORE=1 puts the screen-reader sentence back into the card's rendered text, as it was before r183 (reproduces the old token counts at any width).
      if (process.env.P1_BEFORE) await page.evaluate(() => document.querySelectorAll('[id^="bp-cost-"]').forEach((el) => { el.removeAttribute('hidden'); el.style.display = ''; }));
      const m = await page.evaluate(() => {
        const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
        const num = (t) => (t.match(/[+\-−]?\d+(?:[.,]\d+)?/g) ?? []).length;
        const vh = innerHeight;
        const cards = [...document.querySelectorAll(".bp-card")].filter(vis).map((c) => { const rc = c.getBoundingClientRect(); const vt = (c.innerText ?? "").replace(/\s+/g, " ").trim(); return { tokens: num(vt), h: Math.round(rc.height), top: Math.round(rc.top + scrollY), bottom: Math.round(rc.bottom + scrollY), t: vt.slice(0, 200) }; });
        return { vh, screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), cards, topVisible: cards.filter((c) => c.top < vh).length, fullyVisible: cards.filter((c) => c.bottom <= vh).length, docH: document.documentElement.scrollHeight, note: Boolean(document.querySelector("[data-part1-battle-note]")), exhausted: Boolean(document.querySelector("[data-part1-exhaustion-banner]")) };
      });
      out.battles.push({ chapter, event: ev.id, table: ev.table, roll: r, screen: m.screen, n: m.cards.length, topVisible: m.topVisible, fullyVisible: m.fullyVisible, docH: m.docH, note: m.note, tops: m.cards.map((c) => c.top).join("/"), tokens: m.cards.map((c) => c.tokens).join("/") });
      for (const c of m.cards) out.cards.push({ chapter, event: ev.id, ...c });
    }
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
const cs = out.cards;
const tok = cs.map((c) => c.tokens);
const hs = cs.map((c) => c.h);
const bs = out.battles.filter((b) => b.screen === "BATTLE");
const dist = {}; for (const t of tok) dist[t] = (dist[t] ?? 0) + 1;
console.log(JSON.stringify({ w, h, battles: bs.length, cards: cs.length, over5: tok.filter((t) => t > 5).length, tokMax: Math.max(...tok), tokAvg: +(tok.reduce((a, b) => a + b, 0) / tok.length).toFixed(2), dist, hMax: Math.max(...hs), hAvg: +(hs.reduce((a, b) => a + b, 0) / hs.length).toFixed(1), over130: hs.filter((x) => x > 130).length, topVisible3plus: bs.filter((b) => b.topVisible >= 3).length, fullyVisible3plus: bs.filter((b) => b.fullyVisible >= 3).length, topVisibleMin: Math.min(...bs.map((b) => b.topVisible)), fullyMin: Math.min(...bs.map((b) => b.fullyVisible)), note: bs.filter((b) => b.note).length }));
