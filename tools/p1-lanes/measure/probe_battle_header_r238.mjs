// r238: the battle header of one fight at a phone size: height of each header child, the first-screen cards and where the second card ends (DEV).
//   node probe_battle_header_r238.mjs <devUrl> <saveFile> <outJson> <table> <sourceEventId> [w=320] [h=640] [exp=css-file]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, outJson, table, srcEvent, w = "320", h = "640", expFile] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1";
const raw = JSON.parse(fs.readFileSync(saveFile, "utf8"));
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: JSON.stringify(raw) });
const page = await ctx.newPage();
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
const dlg = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await dlg.count()) { try { await dlg.click({ timeout: 2000 }); } catch {} await sleep(600); }
await page.evaluate(([t, e]) => window.__part1EventRunner.startBattle(t, { sourceEventId: e }), [table, srcEvent]); await sleep(2200);
const boss = page.locator(".encounter-boss-card"); if (await boss.count()) { await boss.click().catch(() => {}); await sleep(400); }
const measure = () => page.evaluate(() => { const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top + scrollY), h: Math.round(b.height) }; };
  const head = document.querySelector(".encounter-header"); const kids = head ? [...head.querySelectorAll("div > *")].map((e) => ({ cls: e.className || e.tagName, h: Math.round(e.getBoundingClientRect().height), t: (e.textContent || "").trim().slice(0, 44) })) : [];
  const cards = [...document.querySelectorAll(".bp-card")].map((c) => c.getBoundingClientRect()); return { H, header: rc(head), kids, cardsH: cards.map((c) => Math.round(c.height)), c2b: cards[1] ? Math.round(cards[1].bottom + scrollY) : null, fully: cards.filter((c) => c.bottom + scrollY <= H).length, first: document.querySelector(".encounter-screen")?.getAttribute("data-first-note") }; });
const out = { base: await measure() };
if (expFile) { await page.evaluate((css) => { const t = document.createElement("style"); t.id = "__exp"; t.textContent = css; document.head.appendChild(t); }, fs.readFileSync(expFile, "utf8")); await sleep(300); out.exp = await measure(); }
fs.writeFileSync(outJson, JSON.stringify(out, null, 1)); console.log(JSON.stringify(out));
await browser.close();
