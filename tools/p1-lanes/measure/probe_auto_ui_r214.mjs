// r214: N5 (boss first-round reason line), N2 (auto panel gone when the settlement shows), N3 line wording. DEV only (window.__part1EventRunner).
// Usage: node probe_auto_ui_r214.mjs <devUrl> <saveFile> <outDir> <table> [w=375] [h=812] [statsJson={}] [boss=1]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs"; import path from "node:path";
const [url, saveFile, outDir, table, w = "375", h = "812", stats = "{}", boss = "0"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8")); const st = raw.state ?? raw; Object.assign(st.stats, JSON.parse(stats));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript((v) => { if (!sessionStorage.getItem("s")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("s", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, JSON.stringify(raw));
const page = await ctx.newPage();
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
const d = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await d.count()) await d.click().catch(() => {}); await sleep(500);
await page.evaluate((t) => window.__part1EventRunner.startBattle(t, {}), table); await sleep(2200);
const bc = page.locator(".encounter-boss-card"); if (await bc.count()) { await bc.click().catch(() => {}); await sleep(500); }
const snap = (tag) => page.evaluate((tag) => { const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { text: e.innerText.replace(/\s+/g, " ").trim(), y: Math.round(b.y + scrollY), h: Math.round(b.height), fs: getComputedStyle(e).fontSize }; }; const t = document.querySelector("[data-part1-auto-run]"); return { tag, why: r("[data-part1-auto-why]"), auto: t ? { disabled: t.disabled, state: t.getAttribute("data-part1-auto-run"), title: t.title.slice(0, 80) } : null, panel: r("[data-part1-auto-panel]"), skip: Boolean(document.querySelector("[data-part1-auto-skip]")), settle: Boolean(document.querySelector(".encounter-settlement")), firstCardTop: Math.round(document.querySelector(".bp-card")?.getBoundingClientRect().top + scrollY) }; }, tag);
const out = [];
out.push(await snap("start")); await page.screenshot({ path: path.join(outDir, `ui_${table}_${w}_1start.png`) });
if (boss === "1") { const c = page.locator(".bp-card:not([disabled])").first(); await c.click().catch(() => {}); await sleep(1800); out.push(await snap("after_first_round")); await page.screenshot({ path: path.join(outDir, `ui_${table}_${w}_2afterfirst.png`) }); }
const tg = page.locator("[data-part1-auto-run]"); if (await tg.count() && !(await tg.isDisabled())) { await tg.click(); await sleep(1500); out.push(await snap("auto_running")); await page.screenshot({ path: path.join(outDir, `ui_${table}_${w}_3running.png`) }); }
let settleShot = false; const t0 = Date.now();
while (Date.now() - t0 < 120000) { const s = await snap("poll"); if (s.settle && !settleShot) { settleShot = true; out.push({ ...s, tag: "settlement_shown" }); await page.screenshot({ path: path.join(outDir, `ui_${table}_${w}_4settle.png`) }); break; } if (!s.panel && !s.settle && s.auto && s.auto.state === "off") { const sn = await snap("stopped"); out.push(sn); await page.screenshot({ path: path.join(outDir, `ui_${table}_${w}_4stopped.png`) }); break; } if (s.panel && /멈춤/.test(s.panel.text) ) { out.push({ ...s, tag: "stopped_note" }); await page.screenshot({ path: path.join(outDir, `ui_${table}_${w}_4stopped.png`) }); break; } await sleep(250); }
fs.writeFileSync(path.join(outDir, `ui_${table}_${w}.json`), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 0).slice(0, 2500));
await browser.close();
