// Real restart chain (rescore r163 rows 35 / 93: 「같은 수치에서 연속 사망 2회 이상 0」, after r160's breather).
// Loads a chapter-entry save with the numbers that ended a run (e.g. the r159 driver's save_CH05.json: injury 99%, stamina 0, noise 200), then plays ONE browser
// context through the real death -> 「…시작 지점에서 다시」 -> play-on loop with the sensible policy (highest-chance battle card, first available event choice,
// first reachable node). Per life it records the HUD numbers right after the restart and whether the FAILURE screen came again, so the answer is
// 「how many deaths in a row at the numbers the restart gave」, not a fresh save per trial like probe_death_loop.mjs.
// Usage: node probe_restart_chain.mjs <save.json> <w> <h> <url> <lives=6> <maxStepsPerLife=80> [out.json]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [file, w, h, base, livesArg = "6", maxArg = "80", outFile] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const obj = JSON.parse(fs.readFileSync(file, "utf8"));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
const page = await ctx.newPage();
await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: JSON.stringify(obj) });
await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
const screenId = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
const hudNumbers = () => page.evaluate(() => {
  const t = (document.querySelector(".hud-container")?.innerText ?? "").replace(/\s+/g, " ");
  const pick = (re) => { const m = re.exec(t); return m ? Number(m[1]) : null; };
  return { text: t.slice(0, 160), injury: pick(/부상 누적\s*(\d+)\s*%/), noise: pick(/소음\s*(\d+)/), stamina: pick(/기력\s*(\d+)/), infection: pick(/감염 위험\s*(\d+)/) };
});
const lives = [];
const wantLives = Number(livesArg), maxSteps = Number(maxArg);
let life = { n: 0, start: null, steps: 0, died: false, failureBlock: null, battles: 0 };
let prev = null, lifeStepBase = 0, totalSteps = 0;
for (let i = 0; i < wantLives * (maxSteps + 10) && lives.length < wantLives; i++) {
  totalSteps = i;
  const s = await screenId();
  if (life.start === null && s && s !== "FAILURE") life.start = await hudNumbers();
  if (s === "FAILURE") {
    life.died = true; life.steps = i - lifeStepBase;
    const block = await page.evaluate(() => ({ stats: document.querySelector("[data-failure-checkpoint-stats]")?.textContent ?? null, recovery: document.querySelector("[data-failure-restart-recovery]")?.textContent ?? null }));
    life.failureBlock = block;
    if (lives.length === 0) await page.screenshot({ path: (outFile ?? "F:/temp/restart_chain").replace(/\.json$/, "") + "_failure.png", fullPage: true }).catch(() => {});
    lives.push(life); console.log(JSON.stringify(life));
    const ack = page.getByRole("button", { name: /손실 내용을 확인했습니다/ }).first();
    if (await ack.count()) { await ack.click().catch(() => {}); await sleep(600); }
    const restart = page.getByRole("button", { name: /시작 지점에서 다시/ }).first();
    if (await restart.count()) await restart.click().catch(() => {}); else break;
    await sleep(1200);
    life = { n: lives.length, start: null, steps: 0, died: false, failureBlock: null, battles: 0 };
    lifeStepBase = i; prev = null;
    continue;
  }
  if (i - lifeStepBase >= maxSteps) { life.steps = i - lifeStepBase; life.survivedUntilStepLimit = true; life.lastScreen = s; lives.push(life); console.log(JSON.stringify(life)); break; }
  if (s === "BATTLE" && prev !== "BATTLE") life.battles += 1;
  prev = s;
  const dlg = page.locator('[role="dialog"] button').first();
  const resume = page.getByRole("button", { name: /작전 계속/ }).first();
  if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(400); continue; }
  if (await resume.count()) { await resume.click().catch(() => {}); await sleep(1200); continue; }
  if (s === "BATTLE") {
    const cards = await page.evaluate(() => [...document.querySelectorAll(".bp-card")].map((c, idx) => ({ idx, d: c.disabled, t: c.innerText.replace(/\s+/g, " ") })));
    const chance = (x) => { const m = /성공\s*(\d+)\s*%/.exec(x); return m ? Number(m[1]) : 0; };
    const pick = cards.filter((c) => !c.d).sort((a, b) => chance(b.t) - chance(a.t))[0];
    if (pick) await page.locator(".bp-card").nth(pick.idx).click().catch(() => {}); else { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click().catch(() => {}); }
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
await browser.close();
const summary = { lives: lives.length, deaths: lives.filter((l) => l.died).length, survived: lives.filter((l) => l.survivedUntilStepLimit).length, totalSteps, detail: lives };
if (outFile) fs.writeFileSync(outFile, JSON.stringify(summary, null, 1));
console.log(JSON.stringify({ lives: summary.lives, deaths: summary.deaths, survived: summary.survived, totalSteps }));
