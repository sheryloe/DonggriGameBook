// r204 measurement (read-only): per screen, the CSS paint facts r203 changed (radius values, pill radius, backdrop-filter, blurred shadows, border colors)
// plus a text-contrast scan (computed text color over the resolved background; ancestors with a background-image/gradient are flagged "bgImg" and not counted as failures).
// Walks title -> prologue skip -> briefing -> first events/map/battle with a plain strategy, scanning each new data-screen-id once, then opens 내 정보/설정/오디오 and /service-info.html.
// Usage: node probe_paint_contrast_r204.mjs <url> <w> <h> <out.json> [saveFile] [maxSteps=70]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, w = "375", h = "812", outFile = "paint_r204.json", saveFile = "", maxSteps = "70"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const scanFn = () => {
  const cv = document.createElement("canvas"); cv.width = cv.height = 1; const cx = cv.getContext("2d", { willReadFrequently: true });
  const norm = (c) => { try { cx.clearRect(0, 0, 1, 1); cx.fillStyle = "#000"; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; } catch { return [0, 0, 0, 0]; } };
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, bot) => { const a = top[3] + bot[3] * (1 - top[3]); if (a <= 0) return [0, 0, 0, 0]; return [0, 1, 2].map((i) => (top[i] * top[3] + bot[i] * bot[3] * (1 - top[3])) / a).concat([a]); };
  const vis = (el, cs, r) => r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none" && parseFloat(cs.opacity) > 0.05;
  const radii = {}; let pill = 0, backdrop = 0, blurShadow = 0, filterBlur = 0; const borderCols = {}; const pillEx = [];
  for (const el of document.body.querySelectorAll("*")) {
    if (el.closest("script, style, noscript, svg")) continue;
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); if (!vis(el, cs, r)) continue;
    const tl = parseFloat(cs.borderTopLeftRadius) || 0; const isPct = /%/.test(cs.borderTopLeftRadius);
    if (tl > 0) {
      const k = cs.borderTopLeftRadius; radii[k] = (radii[k] || 0) + 1;
      if ((isPct && tl >= 50) || (!isPct && tl >= Math.min(r.width, r.height) / 2 - 0.5 && tl >= 12)) { pill++; if (pillEx.length < 6) pillEx.push({ cls: (typeof el.className === "string" ? el.className : "").split(/\s+/).slice(0, 2).join("."), r: k, w: Math.round(r.width), h: Math.round(r.height) }); }
    }
    if (cs.backdropFilter && cs.backdropFilter !== "none") backdrop++;
    if (cs.filter && /blur/.test(cs.filter)) filterBlur++;
    if (cs.boxShadow && cs.boxShadow !== "none") { const m = cs.boxShadow.match(/(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s+(\d+(?:\.\d+)?)px/g) || []; if (m.some((s) => parseFloat(s.split(/\s+/)[2]) > 0)) blurShadow++; }
    if (parseFloat(cs.borderTopWidth) > 0 && cs.borderTopStyle !== "none") borderCols[cs.borderTopColor] = (borderCols[cs.borderTopColor] || 0) + 1;
  }
  let texts = 0, fail = 0, failBg = 0, bgImg = 0; const worst = []; let minFs = 99;
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = walker.nextNode())) {
    const t = n.nodeValue.trim(); if (!t) continue; const el = n.parentElement; if (!el || el.closest("script, style, noscript")) continue;
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); if (!vis(el, cs, r)) continue;
    texts++; const fs = parseFloat(cs.fontSize); minFs = Math.min(minFs, fs);
    let fg = norm(cs.color); let bg = [0, 0, 0, 0]; let img = false;
    for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const s = getComputedStyle(e); if (s.backgroundImage && s.backgroundImage !== "none") img = true; const c = norm(s.backgroundColor); bg = over(bg, c); if (bg[3] >= 0.99) break; }
    if (bg[3] < 0.99) { const b = norm(getComputedStyle(document.body).backgroundColor); bg = over(bg, [b[0], b[1], b[2], 1]); }
    fg = over(fg, bg); const L1 = lum(fg), L2 = lum(bg); const cr = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const large = fs >= 24 || (fs >= 18.66 && parseInt(cs.fontWeight, 10) >= 700); const need = large ? 3 : 4.5;
    if (img) bgImg++;
    if (cr < need) { if (img) failBg++; else { fail++; if (worst.length < 8) worst.push({ cr: Math.round(cr * 100) / 100, fs, t: t.slice(0, 22), cls: (typeof el.className === "string" ? el.className : "").split(/\s+/)[0] || el.tagName.toLowerCase() }); } }
  }
  return { texts, fail, failBgImage: failBg, textsOverImage: bgImg, minFs, worst: worst.sort((a, b) => a.cr - b.cr), radii, pill, pillEx, backdrop, filterBlur, blurShadow, borderColors: Object.keys(borderCols).length, borderColorTop: Object.entries(borderCols).sort((a, b) => b[1] - a[1]).slice(0, 6), overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth };
};
const results = [];
const rec = async (page, name) => { const r = await page.evaluate(scanFn); results.push({ name, ...r }); console.log(name.padEnd(26), "texts", r.texts, "fail", r.fail, "(img", r.failBgImage + ")", "minFs", r.minFs, "pill", r.pill, "backdrop", r.backdrop, "blurShadow", r.blurShadow, "radii", Object.keys(r.radii).join("|"), "borderCols", r.borderColors); };
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
const page = await ctx.newPage();
await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { if (v) { localStorage.setItem(k, v); } sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: saveFile ? fs.readFileSync(saveFile, "utf8") : null });
await page.goto(base, { waitUntil: "networkidle" }); await sleep(2500);
await rec(page, "title");
const clickText = async (t, wait = 900, tries = 2) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(400); } return false; };
const seen = new Set(["title"]);
const sid = () => page.evaluate(() => { const a = document.querySelector(".part1-app"); return a?.getAttribute("data-screen-id") ?? "NONE"; });
if (saveFile) { await clickText(/작전 계속|이어/, 2500, 6); }
else { await clickText("기록 재생", 1500, 6); await clickText("건너뛰기", 1500, 30); await clickText("기록선에 진입", 1500, 6); await clickText("알겠습니다", 800, 2); }
for (let i = 0; i < Number(maxSteps); i++) {
  const s = await sid(); if (!seen.has(s)) { seen.add(s); await sleep(1200); await rec(page, s); }
  if (await clickText("작전 지역 진입", 1500, 1)) continue;
  let done = false;
  for (const t of ["건너뛰기", "바로 넘김", "다음", "계속", "지도", "이동", "작전 계속"]) { if (await clickText(t, 900, 1)) { done = true; break; } }
  if (done) continue;
  const c = page.locator("[class*=choice] button:visible, .battle-cards button:visible, [class*=battle] [class*=card] button:visible").first();
  if (await c.count()) { await c.click({ timeout: 2000 }).catch(() => {}); await sleep(1100); continue; }
  const nodes = page.locator(".map-canvas .map-node button:visible, .map-node:visible").first();
  if (await nodes.count()) { await nodes.click({ timeout: 2000 }).catch(() => {}); await sleep(1100); continue; }
  await sleep(800);
}
for (const [label, name] of [["내 정보", "modal-stats"], ["보관함", "modal-inventory"], ["설정", "modal-settings"], ["오디오", "modal-audio"]]) {
  const b = page.getByRole("button", { name: new RegExp(label) }).first();
  if (await b.count()) { await b.click({ timeout: 2000 }).catch(() => {}); await sleep(700); await rec(page, name); await page.keyboard.press("Escape").catch(() => {}); await sleep(300); const x = page.getByRole("button", { name: /닫기/ }).first(); if (await x.count()) await x.click().catch(() => {}); await sleep(300); }
}
await page.goto(new URL("service-info.html", base).toString(), { waitUntil: "networkidle" }); await sleep(600); await rec(page, "service-info");
fs.writeFileSync(outFile, JSON.stringify({ base, w, h, screens: [...seen], results }, null, 1));
await browser.close();
