// r220 (item 8): a save with a stale event id (and one without the revision field) opens; the stale id is dropped, a one-line notice shows, the revision is stamped.
// Usage: node probe_revision_r220.mjs <url> <saveFile> <outDir>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8"));
const results = [];
for (const variant of ["no_field_with_stale", "no_field_clean", "same_revision"]) {
  const env = JSON.parse(JSON.stringify(raw));
  if (variant !== "same_revision") delete env.state.contentRevision; else env.state.contentRevision = "p1-7595d9f66b76450f-c8dcc74e648baa20";
  if (variant === "no_field_with_stale") env.state.completedEvents = [...env.state.completedEvents, "EV_CH01_GONE_IN_THIS_BUILD", "EV_CH02_ALSO_GONE"];
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 } });
  await ctx.addInitScript((v) => { if (!sessionStorage.getItem("s")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("s", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, JSON.stringify(env));
  const page = await ctx.newPage();
  const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const gate = page.getByRole("button", { name: /작전 계속/ }).first(); if (await gate.count()) await gate.click().catch(() => {}); await sleep(1200);
  const info = await page.evaluate(() => { const st = window.__part1Store.getState(); return { revision: st.contentRevision, stale: st.completedEvents.filter((e) => /GONE/.test(e)), completed: st.completedEvents.length, notice: document.querySelector("[data-part1-revision-notice]")?.innerText ?? null, saved: JSON.parse(localStorage.getItem("donggri-part1-survival-save-v1") || "{}")?.state?.contentRevision ?? null }; });
  await page.screenshot({ path: `${outDir}/revision_${variant}.png` });
  results.push({ variant, expectedCompleted: env.state.completedEvents.length, ...info, errors });
  await browser.close();
}
fs.writeFileSync(`${outDir}/revision.json`, JSON.stringify(results, null, 1));
console.log(JSON.stringify(results, null, 1));
