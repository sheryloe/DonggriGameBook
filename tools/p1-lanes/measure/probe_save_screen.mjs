// Loads a driver save snapshot, clicks through the resume dialog, waits for the text reveal and prints block heights of the current screen. Usage: node probe_save_screen.mjs <save.json> <w> <h> <shotBase> [url]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [file, w, h, shot, base = "http://localhost:5173/"] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5], process.argv[6]];
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await page.addInitScript(({ k, v }) => localStorage.setItem(k, v), { k: "donggri-part1-survival-save-v1", v: fs.readFileSync(file, "utf8") });
await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
const b = page.getByRole("button", { name: /작전 계속/ }).first(); if (await b.count()) await b.click();
await sleep(5000);
for (let i = 0; i < 3; i++) { const o = page.locator("[data-map-open-current]:not([disabled])").first(); if (await o.count()) { await o.click().catch(() => {}); await sleep(5000); } }
const rep = await page.evaluate(() => {
  const root = document.querySelector(".event-layout") ?? document.querySelector(".event-screen") ?? document.querySelector("main");
  const rows = []; const walk = (el, d) => { for (const c of [...el.children]) { const r = c.getBoundingClientRect(); if (r.height > 40) rows.push({ d, cls: (c.className?.toString() ?? "").slice(0, 46), h: Math.round(r.height), text: (c.innerText ?? "").replace(/\s+/g, " ").slice(0, 28) }); if (d < 2) walk(c, d + 1); } };
  walk(root, 0);
  return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), docH: document.documentElement.scrollHeight, rows };
});
console.log(rep.screen, rep.docH); for (const r of rep.rows) console.log(" ".repeat(r.d * 2) + r.h, r.cls, "|", r.text);
await page.screenshot({ path: `${shot}.png`, fullPage: true });
await browser.close();
