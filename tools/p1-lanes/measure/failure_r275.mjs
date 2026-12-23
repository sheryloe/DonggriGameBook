// r275: opens records that ended in a real run (deaths_r275.mjs keeps them) on the failure screen: photos, characters in the first window, overflow, targets under 44px, the numbers in the cause sentence, keyboard.
// Usage: node failure_r275.mjs <url> <outDir> <label=save.json>...
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, outDir, ...saves] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ headless: true });
const rows = [];
for (const entry of saves) for (const [w, h] of [[320, 640], [360, 740], [390, 844], [1280, 800]]) for (const font of ["normal", "large"]) {
  const [label, file] = entry.split("="); const raw = fs.readFileSync(file, "utf8");
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" }); const page = await ctx.newPage(); const errors = [];
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); }); page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
  await page.addInitScript(({ raw, font }) => {
    localStorage.setItem("donggri-part1-survival-save-v1", raw); localStorage.setItem("donggri-part1-run-started-v1", "1790000000000"); localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 0, sfx: 0, voice: 0 }));
    localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: font, browserTts: false, screenShake: true, highContrast: false, autoAdvance: false, narrationVoice: false }));
  }, { raw, font });
  await page.goto(url, { waitUntil: "domcontentloaded" }); await page.waitForTimeout(1800);
  const go = page.getByRole("button", { name: /작전 계속/ }).first(); if (await go.count()) { await go.click(); await page.waitForTimeout(900); }
  const measure = () => page.evaluate(() => {
    const root = document.querySelector(".failure-screen"); if (!root) return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") };
    let first = 0; const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { const t = (n.nodeValue ?? "").replace(/\s+/g, ""); if (!t || !n.parentElement?.checkVisibility?.()) continue; const r = document.createRange(); r.selectNodeContents(n); for (const b of r.getClientRects()) if (b.width > 1 && b.top < innerHeight && b.bottom > 0) { first += t.length; break; } }
    const small = [...document.querySelectorAll("button, summary, a[href]")].filter((e) => e.checkVisibility() && !e.classList.contains("skip-link")).map((e) => ({ t: e.innerText.slice(0, 20), r: e.getBoundingClientRect() })).filter((x) => x.r.width > 0 && x.r.height < 43.5).map((x) => `${x.t} ${Math.round(x.r.height)}`);
    const btn = [...root.querySelectorAll("button")].filter((e) => e.checkVisibility())[0]?.getBoundingClientRect();
    return { first, all: root.innerText.replace(/\s+/g, "").length, overflow: document.documentElement.scrollWidth - innerWidth, small, cause: root.querySelector("[data-testid=failure-exact-cause]")?.innerText, best: root.querySelector("[data-failure-best]")?.innerText.replace(/\s+/g, " "), firstButton: btn ? [Math.round(btn.top), Math.round(btn.bottom)] : null, gaugeInFold: [...root.querySelectorAll(".failure-readouts strong")].map((e) => e.textContent).join("/") };
  });
  const row = { label, w, font, ...(await measure()) };
  await page.screenshot({ path: path.join(outDir, `${label}_${w}_${font}.png`) }); await page.screenshot({ path: path.join(outDir, `${label}_${w}_${font}_full.png`), fullPage: true });
  const ack = page.getByRole("button", { name: "손실 내용을 확인했습니다" });
  if (await ack.count()) { await ack.focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(400); }
  row.focusAfterAck = await page.evaluate(() => document.activeElement?.innerText?.slice(0, 30));
  await page.locator('[data-result-fold="failure-detail"] summary').click().catch(() => {}); await page.waitForTimeout(300);
  const open = await measure(); row.openOverflow = open.overflow; row.openSmall = open.small;
  await page.screenshot({ path: path.join(outDir, `${label}_${w}_${font}_open_full.png`), fullPage: true });
  await page.keyboard.press("Shift+Tab"); await page.locator(".failure-actions button").first().press("Enter").catch(() => {}); await page.waitForTimeout(900);
  row.afterRestart = await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id")); row.errors = errors;
  rows.push(row); console.log(JSON.stringify(row)); await ctx.close();
}
await browser.close(); fs.writeFileSync(path.join(outDir, "failure.json"), JSON.stringify(rows, null, 1));
