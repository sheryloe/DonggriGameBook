// r212: what the player sees of 「이 교전 자동 진행」: button state before, the record panel while it runs, the stop note, a boss encounter before its first round. Screenshots + geometry.
// Usage: node probe_battle_auto_ui_r212.mjs <devUrl> <saveFile> <outDir> [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveFile, outDir, w = "375", h = "812"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8"));
const browser = await chromium.launch({ headless: true });
const result = {};
async function session(tag, table, stats, fn) {
  const obj = JSON.parse(JSON.stringify(raw)); const st = obj.state ?? obj; if (stats) Object.assign(st.stats, stats);
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  await ctx.addInitScript((v) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, JSON.stringify(obj));
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
  const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
  await page.evaluate((t) => window.__part1EventRunner.startBattle(t, {}), table); await sleep(2200);
  const geo = () => page.evaluate(() => {
    const r = (sel) => { const e = document.querySelector(sel); if (!e) return null; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); return { x: Math.round(b.x), y: Math.round(b.y + scrollY), w: Math.round(b.width), h: Math.round(b.height), fs: cs.fontSize, dis: e.disabled ?? null, text: (e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 200), title: e.title || null }; };
    const de = document.documentElement;
    const small = [...document.querySelectorAll(".encounter-auto-panel *, .encounter-auto-toggle")].map((e) => ({ t: (e.innerText || "").slice(0, 30), fs: parseFloat(getComputedStyle(e).fontSize) })).filter((x) => x.t && x.fs < 12);
    return { toggle: r("[data-part1-auto-run]"), skip: r("[data-part1-auto-skip]"), panel: r("[data-part1-auto-panel]"), log: [...document.querySelectorAll("[data-part1-auto-log] li")].map((l) => l.textContent), note: r("[data-part1-auto-note]"), firstCard: r(".bp-card"), overflowX: de.scrollWidth > innerWidth + 1, smallFont: small, headActions: r(".encounter-head-actions") };
  });
  await fn(page, geo, tag);
  await ctx.close();
}
await session("ordinary", "enc_ch03_tower_mid", null, async (page, geo, tag) => {
  result[`${tag}_before`] = await geo(); await page.screenshot({ path: path.join(outDir, `auto_${tag}_1_before_${w}.png`) });
  await page.locator("[data-part1-auto-run]").click(); await sleep(2600);
  result[`${tag}_running`] = await geo(); await page.screenshot({ path: path.join(outDir, `auto_${tag}_2_running_${w}.png`) });
  await page.locator("[data-part1-auto-skip]").click().catch(() => {}); await sleep(3500);
  result[`${tag}_after_skip`] = await geo(); await page.screenshot({ path: path.join(outDir, `auto_${tag}_3_after_${w}.png`) });
});
await session("nearstop", "enc_ch03_tower_mid", { injury: 78, stamina: 60 }, async (page, geo, tag) => {
  await page.locator("[data-part1-auto-run]").click(); await sleep(1500);
  for (let i = 0; i < 40; i += 1) { const g = await geo(); if (g.toggle && g.toggle.text.includes("이 교전")) break; if (!(await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") === "BATTLE"))) break; await sleep(400); }
  result[`${tag}_stopped`] = await geo(); await page.screenshot({ path: path.join(outDir, `auto_${tag}_stopped_${w}.png`) });
});
await session("boss", "enc_ch03_boss_garden", null, async (page, geo, tag) => {
  await page.screenshot({ path: path.join(outDir, `auto_${tag}_1_card_${w}.png`) });
  result[`${tag}_card`] = await geo();
  await page.locator(".encounter-boss-card").click().catch(() => {}); await sleep(500);
  result[`${tag}_before_first_round`] = await geo(); await page.screenshot({ path: path.join(outDir, `auto_${tag}_2_before_first_${w}.png`) });
  const c = page.locator(".bp-card:not([disabled])").first(); await c.click(); await sleep(1800);
  result[`${tag}_after_first_round`] = await geo(); await page.screenshot({ path: path.join(outDir, `auto_${tag}_3_after_first_${w}.png`) });
});
fs.writeFileSync(path.join(outDir, `auto_ui_${w}.json`), JSON.stringify(result, null, 1));
console.log(JSON.stringify(Object.fromEntries(Object.entries(result).map(([k, v]) => [k, { toggle: v.toggle && { text: v.toggle.text, dis: v.toggle.dis, h: v.toggle.h, w: v.toggle.w }, panelH: v.panel?.h, log: v.log.length, note: v.note?.text, over: v.overflowX, small: v.smallFont.length, firstCardY: v.firstCard?.y }])), null, 1));
await browser.close();
