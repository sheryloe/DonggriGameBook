// Restart-state death loop test (rescore r159 rows 35 / 93: 「같은 수치에서 연속 사망 2회 이상 0」).
// Loads a chapter-entry save whose numbers equal what 「제N장 시작 지점에서 다시」 restores (e.g. a driver run's save_CH05.json taken at 99% injury),
// then plays N independent trials with the sensible policy (highest-chance battle card, first available event choice, first reachable node)
// and reports per trial whether the FAILURE screen shows again, i.e. whether a player who just died at these numbers can die again at the same numbers.
// Usage: node probe_death_loop.mjs <save.json> <w> <h> <url> <trials=6> <maxSteps=70>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [file, w, h, base, trials = "6", maxSteps = "70"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const obj = JSON.parse(fs.readFileSync(file, "utf8"));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const results = [];
for (let t = 0; t < Number(trials); t++) {
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: JSON.stringify(obj) });
  await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
  const screenId = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
  const res = { trial: t, died: false, diedAtStep: null, battles: 0, lastScreen: null, steps: 0 };
  let prev = null;
  for (let i = 0; i < Number(maxSteps); i++) {
    const s = await screenId(); res.steps = i; res.lastScreen = s;
    if (s === "FAILURE") {
      res.died = true; res.diedAtStep = i;
      // P1_DUMP_FAILURE=1: acknowledge the loss card and report what the restart block says (r160 rescue line), plus a screenshot.
      if (process.env.P1_DUMP_FAILURE && t === 0) {
        const ack = page.getByRole("button", { name: /손실 내용을 확인했습니다/ }).first();
        if (await ack.count()) { await ack.click().catch(() => {}); await sleep(600); }
        res.failureBlock = await page.evaluate(() => ({ stats: document.querySelector("[data-failure-checkpoint-stats]")?.textContent ?? null, recovery: document.querySelector("[data-failure-restart-recovery]")?.textContent ?? null }));
        await page.screenshot({ path: "F:/temp/failure_restart_block.png", fullPage: true });
      }
      break;
    }
    if (s === "BATTLE" && prev !== "BATTLE") res.battles += 1;
    prev = s;
    const dlg = page.locator('[role="dialog"] button').first();
    const resume = page.getByRole("button", { name: /작전 계속/ }).first();
    if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(400); continue; }
    if (await resume.count()) { await resume.click().catch(() => {}); await sleep(1200); continue; }
    if (s === "BATTLE") {
      const cards = await page.evaluate(() => [...document.querySelectorAll(".bp-card")].map((c, i) => ({ i, d: c.disabled, t: c.innerText.replace(/\s+/g, " ") })));
      const chance = (x) => { const m = /성공\s*(\d+)\s*%/.exec(x); return m ? Number(m[1]) : 0; };
      const aff = cards.filter((c) => !c.d);
      const pick = aff.sort((a, b) => chance(b.t) - chance(a.t))[0];
      if (pick) await page.locator(".bp-card").nth(pick.i).click().catch(() => {}); else { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click().catch(() => {}); }
      await sleep(500);
    } else if (s === "EVENT") {
      const c = page.locator(".choice-card.is-available").first();
      if (await c.count()) await c.click().catch(() => {}); else { const o = page.locator('[data-testid="outcome-progression-control"]:not([disabled])').first(); if (await o.count()) await o.click().catch(() => {}); }
      await sleep(700);
    } else if (s === "CHAPTER_MAP") {
      const b = page.locator("button.primary-action:not([disabled])").first();
      if (await b.count()) await b.click().catch(() => {}); else { const n = page.locator("button[data-map-node-id].reachable:not([disabled])").first(); if (await n.count()) await n.click().catch(() => {}); }
      await sleep(900);
    } else { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click().catch(() => {}); await sleep(700); }
  }
  results.push(res);
  console.log(JSON.stringify(res));
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify({ trials: results.length, died: results.filter((r) => r.died).length }));
