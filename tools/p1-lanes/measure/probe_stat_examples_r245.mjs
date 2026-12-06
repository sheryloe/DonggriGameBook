// r245 (USER-20261206-P1-R245-LARGE-TEXT-TERMS, rubric 27): where the cause -> effect examples (STAT_CAUSE_EXAMPLES) are drawn. Works on a final build (no app state is read).
// From a save: the map's 「이동 규칙 더 보기」 fold (opened once), then the first event screen's folded phone HUD (opened once): the note's text, its box, text under 12px, page overflow; axe when AXE=<axe.min.js>.
// Usage: node probe_stat_examples_r245.mjs <url> <saveFile> <out.json> [w=320] [h=640]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outFile, W = "320", H = "640"] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const axeSrc = process.env.AXE ? fs.readFileSync(process.env.AXE, "utf8") : null;
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(W), height: Number(H) } });
await ctx.addInitScript(({ v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); } }, { v: raw });
const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(1200); }
const out = { url, w: Number(W), h: Number(H), errors };
const note = (sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); const p = e.closest("p") ?? e; const pb = p.getBoundingClientRect(); return { text: e.textContent.trim(), whole: p.textContent.trim(), box: [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)], pH: Math.round(pb.height), fontPx: parseFloat(getComputedStyle(e).fontSize), ox: document.documentElement.scrollWidth > innerWidth, clipped: p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1 }; }, sel);
const axe = async () => { if (!axeSrc) return null; await page.evaluate(axeSrc); return page.evaluate(async () => (await window.axe.run(document, { resultTypes: ["violations"] })).violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length }))); };
out.screen0 = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
// the map: open the head when it is folded, then 「이동 규칙 더 보기」
const headToggle = page.locator("[data-map-head-fold-toggle]").first(); if (await headToggle.count() && await headToggle.isVisible()) { await headToggle.click().catch(() => {}); await sleep(400); }
const rules = page.locator("details.map-route-rules-more > summary, .map-screen details summary").filter({ hasText: /이동 규칙/ }).first();
if (await rules.count()) { await rules.click().catch(() => {}); await sleep(500); out.map = await note("[data-map-axis-stat-note] [data-part1-stat-examples]"); out.mapAxe = await axe(); await page.screenshot({ path: outFile.replace(/\.json$/, "_map.png") }); }
// to the first event: the bar's or the board's way into the place's event
for (let i = 0; i < 16 && (await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"))) !== "EVENT"; i += 1) {
  const here = page.locator("button[data-map-node-id].current:not(:disabled)").first();
  const next = page.locator("button[data-map-node-id].reachable:not(.current):not(:disabled)").first();
  const named = page.getByRole("button", { name: /이곳 사건 열기|사건 열기|이동 확정|이동하기|들어가기/ }).first();
  const screenNow = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
  if (screenNow === "SAFEHOUSE") { const leave = page.getByRole("button", { name: /지도|출발|나서|떠나|작전/ }).first(); if (await leave.count()) await leave.click({ timeout: 1500 }).catch(() => {}); await sleep(1100); continue; }
  if (await named.count() && await named.isVisible().catch(() => false)) await named.click({ timeout: 1500 }).catch(() => {});
  else if (i % 2 === 0 && await here.count()) await here.click({ timeout: 1500 }).catch(() => {});
  else if (await next.count()) await next.click({ timeout: 1500 }).catch(() => {});
  await sleep(1100);
}
out.screen1 = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
const fold = page.locator("[data-hud-fold-toggle]").first();
if (await fold.count()) { out.hudFolded = await page.evaluate(() => Math.round(document.querySelector(".hud-container").getBoundingClientRect().height)); await fold.click(); await sleep(400); out.hud = await note("[data-hud-axis-note] [data-part1-stat-examples]"); out.hudOpen = await page.evaluate(() => Math.round(document.querySelector(".hud-container").getBoundingClientRect().height)); out.hudAxe = await axe(); await page.screenshot({ path: outFile.replace(/\.json$/, "_hud.png") }); }
fs.writeFileSync(outFile, JSON.stringify(out, null, 1)); console.log(JSON.stringify(out));
await browser.close();
