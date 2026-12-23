// r275: the settlement of a lost boss fight with auto-advance on: it moves on by itself, stays while 「자세한 수치」 is open, and its button works by keyboard.
// Usage: node lost_settlement_r275.mjs <url> <outDir> <boss save.json> [seed=15]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, outDir, file, seedArg] = process.argv.slice(2); const seed = Number(seedArg ?? 15);
fs.mkdirSync(outDir, { recursive: true }); const raw = fs.readFileSync(file, "utf8");
const browser = await chromium.launch({ headless: true }); let bad = 0;
const say = (name, ok, extra = "") => { if (!ok) bad += 1; console.log(`${ok ? "ok  " : "FAIL"} ${name} ${extra}`); };
for (const [w, h, font] of [[320, 640, "normal"], [360, 740, "normal"], [390, 844, "normal"], [1280, 800, "normal"]]) for (const mode of ["auto", "open"]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" }); const page = await ctx.newPage(); const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); }); page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(({ raw, seed, font }) => {
    let a = seed * 7919; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    if (localStorage.getItem("part1-audio-mix-v1")) return;
    localStorage.setItem("donggri-part1-survival-save-v1", raw); localStorage.setItem("donggri-part1-run-started-v1", "1790000000000"); localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: font, browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false }));
  }, { raw, seed, font });
  await page.goto(url, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(2500);
  const lost = page.locator('[data-part1-encounter-settlement="lost"]');
  for (let i = 0; i < 40 && !(await lost.count()); i += 1) {
    await page.evaluate(() => {
      const vis = (e) => e && e.getClientRects().length > 0 && !e.disabled; const go = [...document.querySelectorAll("button")].filter(vis).find((b) => /작전 계속/.test(b.innerText)); if (go) return go.click();
      const boss = document.querySelector('[data-part1-boss-card="true"]'); if (boss) return boss.click();
      const num = (t, k) => [...t.matchAll(new RegExp(`${k} \\+(\\d+)`, "g"))].reduce((m, x) => Math.max(m, Number(x[1])), 0);
      const cards = [...document.querySelectorAll(".bp-card")].filter(vis).map((c) => { const t = document.getElementById(c.getAttribute("aria-describedby").split(" ")[0])?.textContent ?? ""; return { c, v: Number(/치명 (\d+)%/.exec(t)?.[1] ?? 0) * (100 - Number(/성공 (\d+)%/.exec(c.innerText)?.[1] ?? 50)) - num(t, "부상") * 20 }; }).sort((x, y) => y.v - x.v); cards[0]?.c.click();
    }); await page.waitForTimeout(620);
  }
  const at = Date.now(); if (!(await lost.count())) { say(`${w} ${mode}`, false, "no lost settlement with this seed"); await ctx.close(); continue; }
  if (mode === "auto") {
    const m = await page.evaluate(() => ({ over: document.documentElement.scrollWidth - innerWidth, small: [...document.querySelectorAll("[data-part1-encounter-settlement] button, [data-part1-encounter-settlement] summary")].map((e) => Math.round(e.getBoundingClientRect().height)), focus: document.activeElement?.innerText, chars: document.querySelector("[data-part1-encounter-settlement]").innerText.replace(/\s+/g, "").length }));
    say(`${w} drawn`, m.over <= 0 && m.small.every((v) => v >= 44) && m.focus === "다음으로", JSON.stringify(m)); await page.screenshot({ path: path.join(outDir, `lost_${w}.png`) });
    await lost.waitFor({ state: "detached", timeout: 15000 }).catch(() => {}); say(`${w} moves on by itself`, (await lost.count()) === 0, `${((Date.now() - at) / 1000).toFixed(1)}s`);
  } else {
    await page.locator("[data-part1-settlement-fold] summary").focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(400); await page.screenshot({ path: path.join(outDir, `lost_open_${w}.png`) });
    await page.waitForTimeout(11000); say(`${w} stays while the numbers are open`, (await lost.count()) === 1);
    await page.locator("[data-part1-settlement-next]").press("Enter"); await page.waitForTimeout(1200); say(`${w} button by keyboard`, (await lost.count()) === 0, await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id")));
  }
  say(`${w} ${mode} errors`, errors.length === 0, errors[0] ?? ""); await ctx.close();
}
await browser.close(); console.log(bad ? `lost_settlement_r275 FAIL ${bad}` : "lost_settlement_r275 PASS"); process.exit(bad ? 1 : 0);
