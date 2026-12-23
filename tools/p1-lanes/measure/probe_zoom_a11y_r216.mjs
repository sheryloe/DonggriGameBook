// r216 (E): 200% browser zoom (viewport = w/2 x h/2 CSS px at device scale 2, the same layout a 200% zoom gives) and the large-font setting, on the main screens:
// horizontal overflow, elements whose box leaves the viewport on the right, text clipped by an overflow:hidden ancestor, and DOM accessibility checks (axe is not installed; these are the checks that matter here:
// unnamed buttons/links/inputs, images without alt, landmarks, heading order, duplicate ids).
// Usage: node probe_zoom_a11y_r216.mjs <url> <saveDir> <w> <h> <out.json> [zoom=2] [large=0]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import { openPage, sleep } from "./_c16.mjs";
const [url, saveDir, W, H, outFile, zoom = "2", large = "0"] = process.argv.slice(2);
const z = Number(zoom); const w = Math.round(Number(W) / z), h = Math.round(Number(H) / z);
const settings = { textSpeed: "instant", fontScale: large === "1" ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: true };
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const scan = () => page_scan();
const page_scan = () => null;
const layoutScan = (page) => page.evaluate(() => {
  const vw = document.documentElement.clientWidth; const out = { vw, scrollW: document.documentElement.scrollWidth, overflowX: document.documentElement.scrollWidth - vw, offRight: [], clipped: [] };
  for (const el of document.body.querySelectorAll("*")) {
    if (el.closest("script,style,noscript,svg,.sr-only")) continue;
    { const d = el.closest("details:not([open])"); if (d && !(el.tagName === "SUMMARY" && el.parentElement === d)) continue; }
    const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
    if (r.width < 2 || r.height < 2 || cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) < 0.05) continue;
    let hasOwnText = false; for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim()) hasOwnText = true;
    const inScroller = (() => { for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const c = getComputedStyle(e); if ((c.overflowX === "auto" || c.overflowX === "scroll") && e.scrollWidth > e.clientWidth) return true; } return false; })();
    if (r.right > vw + 1 && !inScroller && (hasOwnText || /^(button|a|img|input|select)$/i.test(el.tagName))) out.offRight.push(`${el.tagName.toLowerCase()}.${String(el.className).split(/\s+/)[0]} "${(el.innerText || "").replace(/\s+/g, " ").slice(0, 24)}" right=${Math.round(r.right)}`);
    if (hasOwnText) {
      for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) {
        const c = getComputedStyle(e); if (c.overflow === "visible" && c.overflowX === "visible" && c.overflowY === "visible") continue;
        if (c.overflowX === "auto" || c.overflowX === "scroll" || c.overflowY === "auto" || c.overflowY === "scroll") break;
        const er = e.getBoundingClientRect(); if (er.width < 2) break;
        if (r.right > er.right + 2 || r.left < er.left - 2 || (c.overflowY !== "visible" && (r.bottom > er.bottom + 2 && er.height > 0))) { out.clipped.push(`${el.tagName.toLowerCase()}.${String(el.className).split(/\s+/)[0]} "${(el.innerText || "").replace(/\s+/g, " ").slice(0, 24)}" in ${e.tagName.toLowerCase()}.${String(e.className).split(/\s+/)[0]}`); }
        break;
      }
    }
  }
  out.offRight = out.offRight.slice(0, 8); out.clipped = [...new Set(out.clipped)].slice(0, 8); return out;
});
const a11yScan = (page) => page.evaluate(() => {
  const name = (el) => (el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") && [...el.getAttribute("aria-labelledby").split(" ")].map((i) => document.getElementById(i)?.innerText || "").join(" ") || el.innerText || el.getAttribute("title") || el.getAttribute("alt") || el.value || "").replace(/\s+/g, " ").trim();
  const vis = (el) => { const d = el.closest("details:not([open])"); if (d && !(el.tagName === "SUMMARY" && el.parentElement === d)) return false; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.display !== "none" && cs.visibility !== "hidden"; };
  const unnamed = [...document.querySelectorAll("button, a[href], [role=button], input:not([type=hidden]), select, textarea")].filter(vis).filter((el) => { if (el.labels && el.labels.length && [...el.labels].some((l) => (l.innerText || "").trim())) return false; return !name(el); }).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).split(/\s+/)[0]}`);
  const imgNoAlt = [...document.querySelectorAll("img")].filter(vis).filter((el) => !el.hasAttribute("alt")).map((el) => el.getAttribute("src")?.slice(-30));
  const heads = [...document.querySelectorAll("h1,h2,h3,h4,h5,h6")].filter(vis).map((e) => Number(e.tagName[1]));
  const skips = []; for (let i = 1; i < heads.length; i += 1) if (heads[i] > heads[i - 1] + 1) skips.push(`${heads[i - 1]}->${heads[i]}`);
  const ids = [...document.querySelectorAll("[id]")].map((e) => e.id); const dup = [...new Set(ids.filter((x, i) => ids.indexOf(x) !== i))];
  return { main: document.querySelectorAll("main, [role=main]").length, h1: heads.filter((x) => x === 1).length, headings: heads.join(""), skips, unnamed: unnamed.slice(0, 8), unnamedN: unnamed.length, imgNoAlt: imgNoAlt.slice(0, 5), dupIds: dup.slice(0, 5), landmarks: { nav: document.querySelectorAll("nav,[role=navigation]").length, header: document.querySelectorAll("header,[role=banner]").length, live: document.querySelectorAll("[aria-live],[role=status],[role=alert]").length } };
});
const out = { w, h, zoom: z, large, screens: [] };
const rec = async (name, page, errors) => { const l = await layoutScan(page); const a = await a11yScan(page); out.screens.push({ name, ...l, a11y: a, errors: [...errors] }); console.log(name, `overflowX=${l.overflowX}`, `off=${l.offRight.length}`, `clip=${l.clipped.length}`, `unnamed=${a.unnamedN}`, `skips=${a.skips.join(",")}`); };
const open = async (save) => openPage(browser, url, { w, h, save: save ? `${saveDir}/${save}` : null, settings, dpr: z });
// title
{ const { ctx, page, errors } = await openPage(browser, url, { w, h, save: null, settings, dpr: z }); await rec("title", page, errors); await ctx.close(); }
// per chapter: briefing, event, map, battle (via store), stats, settings, failure
for (const ch of ["CH01", "CH03", "CH05"]) {
  const { ctx, page, errors } = await open(`save_${ch}.json`);
  const ev = { CH01: "EV_CH01_EXTRACTION_PREP", CH03: "EV_CH03_ENTRY", CH05: "EV_CH05_DATA_ACCESS" }[ch];
  await page.evaluate(() => window.__part1Store.getState().setScreen("BRIEFING")); await sleep(1200); await rec(`${ch}-briefing`, page, errors);
  await page.evaluate((e) => { const s = window.__part1Store.getState(); s.setScreen("EVENT"); s.setEvent(e); }, ev); await sleep(1500);
  for (let i = 0; i < 40; i += 1) { if (!(await page.locator(".choice-card.is-locked").count())) break; await sleep(500); } await sleep(300); await rec(`${ch}-event`, page, errors);
  await page.evaluate(() => window.__part1Store.getState().setScreen("CHAPTER_MAP")); await sleep(1500); await rec(`${ch}-map`, page, errors);
  await page.evaluate(() => { const s = window.__part1Store.getState(); if (!s.isStatsOpen) s.toggleStats(); }); await sleep(800); await page.evaluate(() => document.querySelectorAll(".stats-fold").forEach((d) => { d.open = true; })); await sleep(300); await rec(`${ch}-stats`, page, errors);
  await page.evaluate(() => { const s = window.__part1Store.getState(); if (s.isStatsOpen) s.toggleStats(); }); await sleep(300);
  await page.locator("[data-part1-settings-toggle]").first().click().catch(() => {}); await sleep(600); await rec(`${ch}-settings`, page, errors);
  await page.locator("[data-part1-settings-toggle]").first().click().catch(() => {}); await sleep(300);
  if (ch === "CH03") { await page.evaluate(() => { const s = window.__part1Store; s.setState({ stats: { ...s.getState().stats, injury: 100 } }); s.getState().setScreen("FAILURE"); }); await sleep(2000); await rec("failure", page, errors); }
  await ctx.close();
}
// battle: first card of CH01 patrol ambush event save
{ const { ctx, page, errors } = await openPage(browser, url, { w, h, save: "F:/temp/r215/saves/save_CH01_patrol_open.json", settings, dpr: z }); await sleep(800);
  const node = page.locator("button[data-map-node-id].current, button[data-map-node-id]").first();
  await page.evaluate(() => { const s = window.__part1Store.getState(); s.setScreen("BATTLE"); s.setEvent("EV_CH01_PATROL_AMBUSH"); }); await sleep(2200);
  if (await page.locator(".encounter-boss-card").count()) { await page.locator(".encounter-boss-card").click().catch(() => {}); await sleep(600); }
  await rec("battle", page, errors); await ctx.close(); }
// ending
{ const { ctx, page, errors } = await open("save_ENDING.json"); for (let i = 0; i < 40; i += 1) { if (await page.locator('[data-testid="part1-new-game-from-ending"]').count()) break; await sleep(500); } await rec("ending", page, errors); await ctx.close(); }
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await browser.close();
