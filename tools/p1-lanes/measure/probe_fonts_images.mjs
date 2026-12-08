// Rescore probe: per screen (map, event, battle, result, stats window) — smallest rendered font size, text elements under 4.5:1 contrast (approximate: colour against the
// nearest opaque ancestor background, images ignored), images shown larger than their natural size, 1024x1024 art stretched to a wide box, and the stats window rule block position.
// Loads save_CH03.json of a driver run, resumes, then plays up to <steps> actions with a plain strategy. Usage: node probe_fonts_images.mjs <save.json> <w> <h> <url> <outJson> [steps=60]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [file, w, h, base, outJson, steps = "60"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) }, deviceScaleFactor: 1 })).newPage();
await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); } }, { k: KEY, v: fs.readFileSync(file, "utf8") });
await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
const SCAN = () => page.evaluate(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && parseFloat(s.opacity) > 0.05; };
  const parse = (c) => { const m = /rgba?\(([^)]+)\)/.exec(c); if (!m) return null; const p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] === undefined ? 1 : p[3] }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const bgOf = (el) => { let e = el; let acc = null; const layers = []; while (e) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { layers.push(c); if (c.a >= 0.98) break; } e = e.parentElement; } let base = { r: 5, g: 7, b: 8 }; for (const c of layers.reverse()) base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) }; return base; };
  const texts = []; const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let n;
  while ((n = walker.nextNode())) { const t = n.nodeValue.trim(); if (!t) continue; const el = n.parentElement; if (!el || el.closest(".sr-only, script, style") || !vis(el)) continue; const cs = getComputedStyle(el); const fg = parse(cs.color); if (!fg) continue; const bg = bgOf(el); const fgm = { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a) }; const l1 = lum(fgm), l2 = lum(bg); const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); texts.push({ t: t.slice(0, 24), fs: parseFloat(cs.fontSize), ratio: +ratio.toFixed(2), cls: (el.className?.toString() ?? "").split(" ")[0] }); }
  const imgs = [...document.querySelectorAll("img")].filter(vis).map((i) => { const r = i.getBoundingClientRect(); return { src: (i.currentSrc || i.src).split("/").pop(), nat: [i.naturalWidth, i.naturalHeight], shown: [Math.round(r.width), Math.round(r.height)] }; });
  const bgs = [...document.querySelectorAll("*")].map((e) => { const b = getComputedStyle(e).backgroundImage; const m = /url\("?([^")]+)"?\)/.exec(b || ""); if (!m || !vis(e)) return null; const r = e.getBoundingClientRect(); return { src: m[1].split("/").pop(), shown: [Math.round(r.width), Math.round(r.height)] }; }).filter(Boolean);
  return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), minFs: Math.min(...texts.map((x) => x.fs)), small12: texts.filter((x) => x.fs < 12).length, nTexts: texts.length, low: texts.filter((x) => x.ratio < 4.5).length, lowSample: texts.filter((x) => x.ratio < 4.5).slice(0, 5), smallSample: texts.filter((x) => x.fs < 12).slice(0, 5), imgs, bgs };
});
const out = { per: {}, up: [], square: [] };
const record = async (tag) => {
  const s = await SCAN(); const key = s.screen + (tag ?? "");
  const prev = out.per[key]; if (!prev || s.nTexts > prev.nTexts) out.per[key] = { ...s, imgs: undefined, bgs: undefined };
  for (const i of s.imgs) { if (i.shown[0] > i.nat[0] + 1 || i.shown[1] > i.nat[1] + 1) out.up.push({ screen: s.screen, ...i }); if (i.nat[0] === i.nat[1] && i.shown[0] !== i.shown[1] && i.nat[0] > 0 && Math.abs(i.shown[0] / i.shown[1] - 1) > 0.15) out.square.push({ screen: s.screen, ...i }); }
  out.bgSrcs = out.bgSrcs ?? {}; for (const b of s.bgs) out.bgSrcs[b.src] = b.shown;
};
for (let i = 0; i < Number(steps); i++) {
  const s = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
  await record();
  const dlg = page.locator('[role="dialog"] button').first();
  const resume = page.getByRole("button", { name: /작전 계속/ }).first();
  if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(400); continue; }
  if (await resume.count()) { await resume.click().catch(() => {}); await sleep(1200); continue; }
  if (s === "BATTLE") { const c = page.locator(".bp-card:not([disabled])").first(); if (await c.count()) await c.click().catch(() => {}); else { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click().catch(() => {}); } await sleep(500); }
  else if (s === "EVENT") { const c = page.locator(".choice-card.is-available").first(); if (await c.count()) await c.click().catch(() => {}); else { const o = page.locator('[data-testid="outcome-progression-control"]:not([disabled])').first(); if (await o.count()) await o.click().catch(() => {}); } await sleep(800); }
  else { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click().catch(() => {}); else { const n = page.locator("button[data-map-node-id].reachable:not([disabled])").first(); if (await n.count()) await n.click().catch(() => {}); } await sleep(900); }
  if (i === 6) {
    const open = page.getByRole("button", { name: /내 정보/ }).first();
    if (await open.count()) { await open.click().catch(() => {}); await sleep(700); out.stats = await page.evaluate(() => { const el = document.querySelector("[data-stat-rules]"); const modal = document.querySelector("#stats-title")?.closest("section"); if (!el || !modal) return null; const sc = modal.scrollTop; const r = el.getBoundingClientRect(), m = modal.getBoundingClientRect(); return { blockTopInModal: Math.round(r.top - m.top + sc), blockBottomInModal: Math.round(r.bottom - m.top + sc), modalClientH: modal.clientHeight, modalScrollH: modal.scrollHeight, viewportH: innerHeight, visibleWithoutScroll: r.bottom <= m.bottom && r.top >= m.top }; }); await record("+stats"); await page.keyboard.press("Escape"); await sleep(400); const close = page.getByRole("button", { name: /닫기/ }).first(); if (await close.count()) await close.click().catch(() => {}); await sleep(300); }
  }
}
fs.writeFileSync(outJson, JSON.stringify(out, null, 1));
const sum = Object.fromEntries(Object.entries(out.per).map(([k, v]) => [k, { minFs: v.minFs, small12: v.small12, low: v.low, n: v.nTexts }]));
console.log(JSON.stringify({ w, sum, stats: out.stats, upN: out.up.length, upSample: out.up.slice(0, 5), squareN: out.square.length, squareSample: out.square.slice(0, 4), bgSrcs: out.bgSrcs && Object.keys(out.bgSrcs).length }));
await browser.close();
