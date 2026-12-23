// r190 rescore (row 70): which element is the clipped <strong> 「서비스 계단 매복」 (123px of text in a 118px box) that every 375 run of the r190 build reported at battle steps 90-91?
// DEV hooks: starts the named combat event's encounter from a chapter save, clicks the first available card <n> times, and after the start and each click lists every element whose text is wider
// than its box (scrollWidth > clientWidth + 1 with overflow hidden or an ellipsis), with its class chain and the pill/receipt it sits in.
// Usage: node probe_clip_battle_r190.mjs <save.json> <w> <h> <url> <CHAPTER> <EVENT_ID> <ENCOUNTER_TABLE_ID> [clicks=4]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [file, w, h, base, chapter, eventId, table, clicks = "4"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: fs.readFileSync(file, "utf8") });
const page = await ctx.newPage();
await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first();
if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
await page.evaluate(({ chapter, eventId, table }) => {
  const st = window.__part1Store; const s = st.getState();
  if (s.battleState) s.endBattle();
  st.setState({ currentChapterId: chapter, currentEventId: eventId });
  st.getState().startBattle(table, { sourceEventId: eventId });
  st.getState().setScreen("BATTLE");
}, { chapter, eventId, table });
await sleep(900);
const scan = () => page.evaluate(() => {
  const out = [];
  for (const el of document.querySelectorAll("#part1-main *, .part1-app *")) {
    const cs = getComputedStyle(el); const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0 || cs.display === "none" || cs.visibility === "hidden") continue;
    if (el.scrollWidth > el.clientWidth + 1 && (cs.overflowX !== "visible" || cs.textOverflow === "ellipsis")) {
      const chain = []; for (let e = el, i = 0; e && i < 4; e = e.parentElement, i++) chain.push((e.className && typeof e.className === "string" ? e.className.split(/\s+/).slice(0, 2).join(".") : "") || e.tagName.toLowerCase());
      out.push({ tag: el.tagName, sw: el.scrollWidth, cw: el.clientWidth, fs: cs.fontSize, ell: cs.textOverflow, text: (el.textContent ?? "").trim().slice(0, 30), chain: chain.join(" < ") });
    }
  }
  return out;
});
const log = [];
log.push({ at: "start", clipped: await scan() });
for (let i = 0; i < Number(clicks); i += 1) {
  const card = page.locator(".bp-card button, button.bp-card, .encounter-action-card").first();
  if (!(await card.count())) break;
  await card.click({ timeout: 3000 }).catch(() => {}); await sleep(900);
  log.push({ at: `click${i + 1}`, screen: await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id")), clipped: await scan() });
}
for (const l of log) { console.log(l.at, l.screen ?? "", `clipped=${l.clipped.length}`); for (const c of l.clipped) console.log("   ", JSON.stringify(c)); }
await browser.close();
