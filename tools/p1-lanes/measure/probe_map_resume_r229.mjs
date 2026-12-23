// r229 (rubric 25/43): the map as it looks right after 「이어하기」 from a save (r228 evaluation: description and own place both out of the window in 3/3 resumes).
// Per save x width: seed the save, open, press the resume button, and 1.9 s and 4 s after the map shows measure the current place's description (.map-current-description) and own card
// (button[data-map-node-id].current): fully inside the window between the HUD bottom and the 「다음 행동」 bar (or the window bottom), scrollY, whether the sticky bar covers either.
// Usage: node probe_map_resume_r229.mjs <url> <outJson> <saveFile,saveFile,...> [widths=375,360,320,360L]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, outFile, saves, widths = "375,360,320,360L"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SIZES = { "375": [375, 812, 0], "360": [360, 740, 0], "320": [320, 640, 0], "360L": [360, 740, 1] };
const browser = await chromium.launch({ headless: true });
const out = [];
const MEASURE = () => {
  const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); if (b.width < 1 || b.height < 1) return null; return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
  const hud = rc(document.querySelector(".hud-container")); const hudB = hud ? hud.bottom : 0;
  const bar = document.querySelector(".map-mobile-next"); const barShown = !!bar && bar.dataset.mapMobileNext === "shown" && getComputedStyle(bar).display !== "none"; const limit = barShown ? bar.getBoundingClientRect().top : H;
  const d = rc(document.querySelector(".map-current-description")); const cur = rc(document.querySelector("button[data-map-node-id].current"));
  const inWin = (r) => !!r && r.top >= hudB - 0.5 && r.bottom <= limit + 0.5;
  return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), H, w: innerWidth, scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, barTop: Math.round(limit), hudB: Math.round(hudB), desc: d, cur, descIn: inWin(d), curIn: inWin(cur), both: inWin(d) && inWin(cur), curBehindBar: !!cur && cur.bottom > limit && cur.top < H, descBehindBar: !!d && d.bottom > limit && d.top < H, ox: document.documentElement.scrollWidth - innerWidth };
};
for (const wk of widths.split(",")) {
  const [w, h, large] = SIZES[wk];
  for (const saveFile of saves.split(",")) {
    const raw = fs.readFileSync(saveFile, "utf8");
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
    await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: large === 1 ? "large" : "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { k: KEY, v: raw, large });
    await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
    const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); const hadContinue = (await cont.count()) > 0;
    const t0 = Date.now();
    if (hadContinue) await cont.click().catch(() => {});
    // r229: the r228 evaluation measured right after the click (the arrival scroll started ~0.6 s after it and was smooth), so the map is read at several moments after the click.
    const marks = {};
    for (const ms of [500, 800, 1200, 1900, 4000]) { const wait = ms - (Date.now() - t0); if (wait > 0) await sleep(wait); marks[ms] = await page.evaluate(MEASURE); }
    const a = marks[1900]; const b = marks[4000];
    const name = saveFile.replaceAll("\\", "/").split("/").slice(-2).join("/");
    out.push({ wk, save: name, hadContinue, errors: errors.length, marks, at1_9: a, at4: b });
    console.log(JSON.stringify({ wk, save: name, hadContinue, screen: b.screen, both: Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, v.both])), y: Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, v.scrollY])), desc: b.desc, cur: b.cur, barTop: b.barTop, hudB: b.hudB, err: errors.length }));
    await ctx.close();
  }
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
const ok = out.filter((o) => o.at4.screen === "CHAPTER_MAP");
const byMark = Object.fromEntries([500, 800, 1200, 1900, 4000].map((ms) => [ms, `${ok.filter((o) => o.marks[ms].both).length}/${ok.length}`]));
console.log(JSON.stringify({ samples: out.length, onMap: ok.length, bothByMs: byMark, behindBar4s: ok.filter((o) => o.at4.curBehindBar || o.at4.descBehindBar).length, overflowX: ok.filter((o) => o.at4.ox > 0).length }));
await browser.close();
