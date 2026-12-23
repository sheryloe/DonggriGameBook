// r275: plays a new game by real presses from the title to the first fight and measures each first screen: visible characters, overflow, controls under 44px,
//   how often the required goal is named on the first map, whether the place to go is inside the window, and the numbers on every folded battle card.
// Usage: node first15_r275.mjs <url> <outDir> [sizes=320,390,1280] [fonts=normal,large] [seed=7]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const [url, outDir, ...rest] = process.argv.slice(2);
const opt = Object.fromEntries(rest.map((entry) => entry.split("=")));
const sizes = (opt.sizes ?? "320,390,1280").split(",").map(Number);
const fonts = (opt.fonts ?? "normal,large").split(",");
const seed = Number(opt.seed ?? 7);
fs.mkdirSync(outDir, { recursive: true });

export const PROBE = `(() => {
  const W = innerWidth, H = innerHeight;
  const shown = (el) => { for (let e = el; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === "none" || s.visibility === "hidden" || Number(s.opacity) === 0) return false; if (e.tagName === "DETAILS" && !e.open && !e.querySelector(":scope > summary")?.contains(el)) return false; } return true; };
  const clippedSr = (el) => { for (let e = el; e; e = e.parentElement) { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); if (r.width <= 2 && r.height <= 2 && s.overflow !== "visible") return true; } return false; };
  let first = 0, all = 0, text = ""; const range = document.createRange();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.nodeValue.replace(/\\s+/g, ""); if (!t || !n.parentElement || /^(SCRIPT|STYLE)$/.test(n.parentElement.tagName)) continue;
    if (!shown(n.parentElement) || clippedSr(n.parentElement)) continue;
    range.selectNodeContents(n); const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0); if (!rects.length) continue;
    all += t.length;
    const inside = rects.filter((r) => r.top < H && r.bottom > 0 && r.left < W && r.right > 0).length;
    first += Math.round(t.length * inside / rects.length);
    if (inside) text += n.nodeValue.replace(/\\s+/g, " ") + "|";
  }
  const root = document.scrollingElement;
  const small = [...document.querySelectorAll("button, summary, a[href], input")].filter((el) => shown(el) && !clippedSr(el) && el.getClientRects().length).map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ el, r }) => r.width > 1 && (r.height < 43.5 || r.width < 43.5) && !(el.tagName === "INPUT" && el.closest("label"))).map(({ el, r }) => (el.innerText || el.className).replace(/\\s+/g, " ").slice(0, 26) + " " + Math.round(r.width) + "x" + Math.round(r.height));
  const targets = [...document.querySelectorAll("button[data-map-node-id].reachable:not(.current):not(:disabled)")].map((el) => { const r = el.getBoundingClientRect(); return { name: el.querySelector(".map-node-name")?.innerText, top: Math.round(r.top), bottom: Math.round(r.bottom), whole: r.top >= 0 && r.bottom <= H }; });
  // The key hint [N] is not a number to compare; the digits of the folded card are the rest of its drawn text.
  const cards = [...document.querySelectorAll(".encounter-buttons .bp-card")].map((el) => { const r = el.getBoundingClientRect(); const line = el.innerText.replace(/\\[\\d+\\]/g, "").replace(/\\s+/g, " ").trim(); return { line, numbers: (line.match(/\\d+(?:\\.\\d+)?/g) ?? []).length, top: Math.round(r.top), bottom: Math.round(r.bottom), whole: r.top >= 0 && r.bottom <= H, nameSeen: (() => { const q = el.querySelector(".bp-card-name")?.getBoundingClientRect(); return !!q && q.bottom <= H; })() }; });
  return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), first, all, overflow: root.scrollWidth - W, pageH: root.scrollHeight, scrollY: Math.round(scrollY), small, goalWords: (text.match(/필수 목표/g) ?? []).length, targets, cards, text };
})()`;

