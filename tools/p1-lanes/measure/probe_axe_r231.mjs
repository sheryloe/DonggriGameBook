// r231 (rubric 48): axe-core + accessibility-tree dump for the screens a real run reaches only rarely or not at all: settings (title), the resume dialog, safehouse, boss intro card, chapter result, ending, the failure screen,
// the deadline-consequence screen, the 「작전 기록 연결 실패」 recovery card (chapter request blocked at boot), an image/sound notice banner. DEV store (window.__part1Store) opens the states; save injection only.
// axe is read from a local copy (default F:/temp/r230/axe-x/package/axe.min.js; nothing installed into the repo). The tree is page.locator("body").ariaSnapshot() written to <outDir>/a11y/<wk>_<name>.yml.
// Usage: node probe_axe_r231.mjs <url> <saveDir> <outDir> [widths=375] [axePath]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, outDir, widths = "375", axePath = "F:/temp/r230/axe-x/package/axe.min.js"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SIZES = { "375": [375, 812, 0], "360": [360, 740, 0], "320": [320, 640, 0], "360L": [360, 740, 1], "1280": [1280, 800, 0] };
const AXE = fs.readFileSync(axePath, "utf8");
fs.mkdirSync(`${outDir}/a11y`, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
async function scan(page, name, wk) {
  if (!(await page.evaluate(() => !!window.axe))) await page.evaluate(AXE);
  const res = await page.evaluate(async () => {
    const r = await window.axe.run(document, { resultTypes: ["violations"], runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } });
    return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, nodes: v.nodes.slice(0, 3).map((n) => ({ target: n.target.join(" > ").slice(0, 140), html: n.html.slice(0, 160), msg: (n.any[0]?.message ?? n.all[0]?.message ?? n.none[0]?.message ?? "").slice(0, 160) })) }));
  });
  const cnt = (imp) => res.filter((v) => v.impact === imp).reduce((a, v) => a + v.n, 0);
  const sid = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? (document.querySelector(".resource-recovery-card") ? "recovery-card" : "none"));
  const row = { wk, screen: name, sid, critical: cnt("critical"), serious: cnt("serious"), moderate: cnt("moderate"), minor: cnt("minor"), ids: res.map((v) => `${v.id}:${v.impact}:${v.n}`), sev: res.filter((v) => v.impact === "critical" || v.impact === "serious"), all: res };
  out.push(row); console.log(JSON.stringify({ wk, screen: name, sid, critical: row.critical, serious: row.serious, moderate: row.moderate, minor: row.minor, ids: row.ids }));
  try { fs.writeFileSync(`${outDir}/a11y/${wk}_${name}.yml`, await page.locator("body").ariaSnapshot()); } catch (e) { console.log("dump-fail", name, String(e.message).slice(0, 80)); }
}
async function open(wk, saveName, opts = {}) {
  const [w, h, large] = SIZES[wk];
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const raw = saveName ? fs.readFileSync(`${saveDir}/${saveName}`, "utf8") : null;
  await ctx.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__a")) { sessionStorage.setItem("__a", "1"); if (v) { localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); } localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false })); } }, { k: KEY, v: raw, large });
  const page = await ctx.newPage();
  if (opts.route) await page.route(opts.route.match, opts.route.handler);
  await page.goto(url, { waitUntil: opts.wait ?? "load", timeout: 45000 }); await sleep(2500);
  if (raw && !opts.noContinue) {
    for (let i = 0; i < 16; i += 1) { const c = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await c.count()) { if (opts.scanResume) await scan(page, "resume-gate", wk); await c.click().catch(() => {}); break; } await sleep(400); }
    await sleep(2500); const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(600); }
  }
  return { ctx, page };
}
const setState = (page, patch) => page.evaluate((p) => window.__part1Store.setState(p), patch);
for (const wk of widths.split(",")) {
  { const { ctx, page } = await open(wk, null); await scan(page, "title", wk);
    const set = page.getByRole("button", { name: /^설정$/ }).first(); if (await set.count()) { await set.click().catch(() => {}); await sleep(700); await scan(page, "settings-title", wk); }
    await ctx.close(); }
  { const { ctx, page } = await open(wk, "save_CH03.json", { scanResume: true });
    await scan(page, "map", wk);
    await setState(page, { currentScreenId: "SAFEHOUSE" }); await sleep(1200); await scan(page, "safehouse", wk);
    await setState(page, { currentScreenId: "CHAPTER_MAP" }); await sleep(600);
    await page.evaluate(() => { const s = window.__part1Store.getState(); s.endBattle?.(); window.__part1EventRunner.startBattle("enc_ch03_boss_garden", {}); }); await sleep(2800); await scan(page, "battle-boss-card", wk);
    { const bc = page.locator("[data-part1-boss-card='true']").first(); if (await bc.count()) { await bc.click().catch(() => {}); await sleep(900); await scan(page, "battle-boss-hand", wk); } }
    await page.evaluate(() => { const s = window.__part1Store.getState(); s.endBattle?.(); window.__part1EventRunner.startBattle("enc_ch03_tower_mid", {}); }); await sleep(2800); await scan(page, "battle-normal", wk);
    await setState(page, { currentScreenId: "DEADLINE_CONSEQUENCE", battleState: null }); await sleep(1200); await scan(page, "deadline-consequence", wk);
    await setState(page, { currentScreenId: "FAILURE", battleState: null }); await sleep(1500); await scan(page, "failure", wk);
    await setState(page, { currentScreenId: "RESULT", battleState: null }); await sleep(3000); await scan(page, "result-chapter", wk);
    await ctx.close(); }
  { const { ctx, page } = await open(wk, "save_CH05.json");
    await setState(page, { currentScreenId: "RESULT", battleState: null }); await sleep(3500); await scan(page, "ending", wk);
    const ng = page.locator('[data-part1-jump-new-game="true"], [data-testid="part1-new-game-from-ending"]').first(); if (await ng.count()) { await ng.click().catch(() => {}); await sleep(900); await scan(page, "ending-new-game-confirm", wk); }
    await ctx.close(); }
  // recovery card: the chapter request fails at boot
  { const isChapterReq = (u) => /ch0?[1-5]|chapter/i.test(u) && /\.(json|js)(\?|$)/i.test(u) && !/\/assets\/(App|index|vendor|react)/i.test(u) && !/\/src\/|node_modules|@vite|@react/.test(u);
    const { ctx, page } = await open(wk, "save_CH03.json", { noContinue: true, wait: "domcontentloaded", route: { match: (u) => isChapterReq(u.toString()), handler: (r) => r.abort("failed") } });
    let card = false; for (let i = 0; i < 40 && !card; i += 1) { card = await page.evaluate(() => !!document.querySelector(".resource-recovery-card")); if (!card) await sleep(500); }
    console.log(JSON.stringify({ wk, recoveryCardShown: card }));
    if (card) await scan(page, "offline-recovery-card", wk);
    await ctx.close(); }
  // image/sound notice banner: images and audio blocked while an event opens
  { const { ctx, page } = await open(wk, "save_CH03.json", { route: { match: (u) => /\.(webp|png|jpe?g|mp3|ogg|m4a|wav)(\?|$)/i.test(u.toString()), handler: (r) => r.abort("failed") } });
    await page.evaluate(() => { const s = window.__part1Store; s.setState({ currentScreenId: "EVENT", currentEventId: "EV_CH03_ENTRY" }); }); await sleep(2500);
    { const skip = page.locator(".event-reveal-skip"); if (await skip.count()) { await skip.first().click({ timeout: 1000 }).catch(() => {}); await sleep(700); } }
    const nb = await page.evaluate(() => [...document.querySelectorAll("[data-part1-resource-kind]")].map((e) => e.getAttribute("data-part1-resource-kind") + ":" + e.getAttribute("data-part1-resource-status")));
    console.log(JSON.stringify({ wk, notices: nb })); await scan(page, "event-with-notice", wk);
    await ctx.close(); }
}
fs.writeFileSync(`${outDir}/axe_r231.json`, JSON.stringify(out, null, 1));
await browser.close();
