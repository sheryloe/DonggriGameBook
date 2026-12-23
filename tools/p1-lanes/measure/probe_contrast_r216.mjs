// r216 (E/F): pixel-sampled text contrast of the screens r216 touches. Usage: node probe_contrast_r216.mjs <url> <saveDir> <w> <h> <out.json> [normal|high] [scenes=failure,event,stats,settings,ending,glossary]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import { openPage, summarize, sleep, scrollScan } from "./_c16.mjs";
const [url, saveDir, w, h, outFile, mode = "normal", scenesArg = "failure,event,stats,settings,ending"] = process.argv.slice(2);
const scenes = scenesArg.split(",");
const settings = { textSpeed: "instant", fontScale: "normal", browserTts: false, screenShake: true, highContrast: mode === "high", autoAdvance: true, narrationVoice: true };
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const res = {}; const shotBase = outFile.replace(/\.json$/, "");
const run = async (name, save, fn) => {
  if (!scenes.includes(name)) return;
  const { ctx, page, errors } = await openPage(browser, url, { w, h, save: save ? `${saveDir}/${save}` : null, settings });
  try { const rows = await fn(page); res[name] = { ...summarize(rows), errors, rows: rows.length }; res[name].all = rows.map((r) => `${r.ratio}|${r.sel}|${r.text}|op${r.opacity}`); }
  catch (e) { res[name] = { error: String(e).slice(0, 300), errors }; }
  await ctx.close();
};
await run("failure", "save_CH03.json", async (page) => {
  await page.evaluate(() => { const s = window.__part1Store; s.setState({ stats: { ...s.getState().stats, injury: 100 } }); s.getState().setScreen("FAILURE"); }); await sleep(2500);
  await page.screenshot({ path: `${shotBase}_failure_${mode}.png`, fullPage: true });
  return scrollScan(page, h, ".failure-screen");
});
await run("event", "save_CH02.json", async (page) => {
  await page.evaluate(() => { const s = window.__part1Store.getState(); s.setScreen("EVENT"); s.setEvent("EV_CH02_ENTRY"); }); await sleep(1500);
  for (let i = 0; i < 60; i += 1) { if (!(await page.locator(".choice-card.is-locked").count())) break; await sleep(500); } await sleep(500);
  const rows = await scrollScan(page, h, ".event-screen"); await page.screenshot({ path: `${shotBase}_event_${mode}.png`, fullPage: true }); return rows;
});
await run("event01", "save_CH01.json", async (page) => {
  await page.evaluate(() => { const s = window.__part1Store.getState(); s.setScreen("EVENT"); s.setEvent("EV_CH01_EXTRACTION_PREP"); }); await sleep(1500);
  for (let i = 0; i < 60; i += 1) { if (!(await page.locator(".choice-card.is-locked").count())) break; await sleep(500); } await sleep(500);
  return scrollScan(page, h, ".event-screen");
});
await run("combatcard", "save_CH01.json", async (page) => {
  await page.evaluate(() => { const s = window.__part1Store.getState(); s.setScreen("EVENT"); s.setEvent("EV_CH01_STAIRWELL_AMBUSH"); }); await sleep(1500);
  for (let i = 0; i < 60; i += 1) { if (!(await page.locator(".choice-card.is-locked").count())) break; await sleep(500); } await sleep(500);
  const rows = await scrollScan(page, h, ".event-screen"); res.combatChip = rows.filter((r) => /승리 시 적용|교전/.test(r.text)).map((r) => `${r.ratio} ${r.sel} ${r.text}`); return rows;
});
await run("stats", "save_CH03.json", async (page) => {
  await page.evaluate(() => { const s = window.__part1Store.getState(); s.setScreen("CHAPTER_MAP"); if (!s.isStatsOpen) s.toggleStats(); }); await sleep(1200);
  await page.screenshot({ path: `${shotBase}_stats_${mode}.png` });
  await page.evaluate(() => document.querySelectorAll(".stats-fold").forEach((d) => { d.open = true; })); await sleep(300);
  return scrollScan(page, h, ".modal-content", ".modal-content");
});
await run("settings", "save_CH03.json", async (page) => {
  await page.locator("[data-part1-settings-toggle]").first().click().catch(() => {}); await sleep(600);
  await page.locator(".settings-credits > summary").click().catch(() => {}); await sleep(1500);
  await page.screenshot({ path: `${shotBase}_settings_${mode}.png` });
  return scrollScan(page, h, "#part1-player-settings");
});
await run("ending", "save_ENDING.json", async (page) => {
  for (let i = 0; i < 40; i += 1) { if (await page.locator('[data-testid="part1-new-game-from-ending"]').count()) break; await sleep(500); }
  const rows = await scrollScan(page, h, "main"); await page.screenshot({ path: `${shotBase}_ending_${mode}.png`, fullPage: true }); return rows;
});
fs.writeFileSync(outFile, JSON.stringify(res, null, 1));
for (const [k, v] of Object.entries(res)) console.log(k, JSON.stringify({ n: v.n, min: v.min, failN: v.failN, err: v.error }), "\n   ", (v.fails ?? []).slice(0, 8).join("\n    "));
await browser.close();
