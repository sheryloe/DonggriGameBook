// r238 (USER-20261204-P1-R238-STAMINA-BALANCE): what a low-stamina player sees and what an escape gives back, in the DEV app.
//   node probe_low_stamina_r238.mjs <devUrl> <saveFile> <outJson> [stamina=20] [w=375] [h=812] [table=enc_ch03_tower_mid] [fights=3]
// per fight: stamina before the first card, the breath card's place (first/last) and the first-screen card count (cards fully inside the window),
// press the first affordable non-observation card until the settlement shows; then the settlement's 「숨을 돌려 기력 +N」 line, its 기력 row, the stamina the store shows once the fight is finished (after the event effects)
// and whether  after = before-the-fight + row  (the settlement's 기력 row is the net the HUD shows). After the last fight the map is opened and its recovery line / bottom bar text is read.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outJson, stamina = "20", w = "375", h = "812", table = "enc_ch03_tower_mid", fights = "3"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1";
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8")); const st = raw.state ?? raw; st.stats.stamina = Number(stamina);
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: JSON.stringify(raw) });
const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { try { await dlg.click({ timeout: 2000 }); } catch {} await sleep(600); }
const out = { stamina: Number(stamina), w: Number(w), h: Number(h), table, fights: [], errors };
const stats = () => page.evaluate(() => { const s = window.__part1Store.getState().stats; return { stamina: s.stamina, injury: s.injury, infection: s.infection, noise: s.noise }; });
for (let f = 0; f < Number(fights); f += 1) {
  const startStats = await stats();
  await page.evaluate((t) => window.__part1EventRunner.startBattle(t, {}), table); await sleep(2200);
  const boss = page.locator(".encounter-boss-card"); if (await boss.count()) { await boss.click().catch(() => {}); await sleep(400); }
  const first = await page.evaluate(() => { const H = innerHeight; const cards = [...document.querySelectorAll(".bp-card")].map((c) => c.getBoundingClientRect()); const root = document.querySelector("[data-recovery-position]"); const rec = document.querySelector(".bp-recovery-card")?.getBoundingClientRect(); return { H, cards: cards.length, fully: cards.filter((c) => c.bottom <= H).length, recPos: root?.getAttribute("data-recovery-position"), recH: rec ? Math.round(rec.height) : null, stamina: window.__part1Store.getState().stats.stamina }; });
  let rounds = 0; let settle = null;
  while (rounds < 40) {
    rounds += 1;
    settle = await page.evaluate(() => { const el = document.querySelector(".encounter-settlement"); if (!el) return null; return { kind: el.getAttribute("data-part1-encounter-settlement"), breather: el.querySelector("[data-part1-settlement-breather]")?.getAttribute("data-part1-settlement-breather") ?? null, breatherText: el.querySelector("[data-part1-settlement-breather]")?.textContent ?? null, rows: [...el.querySelectorAll("[data-part1-settlement-stat]")].map((li) => [li.getAttribute("data-part1-settlement-stat"), Number(li.getAttribute("data-part1-settlement-value"))]), stamina: window.__part1Store.getState().stats.stamina }; });
    if (settle) break;
    const idx = await page.evaluate(() => { const cards = [...document.querySelectorAll(".bp-card")]; const i = cards.findIndex((b) => !b.disabled && !/◎/.test(b.querySelector(".bp-card-title")?.innerText ?? "")); return i >= 0 ? i : cards.findIndex((b) => !b.disabled); });
    if (idx < 0) { const rec = page.locator(".bp-recovery-card:not([disabled])"); if (await rec.count()) await rec.first().click().catch(() => {}); await sleep(900); continue; }
    await page.locator(".bp-card").nth(idx).click().catch(() => {}); await sleep(1100);
  }
  const rec = { f, startStats, first, rounds, settle };
  if (settle) {
    const stBefore = settle.stamina;
    // let the runner finish (skip the settlement) and read the stamina the HUD keeps
    await page.locator(".encounter-settlement").click().catch(() => {}); await sleep(1800);
    const after = await stats(); rec.after = after;
    const row = settle.rows.find((r) => r[0] === "기력"); rec.rowValue = row ? row[1] : 0;
    rec.expectedAfter = Math.max(0, Math.min(100, Math.ceil(startStats.stamina + rec.rowValue)));
    rec.settleStaminaNow = stBefore; rec.screenAfter = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
  }
  out.fights.push(rec);
  if (rec.screenAfter && rec.screenAfter !== "BATTLE") { await page.evaluate(() => window.__part1Store.getState().setScreen("CHAPTER_MAP")).catch(() => {}); await sleep(800); }
}
await page.evaluate(() => window.__part1Store.getState().setScreen("CHAPTER_MAP")); await sleep(1500);
out.map = await page.evaluate(() => ({ bar: document.querySelector(".map-mobile-next")?.innerText ?? null, recovery: [...document.querySelectorAll("*")].filter((e) => e.children.length === 0 && /기력 \d+.*(회복|숨 고르기)|회복 먼저/.test(e.textContent ?? "")).map((e) => e.textContent.trim().slice(0, 160)).slice(0, 4), stamina: window.__part1Store.getState().stats.stamina }));
fs.writeFileSync(outJson, JSON.stringify(out, null, 1)); console.log(JSON.stringify(out.fights.map((x) => ({ f: x.f, before: x.startStats.stamina, recPos: x.first.recPos, cards: x.first.cards, fully: x.first.fully, recH: x.first.recH, kind: x.settle?.kind, breather: x.settle?.breather, row: x.rowValue, after: x.after?.stamina, expected: x.expectedAfter })))); console.log(JSON.stringify(out.map)); console.log("errors", errors.length);
await browser.close();
