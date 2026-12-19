// r222 copy of r219 probe: adds (c) empty visible scene boxes (a .scene-block shown with no typed text yet) and the document height / first-card position 1 s after the scene opens, and the full typing time.
// r219 (#26 ①②, #33): event reading flow. Per event: (a) typewriter concurrency — every 100 ms count paragraphs that are being typed at once
// (a paragraph is "typing" when its .typing-container has an untyped .typing-rest AND some typed text); also the order in which paragraphs
// start (later paragraph started before an earlier one finished = overlap). (b) geometry of the strips above the text at scroll 0 once typing is done.
// Usage: node probe_event_read_r219.mjs <url> <saveDir> <eventsJson> <w> <h> <outPrefix> [large=0] [only=CH03]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
const [url, saveDir, evFile, w, h, outPrefix, large = "0", only = ""] = process.argv.slice(2);
const KEY = "donggri-part1-survival-save-v1";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const events = JSON.parse(fs.readFileSync(evFile, "utf8"));
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const out = [];
for (const [ch, ids] of Object.entries(events)) {
  if (only && only !== ch) continue;
  const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
  const page = await ctx.newPage();
  await page.addInitScript(({ k, v, large }) => { if (!sessionStorage.getItem("__p")) { sessionStorage.setItem("__p", "1"); localStorage.setItem(k, v); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); localStorage.setItem("donggri-part1-term-notes-v1", JSON.stringify(["strain", "route", "contamination"])); if (large === "1") localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: "large", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); else localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: "normal", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: false })); } }, { k: KEY, v: fs.readFileSync(`${saveDir}/save_${ch}.json`, "utf8"), large });
  await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
  const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) { await cont.click().catch(() => {}); await sleep(1500); }
  for (const id of ids) {
    await page.evaluate((eid) => { const st = window.__part1Store.getState(); st.setScreen("EVENT"); st.setEvent(eid); }, id);
    // sample typing state
    const samples = [];
    const t0 = Date.now();
    let firstStart = {};
    while (Date.now() - t0 < 60000) {
      const s = await page.evaluate(() => {
        const cs = [...document.querySelectorAll(".event-copy .typing-container")];
        const typing = [];
        cs.forEach((c, i) => { if (c.querySelector(".typing-cursor")) typing.push(i); });
        const pending = cs.filter((c) => c.classList.contains("is-pending")).length;
        const blocks = [...document.querySelectorAll(".event-copy .scene-block")];
        const isEmptyBox = (b) => { const tcs = [...b.querySelectorAll(".typing-container")]; return tcs.length > 0 && b.getBoundingClientRect().height > 0 && tcs.every((c) => { const vis = c.querySelector("span[aria-hidden]"); const typed = vis ? [...vis.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("") : ""; return !typed.trim(); }); };
        const emptyBoxes = blocks.filter(isEmptyBox).length;
        const emptyBoxArea = blocks.filter(isEmptyBox).reduce((a, b) => a + b.getBoundingClientRect().height, 0);
        const card = document.querySelector(".novel-choice-card, .choice-card"); const cardY = card ? Math.round(card.getBoundingClientRect().top + scrollY) : null;
        return { n: cs.length, typing, pending, rest: document.querySelectorAll(".event-copy .typing-rest").length, emptyBoxes, emptyBoxArea: Math.round(emptyBoxArea), docH: document.documentElement.scrollHeight, cardY };
      });
      samples.push({ t: Date.now() - t0, ...s });
      if (s.rest === 0 && s.pending === 0 && Date.now() - t0 > 800) break;
      await sleep(100);
    }
    const maxConc = Math.max(0, ...samples.map((s) => s.typing.length));
    const overlapSamples = samples.filter((s) => s.typing.length >= 2).length;
    const doneMs = samples.at(-1).t;
    await sleep(500);
    await page.evaluate(() => scrollTo(0, 0)); await sleep(300);
    const geom = await page.evaluate(() => {
      const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { y: Math.round(b.top + scrollY), h: Math.round(b.height), b: Math.round(b.bottom + scrollY) }; };
      const q = (s) => document.querySelector(s);
      const cards = [...document.querySelectorAll(".novel-choice-card, .choice-card")];
      return { innerH: innerHeight, docH: document.documentElement.scrollHeight,
        hud: R(q(".hud-container")), readout: R(q(".part1-atmosphere-readout")), receipt: R(q(".last-choice-receipt")), strip: R(q(".part1-receipt-strip")),
        title: R(q(".event-title")), meta: R(q(".novel-event-meta")), stack: R(q(".novel-scene-stack")),
        firstCard: cards[0] ? R(cards[0]) : null, ox: document.documentElement.scrollWidth - innerWidth,
        readoutText: (q(".part1-atmosphere-readout")?.innerText || "").replace(/\s+/g, " "), receiptText: (q(".last-choice-receipt")?.innerText || "").replace(/\s+/g, " ") };
    });
    await page.screenshot({ path: `${outPrefix}_${id}_${w}.png` });
    const maxEmptyBoxes = Math.max(0, ...samples.map((s) => s.emptyBoxes || 0)); const maxEmptyBoxArea = Math.max(0, ...samples.map((s) => s.emptyBoxArea || 0));
    const at1s = samples.find((s) => s.t >= 1000) || samples.at(-1);
    const row = { ch, id, w, large, maxEmptyBoxes, maxEmptyBoxArea, docH1s: at1s.docH, cardY1s: at1s.cardY, doneMs, maxConc, overlapSamples, nParas: samples.at(-1).n, geom };
    out.push(row);
    console.log(JSON.stringify({ id, w, maxEmptyBoxes, maxEmptyBoxArea, docH1s: at1s.docH, cardY1s: at1s.cardY, doneMs, maxConc, overlapSamples, nParas: row.nParas, hudB: geom.hud?.b, readoutH: geom.readout?.h, receiptH: geom.receipt?.h, titleY: geom.title?.y, card: geom.firstCard?.y }));
  }
  await ctx.close();
}
fs.writeFileSync(`${outPrefix}.json`, JSON.stringify(out, null, 1));
await browser.close();
