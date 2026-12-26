// r295: boxes of the HUD, the place strip, the battle head row, the settlement button and the prologue cards at many widths and both text sizes, so a style change can be shown to leave normal text alone.
// Usage: node rects_r295.mjs <url> <out.json>   then   node rects_r295.mjs diff <a.json> <b.json>
import fs from "node:fs";
const [url, out, other] = process.argv.slice(2);
if (url === "diff") {
  const a = JSON.parse(fs.readFileSync(out, "utf8")), b = JSON.parse(fs.readFileSync(other, "utf8")); let n = 0, same = 0;
  for (const k of Object.keys(b)) { const x = a[k] ?? {}, y = b[k], d = Object.keys({ ...x, ...y }).filter((q) => JSON.stringify(x[q]) !== JSON.stringify(y[q])); if (!d.length) { same += 1; continue; } n += 1; console.log(k, d.slice(0, 6).map((q) => `${q}: ${JSON.stringify(x[q])} -> ${JSON.stringify(y[q])}`).join(" | ")); }
  console.log(`same ${same}, different ${n}`); process.exit(0);
}
const { chromium } = await import("playwright"); const { MUTE, readSave, resume, screenOf, seed, SETTINGS, stepOnce, wait } = await import("./walk_r295.mjs");
const T = "F:/temp/eval-pair-r290/r290tmp/plain/trail/", SEEN = { "donggri-part1-onboarding-v1": "seen", "donggri-part1-choice-coach-v1": "seen", "donggri-part1-battle-note-v1": "-1" };
const trail = (n) => ({ ...SEEN, ...readSave(`${T}${n}.save.json`) });
const STATES = {
  title: [SEEN, (p) => p.locator(".prologue-sequence__play").waitFor({ timeout: 30000 })],
  beat: [SEEN, async (p) => { await p.locator(".prologue-sequence__play").click({ timeout: 30000 }); await wait(1500); await p.locator(".prologue-sequence__pause").click({ timeout: 5000 }); }],
  mission: [SEEN, async (p) => { await p.locator(".prologue-sequence__play").click({ timeout: 30000 }); await p.locator(".prologue-sequence__skip").click({ timeout: 30000 }); await p.locator(".prologue-sequence__enter").waitFor({ timeout: 30000 }); }],
  bag: [trail("0151_CHAPTER_MAP_CH04"), async (p) => { await resume(p); await wait(1200); await p.getByRole("button", { name: /보관함/ }).first().click(); }], info: [trail("0151_CHAPTER_MAP_CH04"), async (p) => { await resume(p); await wait(1200); await p.getByRole("button", { name: /내 정보/ }).first().click(); }],
  map: [trail("0086_CHAPTER_MAP_CH02"), resume], map5: [trail("0206_CHAPTER_MAP_CH05"), resume], event: [trail("0007_EVENT_CH01"), resume], battle: [trail("0023_BATTLE_CH01"), resume], safehouse: [trail("0197_SAFEHOUSE_CH05"), resume],
  result: [trail("0058_EVENT_CH01"), async (p) => { await resume(p); for (let k = 0; k < 20; k += 1) { await wait(900); if ((await screenOf(p)) === "RESULT") return; await stepOnce(p); } }],
};
const SEL = ".hud-container, .hud-actions > *, .hud-status-group, .audio-mixer-toggle, .part1-atmosphere-readout, .encounter-buttons-head, .encounter-buttons-head button, .result-cta-row, .result-cta-row button, .prologue-sequence__header, .prologue-sequence__beat-content > *, .modal-header, .modal-header > *, .hud-stat-card, .hud-mini-stats > *, .bp-card, .bp-card-num, .prologue-sequence__ready > *, .prologue-sequence__mission-scroll > *, .prologue-sequence__controls > *";
const read = (sel) => { const o = { page: [document.documentElement.scrollWidth, document.documentElement.scrollHeight > innerHeight + 1] }; const c = {}; for (const e of document.querySelectorAll(sel)) { const r = e.getBoundingClientRect(); if (!r.width) continue; const k = (e.className?.toString?.() || e.tagName).split(" ")[0]; c[k] = (c[k] ?? 0) + 1; o[`${k}#${c[k]}`] = [r.x, r.y + scrollY, r.width, r.height].map((v) => Math.round(v)); } return o; };
const browser = await chromium.launch({ args: ["--mute-audio"] }), rows = {};
for (const [name, [entries, go]] of Object.entries(STATES)) for (const large of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" }); await seed(ctx, { ...SETTINGS, ...MUTE, ...entries }); const page = await ctx.newPage(); await page.goto(url, { waitUntil: "domcontentloaded" });
  await go(page).catch((e) => console.log(name, e.message.split("\n")[0])); await wait(2500); if (large) await page.evaluate(() => document.documentElement.setAttribute("data-font-scale", "large"));
  for (const w of [320, 344, 360, 375, 390, 412, 430, 480, 540, 640, 768, 1024, 1101, 1150, 1200, 1280, 1366, 1440, 1920]) { await page.setViewportSize({ width: w, height: w < 700 ? 844 : 800 }); await wait(250); rows[`${name}_${w}_${large ? "large" : "normal"}`] = await page.evaluate(read, SEL); }
  await ctx.close();
}
fs.writeFileSync(out, JSON.stringify(rows, null, 0)); console.log(Object.keys(rows).length, "rows"); await browser.close();
