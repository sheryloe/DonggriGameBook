// Reaches the first event at the given width and reports the HUD height and which status chips are cut (scrollWidth > clientWidth).
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
const base = process.argv[2] ?? "http://localhost:5173/", w = Number(process.argv[3] ?? 1280), h = Number(process.argv[4] ?? 800);
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.goto(base, { waitUntil: "networkidle" });
const clickText = async (t, wait = 1000, tries = 40) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
await clickText("기록 재생", 1500); await clickText("건너뛰기", 1500, 30); await clickText("기록선에 진입"); await clickText("알겠습니다"); await clickText("작전 지역 진입", 3500);
const out = await page.evaluate(() => { const hud = document.querySelector(".hud-container"); const r = hud?.getBoundingClientRect(); const chips = [...document.querySelectorAll(".hud-container .hud-actions > .status-chip")].map((c) => ({ text: c.textContent.trim().slice(0, 18), w: Math.round(c.getBoundingClientRect().width), cut: c.scrollWidth > c.clientWidth + 1 })); return { hudH: Math.round(r?.height ?? 0), hudTop: Math.round(r?.top ?? 0), chips }; });
console.log(JSON.stringify({ w, ...out }));
await browser.close();
