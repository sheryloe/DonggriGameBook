// r236 (rubric 26): what the article (event-copy) of an event is made of at rest — per direct child (and per child of the scene stack): class, height, first words.
// Usage: node probe_event_stack_r236.mjs <url> <width> <chapter> <eventId,eventId,...> [saveDir] [large=0]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, wArg, ch, idsArg, saveDir = "F:/temp/eval-5000-r235/runs/f_m375_first", largeArg = "0"] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const w = Number(wArg); const h = w === 320 ? 640 : w === 360 ? 740 : 812; const large = largeArg === "1";
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: w, height: h } });
const page = await ctx.newPage();
const raw = fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8");
await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-map-note-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination", "auto-run-tip"])); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "instant", fontScale: large ? "large" : "normal" })); } }, { k: KEY, v: raw, large });
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1200);
const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
await sleep(2500);
const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(800); }
for (const id of idsArg.split(",")) {
  await page.evaluate((id) => { const st = window.__part1Store; const s = st.getState(); st.setState({ currentScreenId: "EVENT", currentEventId: id, battleState: null, completedEvents: s.completedEvents.filter((e) => e !== id) }); window.scrollTo(0, 0); }, id);
  await sleep(800);
  const skip = page.locator(".event-reveal-skip"); if (await skip.count()) { await skip.first().click({ timeout: 1000 }).catch(() => {}); await sleep(700); }
  await page.evaluate(() => window.scrollTo(0, 0)); await sleep(250);
  const dump = await page.evaluate(() => {
    const r = (e) => { const b = e.getBoundingClientRect(); return { top: Math.round(b.top + scrollY), h: Math.round(b.height) }; };
    const desc = (e) => `${e.tagName.toLowerCase()}.${[...e.classList].slice(0, 3).join(".")}`;
    const art = document.querySelector(".event-copy"); const rail = document.querySelector(".novel-choice-rail");
    const rows = [];
    const hud = document.querySelector(".hud-container"); if (hud) rows.push({ d: "HUD", ...r(hud) });
    const strip = document.querySelector(".part1-receipt-strip"); if (strip) rows.push({ d: "receipt-strip", ...r(strip) });
    if (art) {
      rows.push({ d: "ARTICLE", ...r(art) });
      for (const c of art.children) { const b = r(c); if (b.h < 1) continue; rows.push({ d: "  " + desc(c), ...b, t: (c.innerText || "").replace(/\s+/g, " ").slice(0, 50) });
        if (c.classList.contains("novel-scene-stack") || c.classList.contains("novel-event-header")) for (const cc of c.children) { const bb = r(cc); if (bb.h < 1) continue; rows.push({ d: "      " + desc(cc), ...bb, t: (cc.innerText || "").replace(/\s+/g, " ").slice(0, 40) }); } }
    }
    if (rail) { rows.push({ d: "RAIL", ...r(rail) }); for (const c of rail.children) { const b = r(c); if (b.h < 1) continue; rows.push({ d: "  " + desc(c), ...b, t: (c.innerText || "").replace(/\s+/g, " ").slice(0, 40) }); } }
    return { H: innerHeight, rows };
  });
  console.log("== " + id + " H=" + dump.H);
  for (const x of dump.rows) console.log(String(x.top).padStart(5), String(x.h).padStart(4), x.d, x.t ? "| " + x.t : "");
}
await browser.close();
