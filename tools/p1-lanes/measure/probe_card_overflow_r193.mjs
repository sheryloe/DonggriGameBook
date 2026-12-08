// r193 defect 3: finds which element makes a choice card scroll wider than its box (EV_CH01_ROOFTOP_SIGNAL at 375). DEV hooks needed (vite dev server).
//   node probe_card_overflow_r193.mjs <baseUrl> <save_CH01.json path> <width> [eventId]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";

const [base = "http://127.0.0.1:5181/", savePath, widthArg = "375", eventId = "EV_CH01_ROOFTOP_SIGNAL"] = process.argv.slice(2);
const w = Number(widthArg);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const save = fs.readFileSync(savePath, "utf8");
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: w, height: w < 500 ? 812 : 900 } });
await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: "donggri-part1-survival-save-v1", v: save });
const page = await ctx.newPage();
await page.goto(base, { waitUntil: "networkidle" });
const resume = page.getByRole("button", { name: /작전 계속/ }).first();
if (await resume.count()) { await resume.click(); await sleep(2500); }
await page.evaluate(({ eventId }) => { window.__part1Store.setState({ currentChapterId: "CH01", currentEventId: eventId, currentScreenId: "EVENT" }); }, { eventId });
await sleep(700);
const res = await page.evaluate(() => {
  const sel = (el) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : ""}`;
  const out = [];
  for (const card of document.querySelectorAll(".choice-card")) {
    const cr = card.getBoundingClientRect();
    const over = card.scrollWidth > card.clientWidth + 1;
    const kids = [];
    for (const el of card.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden") continue;
      const past = r.right - cr.right;
      const selfOver = el.scrollWidth > el.clientWidth + 1;
      if (past > 0.5 || selfOver) kids.push({ el: sel(el), text: (el.innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 60), left: Math.round(r.left), right: Math.round(r.right), pastRight: Math.round(past * 10) / 10, sw: el.scrollWidth, cw: el.clientWidth, ws: s.whiteSpace, ow: s.overflowWrap, wb: s.wordBreak, pos: s.position, html: el.outerHTML.slice(0, 300), disp: s.display, ofl: s.overflow, wsp: s.whiteSpace });
    }
    out.push({ id: card.getAttribute("data-choice-id"), cardLeft: Math.round(cr.left), cardRight: Math.round(cr.right), sw: card.scrollWidth, cw: card.clientWidth, over, kids });
  }
  return { docSW: document.documentElement.scrollWidth, vw: window.innerWidth, cards: out };
});
console.log(JSON.stringify(res, null, 1));
await browser.close();
