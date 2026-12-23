// r222 (rubric 27): HUD at 360 / 375 / 320: height, row count of the status cards, whether the noise 「−N%p」 line and the 오염 gauge show, and the number tokens in the infection chip.
// Usage: node probe_hud_r222.mjs <url> <saveFile> <outJson> [noise=103] [infection=9] [contamination=12]   (DEV build: needs window.__part1Store)
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outJson, noise = "103", infection = "9", contamination = "12"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true });
const out = [];
for (const [w, h, large] of [[375, 812, 0], [360, 740, 0], [320, 640, 0], [360, 740, 1]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { k: KEY, v: fs.readFileSync(saveFile, "utf8"), large });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
  await page.evaluate(({ noise, infection, contamination }) => { const st = window.__part1Store; st.setState({ stats: { ...st.getState().stats, noise: Number(noise), infection: Number(infection), contamination: Number(contamination) } }); st.getState().setScreen("MAP"); }, { noise, infection, contamination });
  await sleep(800);
  const m = await page.evaluate(() => {
    const hud = document.querySelector(".hud-container"); const r = hud?.getBoundingClientRect();
    const cards = [...document.querySelectorAll(".hud-mini-stats > *")].map((e) => { const b = e.getBoundingClientRect(); return { cls: (e.getAttribute("data-hud-explain") || e.className.toString().slice(0, 20)), top: Math.round(b.top), w: Math.round(b.width), text: e.innerText.replace(/\s+/g, " ").trim() }; });
    const tops = new Set(cards.map((c) => c.top));
    const noiseSub = document.querySelector('[data-hud-explain="noise-penalty"]'); const nsr = noiseSub?.getBoundingClientRect();
    const infChip = document.querySelector('button[data-hud-explain="infection"]');
    return { hudH: Math.round(r?.height ?? 0), rows: tops.size, cards, noiseSubShown: Boolean(noiseSub && nsr.width > 0 && getComputedStyle(noiseSub).display !== "none"), noiseSubText: noiseSub?.textContent ?? null, infChipText: infChip?.innerText.replace(/\s+/g, " ").trim(), infNumberTokens: (infChip?.innerText.match(/\d+/g) ?? []).length, gauge: Boolean(document.querySelector('[data-hud-gauge="contamination"]')), overflowX: document.documentElement.scrollWidth - innerWidth };
  });
  await page.screenshot({ path: outJson.replace(/\.json$/, `_${w}${large ? "L" : ""}.png`), clip: { x: 0, y: 0, width: w, height: Math.min(h, 260) } });
  out.push({ w, large, noise, infection, contamination, ...m });
  console.log(JSON.stringify({ w, large, hudH: m.hudH, rows: m.rows, noiseSubShown: m.noiseSubShown, infChipText: m.infChipText, infNumberTokens: m.infNumberTokens, overflowX: m.overflowX }));
  await ctx.close();
}
fs.writeFileSync(outJson, JSON.stringify(out, null, 1));
await browser.close();
