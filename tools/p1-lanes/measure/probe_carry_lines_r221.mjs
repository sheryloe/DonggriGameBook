// r221: chapter-entry carry-over lines (CH04 「여의도 자료실에서 건진 방송 로그」, CH05 「수몰시장에서 압수한 백도형의 장부」) on a real screen: patch the entry save's flags, play the entry briefing/event, read the page text.
//   node probe_carry_lines_r221.mjs <url> <saveCH04|saveCH05.json> <chapter 4|5> <w> <h> <outPrefix>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveFile, ch, w, h, outPrefix] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1"; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const NEEDLE = ch === "4" ? "여의도 자료실에서 건진 방송 로그는 아직 가방에 있다" : "수몰시장에서 압수한 백도형의 장부도 가방에 그대로 있다";
const browser = await chromium.launch({ headless: true });
for (const variant of ["with_flag", "without_flag"]) {
  const obj = JSON.parse(fs.readFileSync(saveFile, "utf8")); const st = obj.state ?? obj;
  const f = ch === "4" ? "ch01_archive_opened" : "ch02_ledger_taken";
  if (variant === "with_flag") st.flags[f] = true; else delete st.flags[f];
  // the save is taken on the chapter map after the entry event: put the run back before it
  st.completedEvents = (st.completedEvents ?? []).filter((e) => e !== `EV_CH0${ch}_ENTRY`); st.visitedNodes = []; st.currentNodeId = null; st.currentEventId = null; st.currentScreenId = "CHAPTER_MAP";
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__s")) { sessionStorage.setItem("__s", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: JSON.stringify(obj) });
  const page = await ctx.newPage(); await page.goto(url, { waitUntil: "load", timeout: 45000 }); await sleep(2500);
  for (let i = 0; i < 16; i++) { const c = page.getByRole("button", { name: /작전 계속/ }).first(); if (await c.count()) { await c.click().catch(() => {}); break; } await sleep(400); }
  let found = false, seenScreens = new Set();
  for (let i = 0; i < 60 && !found; i++) {
    await sleep(900);
    const t = await page.evaluate(() => ({ s: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), text: document.body.innerText }));
    seenScreens.add(t.s); if (t.text.includes(NEEDLE)) { found = true; await page.screenshot({ path: `${outPrefix}_${variant}_${w}.png`, fullPage: true }); break; }
    const btn = page.locator("button.primary-action:not([disabled]), .choice-card:not([disabled])").first();
    if (await btn.count()) await btn.click({ timeout: 2000 }).catch(() => {});
    if (t.s === "CHAPTER_MAP") { const node = page.locator(".map-node:not([disabled]), button[data-node-id]:not([disabled])").first(); if (await node.count()) await node.click({ timeout: 2000 }).catch(() => {}); }
    if (t.s === "BATTLE") break;
  }
  console.log(JSON.stringify({ ch, variant, flag: f, found, screens: [...seenScreens] }));
  await ctx.close();
}
await browser.close();
