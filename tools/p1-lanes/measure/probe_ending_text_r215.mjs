// r215 (C): the ending screen's state-dependent sentences (the receipt rows 「살아남은 관계」·「다음 파트로 넘기는 질문」) for an ending save, optionally with stats / flags / completed events replaced.
// Usage: node probe_ending_text_r215.mjs <url> <endingSave.json> <outDir> <tag> [patch={"stats":{},"flags":{},"dropEvents":[]}] [w=375] [h=812]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveFile, outDir, tag, patchArg = "{}", w = "375", h = "812"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1";
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8")); const patch = JSON.parse(patchArg);
Object.assign(raw.state.stats, patch.stats ?? {}); Object.assign(raw.state.flags, patch.flags ?? {});
if (patch.dropEvents) raw.state.completedEvents = raw.state.completedEvents.filter((e) => !patch.dropEvents.some((d) => e.includes(d)));
if (patch.addEvents) raw.state.completedEvents = [...new Set([...raw.state.completedEvents, ...patch.addEvents])];
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript((v) => { if (!sessionStorage.getItem("__seeded")) { sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-survival-save-v1", v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, JSON.stringify(raw));
const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
for (let i = 0; i < 60; i += 1) { if (await page.locator('[data-testid="part1-new-game-from-ending"]').count()) break; const sk = page.getByRole("button", { name: /건너뛰기|후일담 전체 보기/ }).first(); if (await sk.count()) await sk.click().catch(() => {}); await sleep(700); }
await page.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; })); await sleep(500);
const info = await page.evaluate(() => {
  const text = (document.querySelector(".result-layout") ?? document.body).innerText.replace(/\s+/g, " ");
  const pick = (label, len) => { const i = text.indexOf(label); return i < 0 ? null : text.slice(i, i + len); };
  return { title: document.querySelector(".result-intro h1, .result-intro h2")?.innerText ?? null, relation: pick("살아남은 관계", 260), carry: pick("다음 파트로 넘기는 질문", 280), human: pick("남은 인적 비용", 160), docH: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth - innerWidth };
});
await page.screenshot({ path: path.join(outDir, `ending_text_${tag}_${w}.png`), fullPage: true });
const res = { tag, patch, info, errors }; fs.writeFileSync(path.join(outDir, `ending_text_${tag}.json`), JSON.stringify(res, null, 1));
console.log(JSON.stringify(res));
await browser.close();
