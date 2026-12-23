// r237 (USER-20261204-P1-R237-FOLD-VOICE-PRICE, rubric 23): height of the fatal-risk block under the hand, closed (head + the worst card, one row) and opened (「다른 카드 보기」: every card), same hands.
// The opened height is what r236 showed from the second fight on (the full per-card list). Starts a fight from a chapter save with injury/infection set so that cards show 「치명」; two rounds per start.
//   node probe_fatal_height_r237.mjs <url> <saveFile> <out.json> [widths=320,375] [table=enc_ch03_tower_mid] [bossTable=enc_ch03_boss_garden]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, widths = "320,375", table = "enc_ch03_tower_mid", bossTable = "enc_ch03_boss_garden"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1"; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8"));
const browser = await chromium.launch({ headless: true });
const out = [];
const READ = () => {
  const p = document.querySelector("[data-part1-fatal-lose]"); const more = document.querySelector(".encounter-fatal-more"); if (!p) return null;
  const r = p.getBoundingClientRect(); const mr = more ? more.getBoundingClientRect() : null;
  return { list: p.getAttribute("data-part1-fatal-list"), rows: p.querySelectorAll(".encounter-fatal-lose-row").length, pH: Math.round(r.height), moreH: mr ? Math.round(mr.height) : 0, total: Math.round(r.height + (mr ? mr.height : 0)), bottom: Math.round((mr ? mr.bottom : r.bottom) + scrollY), H: innerHeight };
};
for (const w of widths.split(",").map(Number)) {
  for (const [label, tbl] of [["ordinary", table], ["boss", bossTable]]) {
    for (const inj of [35, 55, 72, 86]) {
      const obj = JSON.parse(JSON.stringify(raw)); const st = obj.state ?? obj; Object.assign(st.stats, { injury: inj, infection: Math.min(80, inj - 10), stamina: 80 });
      const ctx = await browser.newContext({ viewport: { width: w, height: w === 320 ? 640 : 812 } });
      await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__s")) { localStorage.setItem(k, v); sessionStorage.setItem("__s", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 1, sfx: 1, voice: 0 })); } }, { k: KEY, v: JSON.stringify(obj) });
      const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 120)));
      await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
      const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { try { await dlg.click({ timeout: 2000 }); } catch {} await sleep(600); }
      await page.evaluate((t) => window.__part1EventRunner.startBattle(t, {}), tbl); await sleep(2200);
      const boss = page.locator(".encounter-boss-card"); if (await boss.count()) { await boss.click().catch(() => {}); await sleep(500); }
      for (let round = 1; round <= 2; round += 1) {
        const closed = await page.evaluate(READ);
        let open = null;
        if (closed && (await page.locator(".encounter-fatal-more").count())) { await page.locator(".encounter-fatal-more").click(); await sleep(250); open = await page.evaluate(READ); await page.locator(".encounter-fatal-more").click(); await sleep(250); }
        out.push({ w, label, injury: inj, round, closed, open, errors: errors.length });
        const c = page.locator(".bp-card:not([disabled])").first(); if (!(await c.count())) break; await c.click().catch(() => {}); await sleep(1800);
        if ((await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"))) !== "BATTLE") break;
      }
      await ctx.close();
    }
  }
}
await browser.close();
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
for (const w of widths.split(",").map(Number)) {
  const rows = out.filter((o) => o.w === w && o.closed); const both = rows.filter((o) => o.open);
  const mean = (a) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : null);
  console.log(JSON.stringify({ w, hands: rows.length, handsWithMoreButton: both.length, closedTotalMean: mean(rows.map((o) => o.closed.total)), closedMax: Math.max(0, ...rows.map((o) => o.closed.total)), openMean_sameHands: mean(both.map((o) => o.open.total)), openMax: Math.max(0, ...both.map((o) => o.open.total)), closedMean_sameHands: mean(both.map((o) => o.closed.total)), rowsClosed: [...new Set(rows.map((o) => o.closed.rows))], rowsOpenMax: Math.max(0, ...both.map((o) => o.open.rows)) }));
}
