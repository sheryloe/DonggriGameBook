// r280: does 「처음 5분에 알아둘 것」 come back when a record on the chapter 1 briefing is resumed? Four ways out of the window: read to the end, read to the end with 「다시 보지 않기」 off, page closed on step 2, page closed on step 1.
// Usage: node tools/p1-lanes/measure/onboarding_resume_r280.mjs <url> <outDir>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const [url, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const heading = (page) => page.evaluate(() => document.querySelector("[data-part1-onboarding] .eyebrow")?.textContent ?? null);
const wanted = { done: [null, null], unchecked: [null, null], step2: ["처음 5분에 알아둘 것 · 2/2", null], step1: ["처음 5분에 알아둘 것 · 1/2", null] };
let bad = 0;
for (const mode of Object.keys(wanted)) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => window.__part1Store, null, { timeout: 45000 });
  await page.waitForTimeout(1500);
  // The prologue's own button; the picture part is skipped the way a player skips it.
  for (let i = 0; i < 80 && !(await heading(page)); i += 1) {
    for (const name of ["enter", "play", "skip"]) await page.locator(`.prologue-sequence__${name}`).first().click({ timeout: 250 }).catch(() => undefined);
    await page.waitForTimeout(250);
  }
  const first = await heading(page);
  if (mode !== "step1") await page.locator("[data-part1-onboarding-next]").click();
  if (mode === "unchecked") await page.locator("#part1-onboarding-remember").uncheck();
  if (mode === "done" || mode === "unchecked") await page.locator("[data-part1-onboarding-close]").click();
  await page.waitForTimeout(1200);
  const resume = async () => {
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "작전 계속" }).click({ timeout: 45000 });
    await page.waitForTimeout(1200);
    return heading(page);
  };
  const second = await resume();
  await page.screenshot({ path: path.join(outDir, `${mode}.png`) });
  if (second) { if (/1\/2/u.test(second)) await page.locator("[data-part1-onboarding-next]").click(); await page.locator("[data-part1-onboarding-close]").click(); await page.waitForTimeout(600); }
  const third = await resume();
  const ok = second === wanted[mode][0] && third === wanted[mode][1] && errors.length === 0 && Boolean(first);
  if (!ok) bad += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${mode} | new game: ${first} | resumed: ${second} | resumed again: ${third} | errors ${errors.length}`);
  await ctx.close();
}
console.log(bad === 0 ? "onboarding_resume_r280 PASS" : `onboarding_resume_r280 FAIL ${bad}`);
await browser.close();
process.exit(bad === 0 ? 0 : 1);
