// r237: the same manual script run N times with the same seed (probe_battle_auto_equiv_r221.mjs setup): do the hand and the first card's price repeat? Prints, per run, the hand (title + 「성공 N%」 + 「성공해도 기력 −N」) before the first press and the stamina after the fight.
//   node probe_equiv_repeat_r237.mjs <url> <saveFile> <table> <seed> <label> [runs=4]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, table, seedArg, label, runsArg = "4"] = process.argv.slice(2);
const seed = Number(seedArg); const KEY = "donggri-part1-survival-save-v1"; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8")); const browser = await chromium.launch({ headless: true });
for (let run = 0; run < Number(runsArg); run += 1) {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await ctx.addInitScript(({ k, v, seed, preSeed }) => {
    if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); }
    let a = preSeed >>> 0; const orig = Math.random.bind(Math); window.__diceCalls = 0; window.__calls = [];
    const next = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    Math.random = function () { const lines = (new Error().stack || "").split(String.fromCharCode(10)); const caller = (lines[2] || "").trim(); if (/encounterResolver\.ts|BattleScreen\.tsx/.test(caller) && !/useMemo|renderWith|mountMemo/.test(caller)) { if (!window.__reseeded && /handlePattern/.test(caller)) { window.__reseeded = true; a = seed >>> 0; window.__diceCalls = 0; } window.__diceCalls += 1; window.__calls.push(caller.replace(/^at\s+/, "").slice(0, 60)); return next(); } return orig(); };
  }, { k: KEY, v: JSON.stringify(raw), seed, preSeed: seed * 1000 });
  const page = await ctx.newPage(); await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
  const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { try { await dlg.click({ timeout: 2000 }); } catch {} await sleep(600); }
  await page.evaluate((t) => window.__part1EventRunner.startBattle(t, {}), table); await sleep(2200);
  const hand = await page.evaluate(() => [...document.querySelectorAll(".bp-card")].map((c) => (c.querySelector(".bp-card-title")?.innerText ?? "").replace(/\s+/g, " ").trim() + " | " + ((c.innerText.match(/성공 (\d+)%/) || [])[1] ?? "?") + "% | " + ((c.innerText.match(/성공해도 기력 −(\d+)/) || [])[1] ?? "0")));
  const calls = await page.evaluate(() => window.__calls.length);
  const pick = page.locator(".bp-card").filter({ hasText: label }).first(); await pick.click({ timeout: 4000 }).catch(() => {}); await sleep(2500);
  const st = await page.evaluate(() => { const s = window.__part1Store.getState(); return { stamina: s.stats.stamina, screen: s.currentScreenId }; });
  console.log(`run ${run}: callsBeforePress=${calls} hand=${JSON.stringify(hand)} -> ${JSON.stringify(st)}`);
  await ctx.close();
}
await browser.close();
