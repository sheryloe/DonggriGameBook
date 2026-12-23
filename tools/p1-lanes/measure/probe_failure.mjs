// Forces a failure screen: loads a chapter-entry save from a driver run with injury/infection patched near the limit, resumes, then keeps picking the
// lowest-chance battle card / first event choice / first reachable node until the FAILURE screen shows (or maxSteps). Dumps the screen text + full-page shot.
// Usage: node probe_failure.mjs <save.json> <w> <h> <url> <outPrefix> [injury=92] [maxSteps=120]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [file, w, h, base, prefix, injury = "92", maxSteps = "120"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const obj = JSON.parse(fs.readFileSync(file, "utf8")); const st = obj.state ?? obj;
st.stats.injury = Number(injury); st.stats.stamina = 14;
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); } }, { k: KEY, v: JSON.stringify(obj) });
await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
const screenId = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
const out = { steps: 0, screens: [], failure: null };
for (let i = 0; i < Number(maxSteps); i++) {
  const s = await screenId(); out.steps = i;
  if (s === "FAILURE") { await sleep(1500); out.failure = await page.evaluate(() => document.body.innerText); await page.screenshot({ path: `${prefix}_failure.png`, fullPage: true }); out.docH = await page.evaluate(() => document.documentElement.scrollHeight); break; }
  if (s === "DEADLINE_CONSEQUENCE" && !out.deadline) { await sleep(1200); out.deadline = await page.evaluate(() => document.body.innerText); await page.screenshot({ path: `${prefix}_deadline.png`, fullPage: true }); }
  if (!out.screens.length || out.screens.at(-1) !== s) out.screens.push(s);
  const dlg = page.locator('[role="dialog"] button').first();
  const resume = page.getByRole("button", { name: /작전 계속/ }).first();
  if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(400); continue; }
  if (await resume.count()) { await resume.click().catch(() => {}); await sleep(1200); continue; }
  if (s === "BATTLE") {
    const cards = await page.evaluate(() => [...document.querySelectorAll(".bp-card")].map((c, i) => ({ i, d: c.disabled, t: c.innerText.replace(/\s+/g, " ") })));
    const aff = cards.filter((c) => !c.d && !/상처를 묶고|숨 고르기/.test(c.t));
    const chance = (t) => { const m = /성공\s*(\d+)\s*%/.exec(t); return m ? Number(m[1]) : 100; };
    const pick = aff.sort((a, b) => chance(a.t) - chance(b.t))[0] ?? cards.find((c) => !c.d);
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
fs.writeFileSync(`${prefix}_failure.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ steps: out.steps, screens: out.screens.slice(-8), failure: !!out.failure, deadline: !!out.deadline }));
await browser.close();
