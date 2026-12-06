// eval r230 probe_e13 = e12 + axe-core scan on first visit of each screen kind (preview, no store) + folded HUD text per event + first-fight note text.
// eval r238 probe_e16 = probe_e15 with the reader's follow scroll done by real mouse-wheel input (page.mouse.wheel), so the app's user-scroll test (wheel/touchmove/keys) sees it; WHEEL.n counts wheel moves.
// eval r236 probe_e14 = probe_e13 + reader-follow scroll while typing + body fold log (scroll jump, audio still playing at fold, after-fold shot)
// eval r228 probe_e12 = probe_e11 + 10th arg large=0|1 (player settings fontScale large) + settings panel shot after resume + first-rest shot per event (evrest_*).
// eval r223 (preview, no app state): from a chapter save. Map first screen (HUD chips, next-action summary, route-axes line), each new EVENT sampled every 100 ms while it types
// (rail held?, first card y, band state/height/overlap with scene text), then at rest (card on first screen?, card shift after it appears, band overlap with text / controls at scroll 0 and at page end),
// battles by hand or with the auto button (notes, stops), ending screen.
// Usage: node probe_e8.mjs <url> <saveFile> <outDir> <tag> [w=375] [h=812] [maxSteps=170] [pick=first|last] [battle=hand|auto]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";
const [url, saveFile, outDir, tag, w = "375", h = "812", maxSteps = "170", pick = "first", battle = "hand", large = "0"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const WHEEL = { n: 0 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const raw = fs.readFileSync(saveFile, "utf8");
const AXE = fs.readFileSync("F:/temp/r230/axe-x/package/axe.min.js", "utf8"); const axeRes = []; const axeSeen = new Set(); const hudFold = []; const notes = [];
const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: Number(w), height: Number(h) } });
await ctx.addInitScript((L) => { window.__LARGE = L; }, large === "1");
await ctx.addInitScript((v) => { if (!sessionStorage.getItem("s")) { localStorage.setItem("donggri-part1-survival-save-v1", v); sessionStorage.setItem("s", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); localStorage.setItem("donggri-part1-choice-coach-v1", "seen"); if (window.__LARGE) localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: "large", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: true })); } }, raw);
await ctx.addInitScript(() => { window.__auds = []; const op = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function (...a) { if (!window.__auds.includes(this)) window.__auds.push(this); try { const fe = document.querySelector('[data-body-fold]'); const src = (this.currentSrc || this.src || '').split('/').pop(); if (!/BGM|TICK/.test(src)) { const vis = [...document.querySelectorAll('.event-copy .scene-block')].map((b) => (b.offsetParent !== null ? 'V' : 'h')).join(''); (window.__plog = window.__plog || []).push({ t: Math.round(performance.now()), src: src.slice(0, 60), fold: fe ? fe.getAttribute('data-body-fold') : null, blocks: vis, title: (document.querySelector('.event-title')?.innerText || '').slice(0, 20) }); } } catch (e) {} return op.apply(this, a); }; });
const page = await ctx.newPage(); const FOLD = [];
const errors = []; page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
await page.goto(url, { waitUntil: "networkidle" }); await sleep(1500);
const d = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await d.count()) await d.click().catch(() => {});
await sleep(900);
{ const st = page.locator("[data-part1-settings-toggle]").first(); if (await st.count()) { await st.click().catch(() => {}); await sleep(700); await page.screenshot({ path: path.join(outDir, `settings_${tag}_${w}.png`) }); await st.click().catch(() => {}); await sleep(400); } }
const events = []; const seenEv = new Set(); let ending = null; const battles = []; let map = null; const shots = { typing: 0, rest: 0, auto: 0, stop: 0, battle: 0, boss: 0 };
let mapArrive = null; let prevS = null; const arrivals = []; let autoPressed = false; const auto = { clicks: 0, cardTaps: 0, waits: 0, stops: [], notes: [] };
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
  if (s && !axeSeen.has(s)) { axeSeen.add(s); await sleep(1500); try { await page.evaluate(AXE); const r = await page.evaluate(async () => { const r = await window.axe.run(document, { resultTypes: ["violations"], runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } }); return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, t: v.nodes.slice(0, 3).map((x) => x.target.join(" ")) })); }); axeRes.push({ step: i, screen: s, v: r }); } catch (e) { axeRes.push({ step: i, screen: s, err: String(e).slice(0, 200) }); } }
  if (s === "EVENT") { const f = await page.evaluate(() => { const b = document.querySelector("[data-hud-fold-toggle]"); const hc = document.querySelector(".hud-container"); return b ? { t: (b.innerText || "").replace(/\s+/g, " "), danger: [...document.querySelectorAll("[data-hud-fold-danger]")].map((x) => x.textContent), hudH: hc ? Math.round(hc.getBoundingClientRect().height) : null, alert: (document.querySelector(".hud-danger-notice")?.innerText || "").slice(0, 80) } : null; }).catch(() => null); if (f && (hudFold.length === 0 || hudFold[hudFold.length - 1].t !== f.t)) hudFold.push({ step: i, ...f }); }
  if (s === "BATTLE") { const n = await page.evaluate(() => { const x = document.querySelector(".battle-first-note, [data-part1-battle-note], [data-battle-first-note]"); const tg = [...document.querySelectorAll("button")].find((b) => /첫 교전 안내/.test(b.innerText || "")); const el = tg || x; return el ? { t: (el.innerText || "").replace(/\s+/g, " ").slice(0, 300), h: Math.round(el.getBoundingClientRect().height), fs: getComputedStyle(el).fontSize } : null; }).catch(() => null); if (n && !notes.some((q) => q.t === n.t)) notes.push({ step: i, ...n }); }
  if (s === "CHAPTER_MAP" && prevS !== "CHAPTER_MAP") { await sleep(1900); const a = await page.evaluate(() => { const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; }; const hud = rc(document.querySelector(".hud-container")); const bar = document.querySelector(".map-mobile-next"); const barShown = bar?.dataset.mapMobileNext === "shown"; const dR = rc(document.querySelector(".map-current-description")); const limit = barShown && bar ? bar.getBoundingClientRect().top : H; const cur = document.querySelector("button[data-map-node-id].current"); const cR = rc(cur); return { scrollY: Math.round(scrollY), H, desc: dR, descVisible: !!dR && dR.top >= (hud?.bottom ?? 0) && dR.bottom <= limit, curVisible: !!cR && cR.top >= (hud?.bottom ?? 0) && cR.bottom <= limit, barTop: Math.round(limit), place: (document.querySelector(".map-current-description")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 80) }; }); arrivals.push({ step: i, ...a }); if (arrivals.length <= 6) await page.screenshot({ path: path.join(outDir, `arr_${tag}_${w}_${arrivals.length}.png`) }); }
  prevS = s;
  if (s === "RESULT" || s === "FAILURE") {
    await sleep(2500);
    ending = await page.evaluate(() => ({ screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), h1: document.querySelector("h1")?.innerText ?? "", h2: document.querySelector("h2")?.innerText ?? "", basis: document.querySelector(".result-ending-basis")?.innerText ?? "", docH: document.documentElement.scrollHeight, text: (document.querySelector("#part1-main")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 2500), newGameY: (() => { const b = [...document.querySelectorAll("button")].find((x) => /새 게임/.test(x.innerText || "")); return b ? Math.round(b.getBoundingClientRect().top + scrollY) : null; })() }));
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
      { await sleep(700); const oc = await page.evaluate(() => ({ cards: document.querySelectorAll(".choice-card").length, out: !!document.querySelector('[data-testid="outcome-progression-control"]') })); if (oc.cards === 0 && oc.out && (shots.outc || 0) < 60) { shots.outc = (shots.outc || 0) + 1; await page.screenshot({ path: path.join(outDir, `outc_${tag}_${w}_${shots.outc}.png`) }); fs.appendFileSync(path.join(outDir, `outc_${tag}_${w}.txt`), [shots.outc, i, title0.replace(/\s+/g, " ")].join(" | ") + "\n"); } }
      const samples = []; const t0 = Date.now();
      while (Date.now() - t0 < 12000) {
        const sm = await page.evaluate(() => ({ cursors: document.querySelectorAll(".event-copy .typing-cursor").length, skip: Boolean(document.querySelector(".event-reveal-skip")), rest: document.querySelectorAll(".event-copy .typing-rest").length, pending: document.querySelectorAll(".event-copy .typing-container.is-pending").length, blocks: document.querySelectorAll(".event-copy .scene-block").length }));
        const b = await page.evaluate(BAND);
        samples.push({ t: Date.now() - t0, ...sm, ...b });
        { const dy = await page.evaluate(() => { const c = [...document.querySelectorAll('.event-copy .typing-cursor')].pop(); if (c) { const r = c.getBoundingClientRect(); if (r.bottom > innerHeight - 60) return Math.round(r.bottom - innerHeight + 120); } return 0; }); if (dy > 0) { await page.mouse.move(Math.round(+w / 2), Math.round(+h / 2)); await page.mouse.wheel(0, dy); WHEEL.n += 1; } }
        if (samples.length === 5 && shots.typing < 4) { shots.typing += 1; await page.screenshot({ path: path.join(outDir, `typing_${tag}_${w}_${shots.typing}.png`) }); }
        if (!sm.skip && sm.cursors === 0 && sm.rest === 0 && sm.pending === 0 && samples.length > 3) break;
        await sleep(100);
      }
      const typingSamples = samples.slice(0, -1);
      const visY = typingSamples.map((x) => x.cardY).filter((y) => y != null);
      typing = { doneMs: samples.at(-1).t, n: samples.length, blocks: samples.at(-1).blocks, maxCursors: Math.max(...samples.map((x) => x.cursors)), heldSamples: typingSamples.filter((x) => x.held === true).length, cardVisibleSamples: visY.length, cardShiftWhileTyping: visY.length > 1 ? Math.max(...visY) - Math.min(...visY) : 0, bandShownSamples: typingSamples.filter((x) => x.shown).length, bandH: Math.max(...samples.map((x) => x.bandH)), bandTextMaxTyping: Math.max(0, ...typingSamples.map((x) => x.textPx)), bandCtlMaxTyping: Math.max(0, ...typingSamples.map((x) => x.ctlPx)), bandText: samples.find((x) => x.shown)?.bandText ?? null };
      { const tf = Date.now(); let prev = null; const log = []; shots.fold = shots.fold || 0; const audPlay = () => page.evaluate(() => { const a = (window.__auds || []).filter((x) => !x.paused && !x.ended); return { playing: a.length, ct: a.map((x) => `${(x.currentSrc || x.src || "").split("/").pop().slice(0, 40)}@${Math.round(x.currentTime * 10) / 10}/${Math.round((x.duration || 0) * 10) / 10}`).join(",") }; });
        while (Date.now() - tf < 30000) {
          const f = await page.evaluate(() => { const a = document.querySelector("[data-body-fold]"); const card = document.querySelector(".choice-card"); const tg = document.querySelector("[data-event-body-toggle]"); const els = [...document.querySelectorAll(".event-copy .scene-block, .event-copy .typing-container, .event-copy p, .event-body-toggle, .choice-card, .event-title")].filter((x) => { const r = x.getBoundingClientRect(); return r.height > 0 && r.bottom > 60 && r.top < innerHeight; }); return { fold: a ? a.getAttribute("data-body-fold") : null, sy: Math.round(scrollY), dh: document.documentElement.scrollHeight, H: innerHeight, cardTop: card ? Math.round(card.getBoundingClientRect().top) : null, toggleTop: tg ? Math.round(tg.getBoundingClientRect().top) : null, firstVis: els[0] ? (els[0].className || "").toString().slice(0, 40) + ":" + (els[0].innerText || "").replace(/\s+/g, " ").slice(0, 30) : null }; });
          const au = await audPlay(); Object.assign(f, au); f.t = Date.now() - t0;
          if (!prev || prev.fold !== f.fold) { log.push({ ev: "fold", ...f, prevSy: prev ? prev.sy : null, prevDh: prev ? prev.dh : null }); if (f.fold === "closed" && shots.fold < 8) { shots.fold += 1; await page.screenshot({ path: path.join(outDir, `foldafter_${tag}_${w}_${shots.fold}.png`) }); } }
          if (prev && prev.playing && !f.playing) log.push({ ev: "audio-end", ...f });
          prev = f;
          if (f.fold === "closed" && !f.playing) break;
          if (f.fold === null && Date.now() - tf > 4000) break;
          await sleep(150);
        }
        FOLD.push({ step: i, title: title0.replace(/\s+/g, " ").slice(0, 40), typingDoneMs: samples.at(-1).t, log });
        fs.writeFileSync(path.join(outDir, `fold_${tag}_${w}.json`), JSON.stringify(FOLD, null, 1)); fs.writeFileSync(path.join(outDir, `plog_${tag}_${w}.json`), JSON.stringify(await page.evaluate(() => window.__plog || []), null, 1)); }
      // rest state: card position right after it appears, then 0.6 s and 1.6 s later
      const y0 = (await page.evaluate(BAND)).cardY; await sleep(600); const y1 = (await page.evaluate(BAND)).cardY; await sleep(1000); const y2 = (await page.evaluate(BAND)).cardY;
      await page.evaluate(() => scrollTo(0, 0)); await sleep(700);
      const top = await page.evaluate(BAND);
      if ((shots.evrest || 0) < 4) { shots.evrest = (shots.evrest || 0) + 1; await page.screenshot({ path: path.join(outDir, `evrest_${tag}_${w}_${shots.evrest}.png`) }); }
      const inl = await page.evaluate(() => { const e = document.querySelector("[data-event-inline-band]"); const n = document.querySelector("[data-event-long-note]"); const rc = (x) => { if (!x) return null; const r = x.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), text: (x.innerText || "").replace(/\s+/g, " ").slice(0, 60) }; }; const ir = rc(e); let over = 0; if (e) { const br = e.getBoundingClientRect(); for (const p of document.querySelectorAll(".event-screen .scene-block .typing-container, .event-screen .event-title")) { const rr = p.getBoundingClientRect(); if (rr.width < 2 || rr.height < 2) continue; over = Math.max(over, Math.max(0, Math.min(br.bottom, rr.bottom) - Math.max(br.top, rr.top))); } } const fixed = [...document.querySelectorAll(".event-screen *, body > *")].filter((x) => { const cs = getComputedStyle(x); return (cs.position === "fixed" || cs.position === "sticky") && x.getBoundingClientRect().height > 0 && parseFloat(cs.opacity) > 0.05 && cs.visibility !== "hidden"; }).map((x) => { const r = x.getBoundingClientRect(); return { cls: (x.className || "").toString().slice(0, 50), pos: getComputedStyle(x).position, top: Math.round(r.top), h: Math.round(r.height) }; }).slice(0, 8); return { inline: ir, inlineInView: !!ir && ir.top >= 0 && ir.bottom <= innerHeight, inlineOverText: Math.round(over), longNote: rc(n), fixed }; });
      top.inl = inl;
      if (shots.rest < 5 && (top.shown || inl.inline)) { shots.rest += 1; await page.screenshot({ path: path.join(outDir, `rest_${tag}_${w}_${shots.rest}.png`) }); }
      const carry = await page.evaluate(() => { const e = document.querySelector('[data-testid="p1-route-summary"]'); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), inFirstScreen: r.top >= 0 && r.bottom <= innerHeight, text: (e.innerText || "").replace(/\s+/g, " ").slice(0, 400) }; });
      top.carry = carry;
      if (carry && (shots.carry || 0) < 3) { shots.carry = (shots.carry || 0) + 1; await page.screenshot({ path: path.join(outDir, `carrytop_${tag}_${w}_${shots.carry}.png`) }); fs.appendFileSync(path.join(outDir, `carry_${tag}_${w}.txt`), [shots.carry, i, title0.replace(/\s+/g, " ")].join(" | ") + String.fromCharCode(10)); await page.evaluate(() => document.querySelector('[data-testid="p1-route-summary"]').scrollIntoView({ block: "center" })); await sleep(400); await page.screenshot({ path: path.join(outDir, `carry_${tag}_${w}_${shots.carry}.png`) }); await page.evaluate(() => scrollTo(0, 0)); await sleep(300); }
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight)); await sleep(800);
      const end = await page.evaluate(BAND);
      await page.evaluate(() => scrollTo(0, 0)); await sleep(300);
      rest = { cardYAfter: [y0, y1, y2], cardShiftAfter: [y0, y1, y2].every((y) => y != null) ? Math.max(y0, y1, y2) - Math.min(y0, y1, y2) : null, cardOnFirstScreen: top.cardTopView != null && top.cardTopView < top.innerH, cardTopView: top.cardTopView, docH: top.docH, ox: top.ox, inl: top.inl, carry: top.carry, top: { shown: top.shown, bandH: top.bandH, bandTop: top.bandTop, textPx: top.textPx, textMax: top.textMax, lines: top.lines, ctlPx: top.ctlPx, ctlKey: top.ctlKey }, end: { shown: end.shown, textPx: end.textPx, ctlPx: end.ctlPx, ctlKey: end.ctlKey } };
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
    if (shots.battle < 4) { shots.battle += 1; await page.screenshot({ path: path.join(outDir, `battle_${tag}_${w}_${shots.battle}.png`) }); }
    const hand = await page.evaluate(() => ({ boss: document.querySelector("[data-encounter-kind]")?.getAttribute("data-encounter-kind") === "boss", pressure: (document.querySelector(".encounter-pressure strong")?.innerText ?? "").replace(/\s+/g, ""), move: document.querySelector("[data-part1-threat-move-line]")?.textContent ?? "", moveTitle: document.querySelector("[data-part1-threat-move-line]")?.getAttribute("title") ?? document.querySelector("[data-part1-threat-move-line]")?.closest("[title]")?.getAttribute("title") ?? null, guide: [...document.querySelectorAll(".battle-screen p, .bp-first-guide, [data-bp-guide]")].map((e) => (e.innerText || "").replace(/\s+/g, " ")).filter((t) => /성공하면 이탈|대응/.test(t)).slice(0, 2), cards: [...document.querySelectorAll(".bp-card")].map((e) => { const r = e.getBoundingClientRect(); return { t: (e.innerText || "").replace(/\s+/g, " ").slice(0, 260), mv: e.getAttribute("data-bp-move"), d: e.disabled, top: Math.round(r.top + scrollY), bottom: Math.round(r.bottom + scrollY), rep: e.querySelector("[data-bp-repeat]")?.getAttribute("data-bp-repeat") ?? null }; }), innerH: innerHeight }));
    if (hand.boss && shots.boss < 3) { shots.boss = (shots.boss || 0) + 1; await page.screenshot({ path: path.join(outDir, `boss_${tag}_${w}_${shots.boss}.png`) }); }
    const ovr = await page.evaluate(() => { const W = innerWidth; const out = []; for (const e of document.querySelectorAll(".part1-app *")) { const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || !e.checkVisibility?.()) continue; if (r.right > W + 1 && r.left < W) { const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); out.push({ cls: (e.className && e.className.baseVal === undefined ? String(e.className) : "").slice(0, 60), tag: e.tagName, right: Math.round(r.right), left: Math.round(r.left), own, t: own ? (e.textContent || "").trim().slice(0, 30) : "" }); } } return { W, docSW: document.documentElement.scrollWidth, n: out.length, ownText: out.filter((o) => o.own).length, sample: out.slice(0, 25) }; });
    battles.push({ step: i, ovr, head: head.slice(0, 500), auto: ai, hand });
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
fs.writeFileSync(path.join(outDir, `axe_${tag}_${w}.json`), JSON.stringify({ axeRes, hudFold, notes }, null, 1));
fs.writeFileSync(path.join(outDir, `e12_${tag}_${w}.json`), JSON.stringify({ arrivals, url, saveFile, pick, battle, errors, mapArrive, map, ending, auto, events, battles }, null, 1));
const ev = events.filter((e) => e.rest);
console.log(tag, w, "events", ev.length, "held", ev.filter((e) => e.typing.heldSamples > 0).length, "cardFirstScreen", ev.filter((e) => e.rest.cardOnFirstScreen).length, "shiftTypingMax", Math.max(0, ...ev.map((e) => e.typing.cardShiftWhileTyping)), "shiftAfterMax", Math.max(0, ...ev.map((e) => e.rest.cardShiftAfter ?? 0)), "bandTextMaxRest", Math.max(0, ...ev.map((e) => e.rest.top.textPx)), "bandTextMaxTyping", Math.max(0, ...ev.map((e) => e.typing.bandTextMaxTyping)), "ctlRest", Math.max(0, ...ev.map((e) => Math.max(e.rest.top.ctlPx, e.rest.end.ctlPx))), "auto", JSON.stringify({ c: auto.clicks, taps: auto.cardTaps, stops: auto.stops.length }), "ending", ending?.h1, "errors", errors.length);
await browser.close();
console.log("finished");
