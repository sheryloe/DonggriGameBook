// r224 copy of the r223 evaluation probe (probe_e8.mjs): the ending step waits until the page height holds for 4 s (the coda has been revealed) before it reads the new-game button, and it writes the ending's localStorage save (`ending_save_<tag>.json`) so the ending can be reopened directly.
// eval r223 (preview, no app state): from a chapter save. Map first screen (HUD chips, next-action summary, route-axes line), each new EVENT sampled every 100 ms while it types
// (rail held?, first card y, band state/height/overlap with scene text), then at rest (card on first screen?, card shift after it appears, band overlap with text / controls at scroll 0 and at page end),
// battles by hand or with the auto button (notes, stops), ending screen.
// Usage: node probe_e8.mjs <url> <saveFile> <outDir> <tag> [w=375] [h=812] [maxSteps=170] [pick=first|last] [battle=hand|auto]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveFile, outDir, tag, w = "375", h = "812", maxSteps = "170", pick = "first", battle = "hand"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript((v) => { if (!sessionStorage.getItem("s")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("s", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); } }, raw);
const page = await ctx.newPage();
const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
const d = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await d.count()) await d.click().catch(() => {});
await sleep(900);
const events = []; const seenEv = new Set(); let ending = null; const battles = []; let map = null; const shots = { typing: 0, rest: 0, auto: 0, stop: 0, battle: 0 };
let mapArrive = null; let autoPressed = false; const auto = { clicks: 0, cardTaps: 0, waits: 0, stops: [], notes: [] };
const screenId = () => page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"));
const BAND = () => {
  const band = document.querySelector(".event-choice-band"); const shown = band?.dataset.eventChoiceBand === "shown"; const br = band ? band.getBoundingClientRect() : null;
  const inter = (a, b) => (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 ? Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : 0);
  let textPx = 0, textMax = 0, lines = 0, ctlPx = 0; let ctlKey = null;
  if (shown && br) {
    for (const p of document.querySelectorAll(".event-screen .scene-block .typing-container, .event-screen .event-title")) { const rr = p.getBoundingClientRect(); if (rr.width < 2 || rr.height < 2) continue; const v = inter(br, rr); if (v > 0) { textPx += v; textMax = Math.max(textMax, v); lines += 1; } }
    for (const c of document.querySelectorAll(".event-screen button, .event-screen summary, .event-screen a[href]")) { if (c.closest(".event-choice-band")) continue; const rr = c.getBoundingClientRect(); if (rr.width < 2 || rr.height < 2) continue; const v = inter(br, rr); if (v > 0) { ctlPx += v; ctlKey ??= (c.innerText || "").replace(/\s+/g, " ").slice(0, 30); } }
  }
  const rail = document.querySelector(".event-screen .novel-choice-rail");
  const card = document.querySelector(".novel-choice-card, .choice-card"); const r = card ? card.getBoundingClientRect() : null; const vis = !!r && r.width > 0 && r.height > 0;
  return { shown, bandH: br ? Math.round(br.height) : 0, bandTop: br ? Math.round(br.top) : null, bandText: band ? (band.innerText || "").replace(/\s+/g, " ").slice(0, 40) : null, textPx: Math.round(textPx), textMax: Math.round(textMax), lines, ctlPx: Math.round(ctlPx), ctlKey, held: rail ? rail.dataset.revealHold === "true" : null, cardY: vis ? Math.round(r.top + scrollY) : null, cardTopView: vis ? Math.round(r.top) : null, innerH: innerHeight, scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, ox: document.documentElement.scrollWidth - innerWidth };
};
for (let i = 0; i < Number(maxSteps); i += 1) {
  const s = await screenId();
  if (s === "RESULT" || s === "FAILURE") {
    { let last = -1, stable = 0; for (let k = 0; k < 90 && stable < 8; k += 1) { await sleep(500); const hh = await page.evaluate(() => document.documentElement.scrollHeight); if (hh === last) stable += 1; else { stable = 0; last = hh; } } }
    ending = await page.evaluate(() => ({ screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), h1: document.querySelector("h1")?.innerText ?? "", h2: document.querySelector("h2")?.innerText ?? "", basis: document.querySelector(".result-ending-basis")?.innerText ?? "", docH: document.documentElement.scrollHeight, text: (document.querySelector("#part1-main")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 2500), newGameY: (() => { const b = [...document.querySelectorAll("button")].find((x) => /새 게임/.test(x.innerText || "")); return b ? Math.round(b.getBoundingClientRect().top + scrollY) : null; })() }));
    fs.writeFileSync(path.join(outDir, `ending_save_${tag}.json`), await page.evaluate(() => localStorage.getItem("donggri-part1-survival-save-v1") ?? ""));
    await page.screenshot({ path: path.join(outDir, `ending_${tag}_${w}.png`) });
    await page.screenshot({ path: path.join(outDir, `ending_${tag}_${w}_full.png`), fullPage: true });
    if (!/CH05/.test(saveFile)) { /* chapter result, keep going */ ending.chapterResult = true; const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) { await b.click().catch(() => {}); await sleep(700); continue; } }
    break;
  }
  if (s === "EVENT") {
    const title0 = await page.evaluate(() => document.querySelector(".event-screen h1, .event-screen h2, .event-layout h1, .event-layout h2")?.innerText ?? "");
    let typing = null; let rest = null;
    if (!seenEv.has(title0)) {
      seenEv.add(title0);
      const samples = []; const t0 = Date.now();
      while (Date.now() - t0 < 12000) {
        const sm = await page.evaluate(() => ({ cursors: document.querySelectorAll(".event-copy .typing-cursor").length, skip: Boolean(document.querySelector(".event-reveal-skip")), rest: document.querySelectorAll(".event-copy .typing-rest").length, pending: document.querySelectorAll(".event-copy .typing-container.is-pending").length, blocks: document.querySelectorAll(".event-copy .scene-block").length }));
        const b = await page.evaluate(BAND);
        samples.push({ t: Date.now() - t0, ...sm, ...b });
        if (samples.length === 5 && shots.typing < 4) { shots.typing += 1; await page.screenshot({ path: path.join(outDir, `typing_${tag}_${w}_${shots.typing}.png`) }); }
        if (!sm.skip && sm.cursors === 0 && sm.rest === 0 && sm.pending === 0 && samples.length > 3) break;
        await sleep(100);
      }
      const typingSamples = samples.slice(0, -1);
      const visY = typingSamples.map((x) => x.cardY).filter((y) => y != null);
      typing = { doneMs: samples.at(-1).t, n: samples.length, blocks: samples.at(-1).blocks, maxCursors: Math.max(...samples.map((x) => x.cursors)), heldSamples: typingSamples.filter((x) => x.held === true).length, cardVisibleSamples: visY.length, cardShiftWhileTyping: visY.length > 1 ? Math.max(...visY) - Math.min(...visY) : 0, bandShownSamples: typingSamples.filter((x) => x.shown).length, bandH: Math.max(...samples.map((x) => x.bandH)), bandTextMaxTyping: Math.max(0, ...typingSamples.map((x) => x.textPx)), bandCtlMaxTyping: Math.max(0, ...typingSamples.map((x) => x.ctlPx)), bandText: samples.find((x) => x.shown)?.bandText ?? null };
      // rest state: card position right after it appears, then 0.6 s and 1.6 s later
      const y0 = (await page.evaluate(BAND)).cardY; await sleep(600); const y1 = (await page.evaluate(BAND)).cardY; await sleep(1000); const y2 = (await page.evaluate(BAND)).cardY;
      await page.evaluate(() => scrollTo(0, 0)); await sleep(700);
      const top = await page.evaluate(BAND);
      if (shots.rest < 4 && top.shown) { shots.rest += 1; await page.screenshot({ path: path.join(outDir, `rest_${tag}_${w}_${shots.rest}.png`) }); }
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await sleep(800);
      const end = await page.evaluate(BAND);
      await page.evaluate(() => scrollTo(0, 0)); await sleep(300);
      rest = { cardYAfter: [y0, y1, y2], cardShiftAfter: [y0, y1, y2].every((y) => y != null) ? Math.max(y0, y1, y2) - Math.min(y0, y1, y2) : null, cardOnFirstScreen: top.cardTopView != null && top.cardTopView < top.innerH, cardTopView: top.cardTopView, docH: top.docH, ox: top.ox, top: { shown: top.shown, bandH: top.bandH, bandTop: top.bandTop, textPx: top.textPx, textMax: top.textMax, lines: top.lines, ctlPx: top.ctlPx, ctlKey: top.ctlKey }, end: { shown: end.shown, textPx: end.textPx, ctlPx: end.ctlPx, ctlKey: end.ctlKey } };
    }
    await sleep(250);
    const info = await page.evaluate(() => {
      const cards = [...document.querySelectorAll(".choice-card")].map((c) => { const b = c.getBoundingClientRect(); const sh = c.querySelector("[data-choice-ending-shift]"); return { label: c.querySelector("strong")?.innerText ?? "", enabled: !c.disabled && !c.classList.contains("is-unavailable"), top: Math.round(b.top + scrollY), h: Math.round(b.height), shift: sh ? sh.innerText.replace(/\s+/g, " ") : null }; });
      return { title: document.querySelector(".event-screen h1, .event-screen h2, .event-layout h1, .event-layout h2")?.innerText ?? "", cards };
    });
    if (typing) events.push({ step: i, ...info, typing, rest });
    const enabled = page.locator(".choice-card:not([disabled]):not(.is-unavailable)");
    const n = await enabled.count();
    if (n) { const c = pick === "last" ? enabled.nth(n - 1) : enabled.first(); await c.click().catch(() => {}); await sleep(250); if ((await screenId()) === "EVENT") await c.click({ timeout: 1500 }).catch(() => {}); }
    else { const o = page.locator('[data-testid="outcome-progression-control"]:not([disabled])').first(); if (await o.count()) await o.click().catch(() => {}); else { const sk = page.locator(".event-reveal-skip").first(); if (await sk.count()) await sk.click().catch(() => {}); else { const bd = page.locator(".event-choice-band button").first(); if (await bd.count()) await bd.click().catch(() => {}); } } }
    await sleep(500); continue;
  }
  if (s === "BATTLE") {
    const head = await page.evaluate(() => (document.querySelector("#part1-main")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 900));
    const ai = await page.evaluate(() => { const b = document.querySelector("[data-part1-auto-run]"); return b ? { state: b.getAttribute("data-part1-auto-run"), d: b.disabled, label: (b.innerText || "").replace(/\s+/g, " "), title: b.getAttribute("title"), note: document.querySelector("[data-part1-auto-note]")?.textContent ?? "" } : null; });
    if (shots.battle < 2) { shots.battle += 1; await page.screenshot({ path: path.join(outDir, `battle_${tag}_${w}_${shots.battle}.png`), fullPage: true }); }
    battles.push({ step: i, head: head.slice(0, 500), auto: ai });
    if (battle === "auto" && ai) {
      if (ai.note && !auto.notes.includes(ai.note)) auto.notes.push(ai.note);
      if (ai.state === "on") { auto.waits += 1; if (shots.auto < 4 && auto.waits % 3 === 1) { shots.auto += 1; await page.screenshot({ path: path.join(outDir, `auto_${tag}_${w}_${shots.auto}.png`), fullPage: true }); } await sleep(500); continue; }
      if (ai.state === "off" && !ai.d && !autoPressed) { await page.locator("[data-part1-auto-run]").click().catch(() => {}); auto.clicks += 1; autoPressed = true; await sleep(300); continue; }
      if (autoPressed && /멈춤/.test(ai.note)) { auto.stops.push({ step: i, note: ai.note.slice(0, 240) }); if (shots.stop < 3) { shots.stop += 1; await page.screenshot({ path: path.join(outDir, `autostop_${tag}_${w}_${shots.stop}.png`), fullPage: true }); } }
      autoPressed = false;
    }
    const c = page.locator(".bp-card:not([disabled])").first(); if (await c.count()) { await c.click().catch(() => {}); auto.cardTaps += 1; } else { const rc = page.locator(".bp-recovery-card:not([disabled])").first(); if (await rc.count()) await rc.click().catch(() => {}); } await sleep(450); continue; }
  autoPressed = false;
  const dlg = page.locator('[role="dialog"] button').first(); if (await dlg.count()) { await dlg.click().catch(() => {}); await sleep(300); continue; }
  if (s === "CHAPTER_MAP") { await sleep(500);
    if (!map) { await sleep(900); const arrive = await page.evaluate(() => { const a = document.querySelector("[data-map-route-axes]"); const r = a ? a.getBoundingClientRect() : null; return { scrollY: Math.round(scrollY), axesTop: r ? Math.round(r.top) : null, axesBottom: r ? Math.round(r.bottom) : null, axesInView: !!r && r.top >= 0 && r.bottom <= innerHeight, innerH: innerHeight }; }); await page.screenshot({ path: path.join(outDir, `map_arrive_${tag}_${w}.png`) }); mapArrive = arrive;
      await page.evaluate(() => scrollTo(0, 0)); await sleep(300);
      map = await page.evaluate(() => { const rc = (e) => { if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), w: Math.round(r.width), text: (e.innerText || "").replace(/\s+/g, " ").slice(0, 220) }; };
        const hud = document.querySelector(".hud-container"); const chips = [...document.querySelectorAll(".hud-mini-stats > *")].map((e) => { const r = e.getBoundingClientRect(); return { t: (e.innerText || "").replace(/\s+/g, " "), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), clipped: e.scrollWidth > e.clientWidth + 1, title: e.getAttribute("title") ?? e.getAttribute("aria-label") ?? null }; });
        return { innerH: innerHeight, innerW: innerWidth, ox: document.documentElement.scrollWidth - innerWidth, docH: document.documentElement.scrollHeight, hud: rc(hud), chips, next: rc(document.querySelector(".map-mobile-next")), primary: rc(document.querySelector(".map-primary-action")), axes: rc(document.querySelector("[data-map-route-axes]")) }; });
      await page.screenshot({ path: path.join(outDir, `map_${tag}_${w}.png`) }); await page.screenshot({ path: path.join(outDir, `map_${tag}_${w}_full.png`), fullPage: true }); }
    const cur = page.locator('button[data-map-open-current="true"].primary-action:not([disabled])').first(); if (await cur.count()) { await cur.click().catch(() => {}); await sleep(700); continue; } const nodes = await page.evaluate(() => [...document.querySelectorAll("button[data-map-node-id]")].map((b, i) => ({ i, d: b.disabled, cur: b.classList.contains("current"), vis: b.classList.contains("visited"), reach: b.classList.contains("reachable"), tgt: b.getAttribute("data-travel-target") === "true", t: (b.innerText || "").replace(/\s+/g, " ").slice(0, 80) }))); const opt = nodes.filter((n) => !n.d && n.reach); const pk = opt.find((n) => n.tgt) ?? opt.find((n) => !n.cur && !n.vis && !/남은 일 없음/.test(n.t)) ?? opt.find((n) => !n.cur) ?? opt[0]; if (pk) await page.locator("button[data-map-node-id]").nth(pk.i).click().catch(() => {}); await sleep(800); continue; }
  if (s === "SAFEHOUSE") { const pb = page.locator("button.primary-action:not([disabled])").first(); if (await pb.count()) await pb.click().catch(() => {}); else await page.getByRole("button", { name: "지도로 나가기", exact: true }).click().catch(() => {}); await sleep(600); continue; }
  const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) await b.click().catch(() => {}); await sleep(600);
}
fs.writeFileSync(path.join(outDir, `e8_${tag}_${w}.json`), JSON.stringify({ url, saveFile, pick, battle, errors, mapArrive, map, ending, auto, events, battles }, null, 1));
const ev = events.filter((e) => e.rest);
console.log(tag, w, "events", ev.length, "held", ev.filter((e) => e.typing.heldSamples > 0).length, "cardFirstScreen", ev.filter((e) => e.rest.cardOnFirstScreen).length, "shiftTypingMax", Math.max(0, ...ev.map((e) => e.typing.cardShiftWhileTyping)), "shiftAfterMax", Math.max(0, ...ev.map((e) => e.rest.cardShiftAfter ?? 0)), "bandTextMaxRest", Math.max(0, ...ev.map((e) => e.rest.top.textPx)), "bandTextMaxTyping", Math.max(0, ...ev.map((e) => e.typing.bandTextMaxTyping)), "ctlRest", Math.max(0, ...ev.map((e) => Math.max(e.rest.top.ctlPx, e.rest.end.ctlPx))), "auto", JSON.stringify({ c: auto.clicks, taps: auto.cardTaps, stops: auto.stops.length }), "ending", ending?.h1, "errors", errors.length);
await browser.close();
console.log("finished");
