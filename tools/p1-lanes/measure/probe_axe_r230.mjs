// r230 (rubric 48): axe-core scan of title, briefing, map, event, battle, chapter result, ending and the settings panel (default rule set; wcag2a/wcag2aa/wcag21aa/wcag22aa + best-practice).
// axe is read from a local copy (F:/temp/r230/axe-x/package/axe.min.js, npm pack of axe-core, nothing installed into the repo). Reports violations by impact with the selectors.
// Usage: node probe_axe_r230.mjs <url> <saveDir> <outJson> [widths=375] [axePath]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, outFile, widths = "375", axePath = "F:/temp/r230/axe-x/package/axe.min.js"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SIZES = { "375": [375, 812, 0], "360": [360, 740, 0], "320": [320, 640, 0], "360L": [360, 740, 1], "1280": [1280, 800, 0] };
const AXE = fs.readFileSync(axePath, "utf8");
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
async function scan(page, name, wk) {
  await page.evaluate(AXE);
  const res = await page.evaluate(async () => {
    const r = await window.axe.run(document, { resultTypes: ["violations", "incomplete"], runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } });
    const pick = (v) => ({ id: v.id, impact: v.impact, help: v.help, n: v.nodes.length, nodes: v.nodes.slice(0, 4).map((n) => ({ target: n.target.join(" > ").slice(0, 140), html: n.html.slice(0, 160), msg: (n.any[0]?.message ?? n.all[0]?.message ?? n.none[0]?.message ?? "").slice(0, 160), data: n.any[0]?.data ?? null })) });
    return { violations: r.violations.map(pick), incomplete: r.incomplete.map((v) => ({ id: v.id, n: v.nodes.length })) };
  });
  const sev = res.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
  const sid = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? (document.querySelector("main") ? "main" : "none"));
  const row = { wk, screen: name, sid, critical: res.violations.filter((v) => v.impact === "critical").reduce((a, v) => a + v.n, 0), serious: res.violations.filter((v) => v.impact === "serious").reduce((a, v) => a + v.n, 0), moderate: res.violations.filter((v) => v.impact === "moderate").reduce((a, v) => a + v.n, 0), minor: res.violations.filter((v) => v.impact === "minor").reduce((a, v) => a + v.n, 0), ids: res.violations.map((v) => `${v.id}:${v.impact}:${v.n}`), sev, all: res.violations, incomplete: res.incomplete };
  out.push(row); console.log(JSON.stringify({ wk, screen: name, sid, critical: row.critical, serious: row.serious, moderate: row.moderate, minor: row.minor, ids: row.ids }));
}
async function open(wk, saveName, opts = {}) {
  const [w, h, large] = SIZES[wk];
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const raw = saveName ? fs.readFileSync(`${saveDir}/${saveName}`, "utf8") : null;
  await ctx.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__a")) { sessionStorage.setItem("__a", "1"); if (v) { localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); } localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false })); } }, { k: KEY, v: raw, large });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "load", timeout: 45000 }); await sleep(2500);
  if (raw) { for (let i = 0; i < 16; i += 1) { const c = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await c.count()) { await c.click().catch(() => {}); break; } await sleep(400); } await sleep(2500); const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); } }
  return { ctx, page };
}
for (const wk of widths.split(",")) {
  { const { ctx, page } = await open(wk, null); await scan(page, "title", wk); await ctx.close(); }
  { const { ctx, page } = await open(wk, "save_CH03.json");
    await scan(page, "map", wk);
    // settings panel
    const set = page.getByRole("button", { name: /^설정$/ }).first(); if (await set.count()) { await set.click().catch(() => {}); await sleep(700); await scan(page, "settings", wk); await page.keyboard.press("Escape"); await sleep(400); }
    await page.evaluate(() => { const s = window.__part1Store; s.setState({ currentScreenId: "BRIEFING" }); }); await sleep(1200); await scan(page, "briefing", wk);
    await page.evaluate(() => { const s = window.__part1Store; s.setState({ currentScreenId: "EVENT", currentEventId: "EV_CH03_ENTRY" }); }); await sleep(900);
    { const skip = page.locator(".event-reveal-skip"); if (await skip.count()) { await skip.first().click({ timeout: 1000 }).catch(() => {}); await sleep(700); } } await scan(page, "event", wk);
    { const tg = page.locator("[data-hud-fold-toggle]"); if (await tg.count()) { await tg.first().click().catch(() => {}); await sleep(400); await scan(page, "event-hud-open", wk); await tg.first().click().catch(() => {}); await sleep(300); } }
    await page.evaluate(() => { const s = window.__part1Store.getState(); s.endBattle?.(); window.__part1EventRunner.startBattle("enc_ch03_tower_mid", {}); }); await sleep(2600); await scan(page, "battle", wk);
    await page.evaluate(() => { const s = window.__part1Store.getState(); s.endBattle?.(); window.__part1Store.setState({ currentScreenId: "RESULT", battleState: null }); }); await sleep(2500); await scan(page, "result-chapter", wk);
    await ctx.close(); }
  { const { ctx, page } = await open(wk, "save_CH05.json");
    await page.evaluate(() => { window.__part1Store.setState({ currentScreenId: "RESULT", battleState: null }); }); await sleep(3000); await scan(page, "ending", wk);
    await ctx.close(); }
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await browser.close();
