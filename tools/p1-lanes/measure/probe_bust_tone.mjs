// Bust (dialogue avatar) vs event-screen background tone. DEV server (window.__part1Store / __part1EventRunner).
// Usage: node probe_bust_tone.mjs <url> <width> <height> <outJson> [extraCss]
//   extraCss e.g. ".scene-speaker-bust{filter:saturate(.8)}" is injected before measuring so a candidate filter can be tried without editing files.
// For each event: the event background as rendered (all content hidden, so the dimming gradient is included) and every dialogue avatar
// (48px circle, inner 70% sampled). Reports mean L*, chroma, a*, b*, HSV saturation; delta = avatar - background.
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base = "http://localhost:5173/", w = "1280", h = "800", outJson = "F:/temp/bust_tone.json", extraCss = ""] = process.argv.slice(2);
const W = Number(w), H = Number(h);
const EVENTS = [["CH01", "EV_CH01_EXTRACTION_PREP"], ["CH01", "EV_CH01_ARCHIVE_DECISION"], ["CH02", "EV_CH02_BLACKMARKET"], ["CH02", "EV_CH02_PIER_BARGAIN"], ["CH03", "EV_CH03_POWER_ROUTING"], ["CH03", "EV_CH03_EXTRACTION"], ["CH04", "EV_CH04_COLD_ALLOC"], ["CH05", "EV_CH05_DATA_ACCESS"], ["CH05", "EV_CH05_EXTRACTION"]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
await page.goto(base, { waitUntil: "networkidle" });
const clickText = async (t, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
await clickText("기록 재생", 1500); await clickText("건너뛰기", 1500, 30); await clickText("기록선에 진입"); await clickText("알겠습니다"); await clickText("작전 지역 진입", 3500);
if (extraCss) await page.addStyleTag({ content: extraCss });

// Stats of a PNG buffer inside the page (canvas). circle=true samples the inner 70% of the square only.
const stats = (buf, inner) => page.evaluate(async ({ b64, inner }) => {
  const img = new Image(); img.src = "data:image/png;base64," + b64; await img.decode();
  const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d"); g.drawImage(img, 0, 0);
  const m = inner ? Math.round(img.width * 0.15) : 0;
  const d = g.getImageData(m, m, img.width - 2 * m, img.height - 2 * m).data;
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  let L = 0, A = 0, B = 0, S = 0, n = 0;
  for (let i = 0; i < d.length; i += 4) {
    const r = lin(d[i]), gg = lin(d[i + 1]), bb = lin(d[i + 2]);
    const X = (0.4124564 * r + 0.3575761 * gg + 0.1804375 * bb) / 0.95047, Y = 0.2126729 * r + 0.7151522 * gg + 0.072175 * bb, Z = (0.0193339 * r + 0.119192 * gg + 0.9503041 * bb) / 1.08883;
    const fx = f(X), fy = f(Y), fz = f(Z);
    L += 116 * fy - 16; A += 500 * (fx - fy); B += 200 * (fy - fz);
    const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); S += mx ? (mx - mn) / mx : 0; n += 1;
  }
  return { L: +(L / n).toFixed(1), a: +(A / n).toFixed(1), b: +(B / n).toFixed(1), chroma: +Math.hypot(A / n, B / n).toFixed(1), sat: +(S / n).toFixed(3) };
}, { b64: buf.toString("base64"), inner });

const out = [];
for (const [chapter, eventId] of EVENTS) {
  await page.evaluate(async (c) => { await window.__part1EventRunner.enterChapter(c); }, chapter); await sleep(500);
  await page.evaluate(({ c, id }) => window.__part1Store.setState({ currentChapterId: c, flags: {}, completedEvents: [], currentEventId: id, currentScreenId: "EVENT" }), { c: chapter, id: eventId });
  await sleep(2600);
  const speakers = await page.evaluate(() => [...document.querySelectorAll(".scene-speaker-avatar, .ch01-active-speaker > img")].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; }).map((el, k) => { el.setAttribute("data-probe-avatar", String(k)); return { id: (el.closest("[data-speaker-id]")?.getAttribute("data-speaker-id") ?? "active:" + el.getAttribute("alt")), src: el.querySelector("img")?.getAttribute("src") ?? el.getAttribute("src") }; }));
  const seen = new Map();
  const avatars = page.locator("[data-probe-avatar]");
  for (let i = 0; i < speakers.length; i++) {
    if (seen.has(speakers[i].id)) continue;
    let buf;
    try { await avatars.nth(i).scrollIntoViewIfNeeded({ timeout: 3000 }); await sleep(200); buf = await avatars.nth(i).screenshot({ timeout: 4000 }); }
    catch (e) { console.log(`skip ${eventId} avatar ${i} ${speakers[i].id}: ${String(e.message).slice(0, 90)}`); continue; }
    seen.set(speakers[i].id, { ...speakers[i], ...(await stats(buf, true)) });
  }
  // Background as rendered: hide everything inside the screen container, keep its own background.
  await page.evaluate(() => { document.querySelectorAll(".event-screen > *").forEach((el) => { el.dataset.vis = el.style.visibility; el.style.visibility = "hidden"; }); window.scrollTo(0, 0); });
  const bgBuf = await page.screenshot();
  const bgStats = await stats(bgBuf, false);
  await page.evaluate(() => { document.querySelectorAll(".event-screen > *").forEach((el) => { el.style.visibility = el.dataset.vis ?? ""; }); });
  for (const [id, s] of seen) {
    out.push({ chapter, event: eventId, speaker: id, bust: { L: s.L, a: s.a, b: s.b, chroma: s.chroma, sat: s.sat }, bg: bgStats,
      dL: +(s.L - bgStats.L).toFixed(1), dChroma: +(s.chroma - bgStats.chroma).toFixed(1), dSat: +(s.sat - bgStats.sat).toFixed(3), dAB: +Math.hypot(s.a - bgStats.a, s.b - bgStats.b).toFixed(1) });
  }
}
const mean = (k) => +(out.reduce((s, r) => s + Math.abs(r[k]), 0) / out.length).toFixed(2);
const summary = { w: W, extraCss, rows: out.length, meanAbsdL: mean("dL"), meanAbsdChroma: mean("dChroma"), meanAbsdSat: mean("dSat"), meanDAB: mean("dAB") };
fs.writeFileSync(outJson, JSON.stringify({ summary, out }, null, 1));
console.log(JSON.stringify(summary));
for (const r of out) console.log(`${r.chapter} ${r.speaker.padEnd(18)} bustL=${r.bust.L} C=${r.bust.chroma} S=${r.bust.sat} | bgL=${r.bg.L} C=${r.bg.chroma} S=${r.bg.sat} | dL=${r.dL} dC=${r.dChroma} dAB=${r.dAB}`);
await browser.close();
