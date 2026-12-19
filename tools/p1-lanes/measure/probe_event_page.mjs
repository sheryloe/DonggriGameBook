// r186 (plan step 6): opens named events at a given viewport from a chapter save and dumps document height, where the body (first dialogue / narration block) starts,
// the heights of the event-column blocks, and the choice-card heights. Usage: node probe_event_page.mjs <save.json> <w> <h> <url> <out.json> <EVENT_ID,EVENT_ID,...>
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [file, w, h, base, outFile, idsArg] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ids = (idsArg.startsWith("@") ? fs.readFileSync(idsArg.slice(1), "utf8").trim() : idsArg).split(",");
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await (await browser.newContext({ viewport: { width: Number(w), height: Number(h) } })).newPage();
await page.addInitScript((c) => { window.__coach = c; }, process.env.P1_COACH_SEEN === "1");
await page.addInitScript(({ k, v }) => { if (!sessionStorage.getItem("__p")) { localStorage.setItem(k, v); sessionStorage.setItem("__p", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); if (window.__coach) localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); } }, { k: KEY, v: fs.readFileSync(file, "utf8") });
await page.goto(base, { waitUntil: "networkidle" }); await sleep(1500);
const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first();
if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
const out = [];
for (const id of ids) {
  const ok = await page.evaluate((eid) => { try { const st = window.__part1Store.getState(); st.setScreen("EVENT"); st.setEvent(eid); return true; } catch (e) { return String(e); } }, id);
  await sleep(Number(process.env.P1_WAIT ?? 1800));
  const info = await page.evaluate(() => {
    const root = document.querySelector(".event-layout") ?? document.querySelector(".event-screen");
    if (!root) return null;
    const first = document.querySelector(".event-copy .scene-block, .event-copy .ch01-scene-focus");
    const rows = [];
    const walk = (el, d) => { for (const c of [...el.children]) { const r = c.getBoundingClientRect(); if (r.height > 30) rows.push({ d, tag: c.tagName.toLowerCase(), cls: (c.className?.toString() ?? "").slice(0, 50), y: Math.round(r.top + scrollY), h: Math.round(r.height), text: (c.innerText ?? "").replace(/\s+/g, " ").slice(0, 30) }); if (d < 1) walk(c, d + 1); } };
    walk(root, 0);
    const cards = [...document.querySelectorAll(".novel-choice-card")].map((c) => Math.round(c.getBoundingClientRect().height));
    const sb = [...document.querySelectorAll(".event-copy .scene-block")].map((c) => ({ y: Math.round(c.getBoundingClientRect().top + scrollY), h: Math.round(c.getBoundingClientRect().height) }));
    return { title: document.querySelector(".event-title")?.textContent?.trim() ?? "", docH: document.documentElement.scrollHeight, bodyStartY: first ? Math.round(first.getBoundingClientRect().top + scrollY) : null, firstBlocks: sb.slice(0, 3), cards, rows };
  });
  out.push({ id, set: ok, ...info });
  console.log(id, info ? `${info.docH}px bodyY=${info.bodyStartY} cards=${info.cards.join("/")}` : "no event screen");
}
fs.writeFileSync(outFile, JSON.stringify(out, null, 1));
await browser.close();
