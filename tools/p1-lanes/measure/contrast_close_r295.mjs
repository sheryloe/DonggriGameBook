// r295: the exact contrast of a few named texts: the text itself is made transparent, its box is photographed at 3x and every pixel behind it is compared with the text colour (worst, median).
// Usage: node contrast_close_r295.mjs <url> <out.json> [WxH] [spot,spot]
import fs from "node:fs";
import { chromium } from "playwright";
import { MUTE, readSave, resume, screenOf, seed, SETTINGS, stepOnce, wait } from "./walk_r295.mjs";
const [url, out, size = "390x844", pick] = process.argv.slice(2), [W, H] = size.split("x").map(Number), T = "F:/temp/eval-pair-r290/r290tmp/plain/trail/", rows = [], browser = await chromium.launch();
const SPOTS = [["title", null, "h1"], ["map", `${T}0086_CHAPTER_MAP_CH02`, ".map-node-deadline-warning, .receipt-toggle, .hud-mini-label"], ["outcome", `${T}0007_EVENT_CH01`, ".eyebrow, .receipt-toggle, .event-title"], ["result", `${T}0058_EVENT_CH01`, "h1, .eyebrow"], ["ending", `${T}0215_RESULT_CH05`, "h1, .eyebrow, small"], ["bag", `${T}0151_CHAPTER_MAP_CH04`, "[role=dialog] button"], ["failure", "F:/temp/p1-r275/impl/deaths1/failure_injury_save_CH04_s2_390_normal", "main span, main small, .part1-atmosphere-readout > *"], ["event", `${T}0007_EVENT_CH01`, ".choice-chip em"], ["event5", `${T}0207_EVENT_CH05`, ".choice-chip em"], ["map5", `${T}0206_CHAPTER_MAP_CH05`, ".map-cost-chip, .hud-noise-scale, .map-do-next__go"], ["battle", `${T}0023_BATTLE_CH01`, ".encounter-pressure strong span, .bp-card-num, .bp-card-costs, .receipt-toggle"], ["safehouse", `${T}0197_SAFEHOUSE_CH05`, ".hud-noise-scale, .eyebrow, .receipt-toggle, button.primary-action"], ["deadline", "F:/temp/p1-r255/fix/campaign-375/trail/0019_CHAPTER_MAP_CH01", "main span, main small, main .eyebrow"], ["info", `${T}0151_CHAPTER_MAP_CH04`, '[role="dialog"] span, [role="dialog"] small, [role="dialog"] p']];
for (const [name, file, selector] of SPOTS) {
  if (pick && !pick.split(",").includes(name)) continue;
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, reducedMotion: "reduce" }); await seed(ctx, { ...SETTINGS, ...MUTE, "donggri-part1-onboarding-v1": "seen", "donggri-part1-choice-coach-v1": "seen", ...(file ? readSave(`${file}.save.json`) : {}) });
  const page = await ctx.newPage(); await page.goto(url); if (file) await resume(page); else await page.locator(".prologue-sequence__play").waitFor(); await wait(1500);
  if (name === "outcome") for (let k = 0; k < 14; k += 1) { const st = await stepOnce(page); await wait(900); if (/choice-card/.test(st.did ?? "")) break; }
  if (name === "result") for (let k = 0; k < 20 && (await screenOf(page)) !== "RESULT"; k += 1) { await stepOnce(page); await wait(900); }
  if (name === "bag") { await page.getByRole("button", { name: /보관함/ }).first().click(); await wait(900); }
  if (name === "deadline") for (let k = 0; k < 20 && (await screenOf(page)) !== "DEADLINE_CONSEQUENCE"; k += 1) { await stepOnce(page); await wait(900); }
  if (name === "info") { await page.getByRole("button", { name: /내 정보/ }).first().click(); await wait(900); }
  await page.locator(".event-reveal-skip").first().click({ timeout: 1500 }).catch(() => {}); await wait(2500);
  const all = page.locator(selector), n = Math.min(await all.count(), 60);
  for (let i = 0; i < n; i += 1) {
    const l = all.nth(i); if (!(await l.isVisible().catch(() => false))) continue; await l.scrollIntoViewIfNeeded().catch(() => {});
    const t = await l.evaluate((e) => { const own = [...e.childNodes].some((x) => x.nodeType === 3 && x.textContent.trim()); const s = getComputedStyle(e); let op = 1; for (let x = e; x; x = x.parentElement) op *= Number(getComputedStyle(x).opacity); return own ? { text: e.innerText.slice(0, 30), color: s.color, op, size: s.fontSize } : null; }); if (!t || t.op < .1) continue;
    await l.evaluate((e) => { e.__c = e.getAttribute("style"); e.style.setProperty("color", "transparent", "important"); e.style.setProperty("text-shadow", "none", "important"); e.querySelectorAll("*").forEach((x) => x.style.setProperty("visibility", "hidden", "important")); });
    const png = await l.screenshot().catch(() => null); await l.evaluate((e) => { if (e.__c === null) e.removeAttribute("style"); else e.setAttribute("style", e.__c); e.querySelectorAll("*").forEach((x) => x.style.removeProperty("visibility")); }); if (!png) continue;
    const r = await page.evaluate(async ({ src, color, op }) => { const img = new Image(); img.src = src; await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const x = c.getContext("2d"); x.fillStyle = color; x.fillRect(0, 0, 1, 1); const f = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data, L = (p) => { const g = (v) => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * g(p[0]) + .7152 * g(p[1]) + .0722 * g(p[2]); }; const o = []; for (let i = 0; i < d.length; i += 4) { const b = [d[i], d[i + 1], d[i + 2]], t = b.map((v, k) => f[k] * op + v * (1 - op)), l1 = L(t), l2 = L(b); o.push((Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05)); } o.sort((a, b) => a - b); return { worst5: o[Math.floor(o.length * .05)], median: o[o.length >> 1] }; }, { src: `data:image/png;base64,${png.toString("base64")}`, color: t.color, op: t.op });
    rows.push({ name, ...t, worst5: +r.worst5.toFixed(2), median: +r.median.toFixed(2) });
  }
  await ctx.close();
}
fs.writeFileSync(out, JSON.stringify(rows, null, 1)); for (const r of rows.filter((x) => x.median < 5.2 || x.worst5 < 4.5)) console.log(JSON.stringify(r)); console.log(`${rows.length} texts, median under 4.5: ${rows.filter((r) => r.median < 4.5).length}`); await browser.close();