const browser = await chromium.launch({ headless: true });
const rows = [];
for (const w of sizes) for (const font of fonts) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w > 1000 ? 800 : w === 320 ? 640 : w === 360 ? 740 : 844 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 200)); });
  page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
  await page.addInitScript(({ font, seed }) => {
    let a = seed >>> 0;
    Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    if (localStorage.getItem("part1-audio-mix-v1")) return;
    localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: font, browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false }));
  }, { font, seed });
  const row = { w, font, snaps: {} };
  const snap = async (tag) => { row.snaps[tag] = await page.evaluate(PROBE); await page.screenshot({ path: path.join(outDir, `${tag}_${w}_${font}.png`) }); };
  const screenId = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null);
  try {
    await page.goto(url, { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: "기록 재생" }).click({ timeout: 60000 });
    await page.waitForTimeout(600);
    await page.locator(".prologue-sequence__skip").click();
    await page.waitForTimeout(500);
    await page.locator(".prologue-sequence__enter").click();
    await page.waitForTimeout(1600);
    for (let step = 0; step < 40; step += 1) {
      const id = await screenId();
      if (id === "BATTLE") {
        await page.waitForSelector(".bp-card", { timeout: 15000 });
        await page.waitForTimeout(2200);
        await snap("battle");
        await page.screenshot({ path: path.join(outDir, `battle_full_${w}_${font}.png`), fullPage: true });
        await page.evaluate(() => [...document.querySelectorAll(".bp-card")].find((e) => !e.disabled)?.click());
        await page.waitForTimeout(1500);
        await snap("battle2");
        break;
      }
      if (id === "BRIEFING") {
        if (!row.snaps.briefing) await snap("briefing");
        await page.evaluate(() => { const b = [...document.querySelectorAll(".part1-app main button")].filter((e) => !e.disabled && e.offsetParent); (b.find((e) => /primary-action/.test(e.className)) ?? b.at(-1))?.click(); });
      } else if (id === "EVENT") {
        const eventId = await page.evaluate(() => document.querySelector(".event-screen")?.getAttribute("data-event-id"));
        const key = eventId === "EV_CH01_BRIEFING" ? "event1" : `ev_${eventId}`;
        if (key === "event1" && !row.snaps.event1_read) await snap("event1_read");
        const skip = page.locator(".event-reveal-skip").first();
        if ((await skip.count()) && (await skip.isVisible().catch(() => false))) { await skip.click().catch(() => undefined); await page.waitForTimeout(700); }
        if (key === "event1" && !row.snaps.event1_choose) { await snap("event1_choose"); await page.screenshot({ path: path.join(outDir, `event1_full_${w}_${font}.png`), fullPage: true }); }
        await page.evaluate(() => { const open = [...document.querySelectorAll(".choice-card")].filter((e) => !e.disabled && !e.classList.contains("is-unavailable")); const pick = open.find((e) => e.querySelector(".choice-fight-tag")) ?? open[0]; if (pick) pick.click(); else document.querySelector(".event-side button:not(:disabled)")?.click(); });
      } else if (id === "CHAPTER_MAP") {
        await page.waitForTimeout(900);
        if (!row.snaps.map1) {
          await snap("map1");
          await page.screenshot({ path: path.join(outDir, `map1_full_${w}_${font}.png`), fullPage: true });
          const toggle = page.locator('[data-map-head-fold-toggle="true"]');
          if (await toggle.count()) { await toggle.click(); await page.waitForTimeout(400); await snap("map1_open"); await toggle.click(); await page.waitForTimeout(300); }
        }
        await page.evaluate(() => { const t = document.querySelector('button[data-map-node-id][data-travel-target="true"]:not(:disabled):not(.current)') ?? document.querySelector("button[data-map-node-id].reachable:not(.current):not(:disabled)") ?? document.querySelector("[data-map-open-current]"); t?.click(); });
      }
      await page.waitForTimeout(1300);
    }
  } catch (error) {
    row.error = String(error.message).slice(0, 240);
    await page.screenshot({ path: path.join(outDir, `ERR_${w}_${font}.png`) }).catch(() => undefined);
  }
  row.console = errors;
  rows.push(row);
  console.log(w, font, Object.entries(row.snaps).map(([tag, s]) => `${tag}:${s.first}/${s.all}${s.overflow > 0 ? ` OVER${s.overflow}` : ""}${s.small.length ? ` small${s.small.length}` : ""}`).join("  "), row.error ?? "", errors.length ? `ERR${errors.length} ${errors[0]}` : "");
  const map = row.snaps.map1; if (map) console.log("   map goal words", map.goalWords, "targets", JSON.stringify(map.targets));
  for (const tag of ["battle", "battle2"]) if (row.snaps[tag]) console.log(`   ${tag} card numbers`, row.snaps[tag].cards.map((c) => c.numbers).join(","), "whole", row.snaps[tag].cards.filter((c) => c.whole).length, "named", row.snaps[tag].cards.filter((c) => c.nameSeen).length);
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(outDir, "first15.json"), JSON.stringify(rows, null, 1));
