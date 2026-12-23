// r225: the vertical stack of the battle screen's first screen — top/height of the head rows and every card, for K hands (same table, same save as probe_battle_layout_r224.mjs).
// Usage: node probe_battle_stack_r225.mjs <devUrl> <saveFile> <w> <h> <large 0|1> <table> [K=4]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, w, h, large, table, K = "4"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript(({ v, large }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-battle-note-v1", "1"); if (large === "1") { try { const k = "donggri-part1-player-settings-v1"; } catch {} } } }, { v: raw, large });
const page = await ctx.newPage();
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
for (let k = 0; k < Number(K); k += 1) {
  await page.evaluate((t) => { const st = window.__part1Store.getState(); st.endBattle(); window.__part1EventRunner.startBattle(t, {}); }, table);
  await sleep(k === 0 ? 2600 : 1500);
  const bossCard = page.locator("[data-part1-boss-card='true'] button, [data-part1-boss-card='true']").first(); if (await bossCard.count()) { await bossCard.click({ timeout: 1500 }).catch(() => {}); await sleep(700); }
  const r = await page.evaluate(() => {
    const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top), Math.round(b.height)]; };
    const q = (s) => rc(document.querySelector(s));
    return { head: q(".encounter-buttons-head"), notes: [...document.querySelectorAll(".encounter-head-note")].map(rc), banner: q(".encounter-exhaustion-banner"), auto: q(".encounter-auto-panel"), cards: [...document.querySelectorAll(".bp-card")].map((c) => [...rc(c), (c.querySelector(".bp-card-key")?.getBoundingClientRect().height | 0), (c.querySelector(".bp-card-tags") ? 1 : 0)]) };
  });
  console.log(JSON.stringify(r));
}
await browser.close();
