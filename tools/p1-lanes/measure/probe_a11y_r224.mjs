// r224 (rubric 48): what the page offers a screen reader and the keyboard. (1) event screen while typing and settled: aria snapshot of the main region, the fixed bar's aria-hidden/tabindex, the in-flow bar's name, the focus after pressing it;
// (2) map bar: aria-hidden state and the axes line; (3) a boss fight with the auto run: the live region, the skip-reason line (first time long, later short), where the focus lands when the run stops.
// Usage: node probe_a11y_r224.mjs <devUrl> <saveDir> <outJson>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, outFile] = process.argv.slice(2);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = {};
async function openCh(ch, w = 375, h = 812) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(({ v }) => { if (!sessionStorage.getItem("__a")) { sessionStorage.setItem("__a", "1"); localStorage.setItem("donggri-part1-survival-save-v1", v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-battle-note-v1", "1"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); } }, { v: fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8") });
  const page = await ctx.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 200)));
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1300);
  const c = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await c.count()) await c.click().catch(() => {});
  await sleep(1300); return { ctx, page, errors };
}
{
  const { ctx, page, errors } = await openCh("CH03");
  await page.evaluate(() => { const st = window.__part1Store.getState(); st.setScreen("EVENT"); st.setEvent("EV_CH03_ENTRY"); });
  await sleep(700);
  const typing = await page.evaluate(() => { const b = document.querySelector(".event-choice-band"); return { fixed: b ? { state: b.dataset.eventChoiceBand, ariaHidden: b.getAttribute("aria-hidden"), btnTab: b.querySelector("button")?.tabIndex } : null, inline: !!document.querySelector("[data-event-inline-band]"), longNote: document.querySelector("[data-event-long-note]")?.innerText ?? null }; });
  out.typingSnapshot = await page.locator("main").first().ariaSnapshot().catch((e) => String(e)).then((s) => String(s).slice(0, 1500));
  for (let i = 0; i < 20; i += 1) { if (!(await page.locator(".event-reveal-skip").count())) break; await sleep(300); }
  await sleep(800);
  const settled = await page.evaluate(() => { const b = document.querySelector(".event-choice-band"); const i = document.querySelector("[data-event-inline-band] button"); return { fixed: b ? { state: b.dataset.eventChoiceBand, ariaHidden: b.getAttribute("aria-hidden"), btnTab: b.querySelector("button")?.tabIndex } : null, inlineName: i?.getAttribute("aria-label") ?? null, inlineText: i?.innerText ?? null }; });
  await page.locator("[data-event-inline-band] button").first().focus(); await page.keyboard.press("Enter"); await sleep(1400);
  const focus = await page.evaluate(() => { const a = document.activeElement; return { tag: a?.tagName, cls: String(a?.className).slice(0, 60), choiceId: a?.getAttribute("data-choice-id") ?? null }; });
  out.event = { typing, settled, focusAfterBar: focus, errors };
  await ctx.close();
}
{
  const { ctx, page, errors } = await openCh("CH04");
  await page.evaluate(() => window.__part1Store.getState().setScreen("CHAPTER_MAP")); await sleep(1800);
  out.map = await page.evaluate(() => { const b = document.querySelector(".map-mobile-next"); const a = document.querySelector("[data-map-bar-axes]"); return { barState: b?.dataset.mapMobileNext, ariaHidden: b?.getAttribute("aria-hidden"), axes: a?.innerText ?? null, axesTitle: a?.getAttribute("title") ?? null }; });
  out.map.errors = errors; await ctx.close();
}
{
  const { ctx, page, errors } = await openCh("CH05");
  await page.evaluate(() => window.__part1EventRunner.startBattle("enc_ch05_boss_lines", { sourceEventId: "EV_CH05_BOSS_LINES" })); await sleep(2800);
  const bc = page.locator("[data-part1-boss-card='true']").first(); if (await bc.count()) { await bc.click({ timeout: 1500 }).catch(() => {}); await sleep(900); }
  await page.locator(".bp-card:not([disabled])").first().click(); await sleep(3200);
  const notes = [];
  const btn = page.locator("[data-part1-auto-run]"); if (!(await btn.isDisabled())) await btn.click();
  for (let i = 0; i < 40; i += 1) {
    await sleep(900);
    const s = await page.evaluate(() => ({ screen: window.__part1Store.getState().currentScreenId, state: document.querySelector("[data-part1-auto-run]")?.getAttribute("data-part1-auto-run"), note: document.querySelector("[data-part1-auto-note]")?.textContent ?? null, panelRole: document.querySelector("[data-part1-auto-panel]")?.getAttribute("role"), live: document.querySelector("[data-part1-auto-panel]")?.getAttribute("aria-live"), focus: String(document.activeElement?.className ?? "").slice(0, 50) }));
    if (s.note && !notes.some((n) => n.note === s.note)) notes.push(s);
    if (s.screen !== "BATTLE") break;
  }
  out.auto = { notes, errors };
  await ctx.close();
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
console.log(JSON.stringify({ typing: out.event.typing, settled: out.event.settled, focus: out.event.focusAfterBar, map: out.map, notes: out.auto.notes.map((n) => [n.state, n.note?.slice(0, 160), n.panelRole, n.live, n.focus]) }, null, 1));
await browser.close();
