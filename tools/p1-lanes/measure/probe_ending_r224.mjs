// r224 (rubric 29): the ending screen from a saved ending (`ending_save_<tag>.json`, written by probe_e8_r224.mjs). Waits until the page height holds for 4 s (the coda has been revealed), then reads where the real
// 「다른 선택으로 새 게임」 button (data-testid part1-new-game-from-ending) is, in px and in screens, the folds that are open, the document height, the order of the main blocks. Usage: node probe_ending_r224.mjs <url> <endingSave.json> <w> <h> <outPrefix>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, w, h, outPrefix] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
await ctx.addInitScript((v) => { if (!sessionStorage.getItem("__e")) { sessionStorage.setItem("__e", "1"); localStorage.setItem("donggri-part1-survival-save-v1", v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, fs.readFileSync(saveFile, "utf8"));
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
let last = -1, stable = 0;
for (let k = 0; k < 120 && stable < 8; k += 1) { await sleep(500); const hh = await page.evaluate(() => (document.querySelector('[data-testid="part1-new-game-from-ending"]') ? document.documentElement.scrollHeight : -2)); if (hh === last && hh > 0) stable += 1; else { stable = 0; last = hh; } }
const m = await page.evaluate(() => {
  const H = innerHeight; const y = (e) => (e ? Math.round(e.getBoundingClientRect().top + scrollY) : null);
  const ng = document.querySelector('[data-testid="part1-new-game-from-ending"]');
  const jump = document.querySelector("[data-part1-jump-next]");
  const folds = [...document.querySelectorAll("main details")].map((d) => ({ y: y(d), open: d.open, t: (d.querySelector("summary")?.innerText || "").replace(/\s+/g, " ").slice(0, 30) }));
  const blocks = [...document.querySelectorAll("#part1-main > * > *, #part1-main > *")].map((e) => ({ y: y(e), h: Math.round(e.getBoundingClientRect().height), c: String(e.className).split(" ")[0] || e.tagName, id: e.getAttribute("data-testid") || e.id || "" })).filter((b) => b.h > 30);
  return { H, docH: document.documentElement.scrollHeight, newGameTop: y(ng), newGameBottom: ng ? Math.round(ng.getBoundingClientRect().bottom + scrollY) : null, newGameScreens: ng ? Math.round((ng.getBoundingClientRect().bottom + scrollY) / H * 100) / 100 : null, jumpTop: y(jump), codaTop: y(document.querySelector('[data-testid="part1-ending-coda"]')), closing: y(document.querySelector('[data-testid="part1-ending-closing-scene"]')), nextSection: y(document.getElementById("part1-ending-next")), folds, blocks: blocks.slice(0, 18), ox: document.documentElement.scrollWidth - innerWidth, h1: document.querySelector("h1")?.innerText ?? "" };
});
await page.screenshot({ path: `${outPrefix}_${w}_full.png`, fullPage: true });
fs.writeFileSync(`${outPrefix}_${w}.json`, JSON.stringify({ w, h, url, errors, ...m }, null, 1));
console.log(JSON.stringify({ w, h, h1: m.h1, docH: m.docH, newGameTop: m.newGameTop, newGameBottom: m.newGameBottom, screens: m.newGameScreens, twoScreens: 2 * Number(h), codaTop: m.codaTop, closing: m.closing, nextSection: m.nextSection, ox: m.ox, errors: errors.length }));
await browser.close();
