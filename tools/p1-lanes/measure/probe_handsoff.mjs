// Hands-off time to the first hub: after clicking 「작전 지역 진입」 nothing else is clicked. Records every screen/event-title change with a timestamp and stops at the
// first screen that needs a decision (a branching choice card enabled, or the chapter map). Works on a deployed build.
// Usage: node probe_handsoff.mjs <url> <w> <h> <outJson> [maxSeconds=120]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [base, w, h, outJson, maxS = "120"] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4]), process.argv[5], process.argv[6]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
await page.addInitScript(() => {
  window.__plays = [];
  const op = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { const src = this.currentSrc || this.src; window.__plays.push({ src: src.split("/").pop(), t: Math.round(performance.now()) }); this.addEventListener("ended", () => window.__plays.push({ ended: (this.currentSrc || this.src).split("/").pop(), t: Math.round(performance.now()) }), { once: true }); const p = op.apply(this, arguments); if (p && p.catch) p.catch(() => {}); return p; };
});
await page.goto(base, { waitUntil: "networkidle" });
const clickText = async (t, wait = 800, tries = 80) => { for (let i = 0; i < tries; i++) { const b = page.getByRole("button", { name: t }).first(); if (await b.count() && await b.isEnabled().catch(() => false)) { await b.click().catch(() => {}); await sleep(wait); return true; } await sleep(500); } return false; };
await clickText("기록 재생", 500);
await clickText(/기록선에 진입/, 800, 120);
await clickText("알겠습니다", 600, 8);
const t0perf = await page.evaluate(() => performance.now());
const ok = await clickText("작전 지역 진입", 0, 40);
const t0 = Date.now();
const timeline = []; let last = "";
let hub = null;
while ((Date.now() - t0) / 1000 < Number(maxS)) {
  const st = await page.evaluate(() => {
    const screen = document.querySelector(".part1-app")?.getAttribute("data-screen-id");
    const title = (document.querySelector(".event-copy h1, .event-copy h2, h1, h2")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 30);
    const cards = [...document.querySelectorAll(".choice-card")].map((c) => ({ kind: c.getAttribute("data-choice-kind"), en: !c.disabled && !c.classList.contains("is-unavailable") && !c.classList.contains("is-locked") }));
    const branch = cards.filter((c) => c.kind !== "single-path" && c.en).length;
    const note = (document.querySelector("#single-path-note")?.innerText ?? "").slice(0, 40);
    return { screen, title, branch, single: cards.filter((c) => c.kind === "single-path").length, note, dlg: document.querySelectorAll('[role="dialog"]').length };
  });
  const sig = `${st.screen}|${st.title}|${st.branch}|${st.single}`;
  if (sig !== last) { timeline.push({ s: +((Date.now() - t0) / 1000).toFixed(1), ...st }); last = sig; }
  if (st.screen === "CHAPTER_MAP" || (st.screen === "EVENT" && st.branch >= 1)) { hub = { s: +((Date.now() - t0) / 1000).toFixed(1), screen: st.screen, title: st.title, branch: st.branch }; break; }
  await sleep(150);
}
const plays = await page.evaluate((t0p) => window.__plays.map((p) => ({ ...p, t: +((p.t - t0p) / 1000).toFixed(2) })), t0perf);
fs.writeFileSync(outJson, JSON.stringify({ url: base, w, h, clickedEnter: ok, hub, timeline, plays }, null, 1));
console.log(JSON.stringify({ w, hub, steps: timeline.length, plays: plays.length }));
await browser.close();
