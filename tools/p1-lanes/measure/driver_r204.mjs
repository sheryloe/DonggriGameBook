// driver_r204: driver_coach_r195m.mjs (coach counts, maps.json, result blocks) + the r199 per-frame map-node overlap counter (summary.rafOverlap). Measurement only.
// GENERATED from driver_scan.mjs by r195m: adds a MutationObserver counting coach-line instances (coach_appearances.json). Everything else is unchanged.
// Gamer-perspective driver: real UI clicks, per-step measurements. Usage: node driver.mjs cfg.json
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const cfg = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const {
  name, w, h, steps = 500, strategy = "first", battle = "first", url, outRoot = ".",
  patch = null, snapshotOnChapter = true, stopOnFailure = false, stopAtScreen = null, maxMinutes = 40,
  prologueOnly = false, skipPrologue = false, heal = false, prefer = [], afterPrologueSteps = null, dpr = 1, shotEvery = 40, lcp = false, noPrologueWait = false,
} = cfg;
const out = path.join(outRoot, name);
fs.mkdirSync(out, { recursive: true });
const log = fs.createWriteStream(path.join(out, "steps.jsonl"));
const SAVE_KEY = "donggri-part1-survival-save-v1";

const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr });
const page = await ctx.newPage();

const issues = { console: [], pageerror: [], http: [], failed: [], aborted: [], media: [] };
page.on("console", (m) => { if (m.type() === "error") issues.console.push({ t: Date.now(), text: m.text().slice(0, 300) }); });
page.on("pageerror", (e) => issues.pageerror.push({ t: Date.now(), text: String(e.message).slice(0, 300) }));
page.on("response", (r) => { if (r.status() >= 400) issues.http.push({ status: r.status(), url: r.url() }); });
page.on("requestfailed", (r) => {
  const f = r.failure()?.errorText ?? "";
  (f.includes("ABORTED") ? issues.aborted : issues.failed).push({ url: r.url(), f });
});

await page.addInitScript(({ patchValue, saveKey }) => {
  window.__aud = { plays: [], errors: [], ended: 0, meta: {}, nodes: { buf: 0, osc: 0 } };
  // r199: every animation frame, map node cards (.map-canvas .map-node) overlapping by more than 2px in both axes are counted.
  window.__ovf = { frames: 0, hits: {} };
  const ovfTick = () => {
    window.__ovf.frames++;
    const els = document.querySelectorAll(".map-canvas .map-node");
    if (els.length > 1) {
      const n = [...els].map((el) => { const r = el.getBoundingClientRect(); return { id: el.getAttribute("data-map-node-id"), x: r.x, y: r.y, w: r.width, h: r.height }; });
      for (let i = 0; i < n.length; i++) for (let j = i + 1; j < n.length; j++) {
        const a = n[i], b = n[j]; const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (ox > 2 && oy > 2) { const k = a.id + "|" + b.id; const e = (window.__ovf.hits[k] ||= { n: 0, ox: 0, oy: 0, ha: Math.round(a.h), hb: Math.round(b.h) }); e.n++; e.ox = Math.max(e.ox, Math.round(ox)); e.oy = Math.max(e.oy, Math.round(oy)); }
      }
    }
    requestAnimationFrame(ovfTick);
  };
  requestAnimationFrame(ovfTick);
  window.__leaks = {};
  // r195m: count every distinct DOM instance of the three first-time coach lines (choice / battle / map) with time and screen.
  window.__coachApp = []; window.__coachT0 = performance.now(); window.__coachSeenEls = new WeakSet();
  const COACH_SEL = { choice: "[data-part1-choice-coach]", battle: "[data-part1-battle-note]", map: "[data-part1-map-note]" };
  const coachScan = (root) => { for (const [kind, sel] of Object.entries(COACH_SEL)) { const els = root.matches && root.matches(sel) ? [root] : []; if (root.querySelectorAll) els.push(...root.querySelectorAll(sel)); for (const el of els) { if (window.__coachSeenEls.has(el)) continue; window.__coachSeenEls.add(el); const scr = document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? "NONE"; window.__coachApp.push({ kind, t: Math.round(performance.now() - window.__coachT0), screen: scr, text: (el.textContent || "").slice(0, 60) }); } } };
  new MutationObserver((muts) => { for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) coachScan(n); }).observe(document, { childList: true, subtree: true });

  setInterval(() => { try { const t = (document.body?.innerText ?? ""); const re = /(CH0[0-9]|플래그|이벤트|flag:|EV_[A-Z0-9_]+|npc_[a-z_]+|itm_[a-z_0-9]+|undefined|NaN|\[object|\bnull\b)/g; let m; const scr = document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? "NONE"; while ((m = re.exec(t))) { const k = scr + "|" + m[1] + "|" + t.slice(Math.max(0, m.index - 24), m.index + 30).replace(/\s+/g, " "); if (Object.keys(window.__leaks).length < 400) window.__leaks[k] = (window.__leaks[k] ?? 0) + 1; } } catch {} }, 400);
  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    const src = this.currentSrc || this.src;
    if (!this.__hooked) {
      this.__hooked = true;
      this.addEventListener("error", () => window.__aud.errors.push({ src: this.currentSrc || this.src, err: "media-error", code: this.error && this.error.code }));
      this.addEventListener("ended", () => { window.__aud.ended += 1; });
      this.addEventListener("loadedmetadata", () => { window.__aud.meta[this.currentSrc || this.src] = this.duration; });
    }
    window.__aud.plays.push({ src, t: Math.round(performance.now()) });
    const p = origPlay.apply(this, arguments);
    if (p && p.catch) p.catch((e) => window.__aud.errors.push({ src, err: String(e && e.name) + ":" + String(e && e.message).slice(0, 80), t: Math.round(performance.now()) }));
    return p;
  };
  const AC = window.AudioContext || window.webkitAudioContext;
  if (AC) {
    const cb = AC.prototype.createBufferSource; const co = AC.prototype.createOscillator;
    AC.prototype.createBufferSource = function () { window.__aud.nodes.buf += 1; return cb.apply(this, arguments); };
    AC.prototype.createOscillator = function () { window.__aud.nodes.osc += 1; return co.apply(this, arguments); };
  }
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lcp = Math.round(e.startTime); }).observe({ type: "largest-contentful-paint", buffered: true }); } catch {}
  if (patchValue && !sessionStorage.getItem("__patched")) {
    localStorage.setItem(saveKey, patchValue);
    sessionStorage.setItem("__patched", "1");
  }
}, { patchValue: patch ? buildPatch(patch) : null, saveKey: SAVE_KEY });

function buildPatch(p) {
  const raw = fs.readFileSync(p.file, "utf8");
  const obj = JSON.parse(raw);
  const st = obj.state ?? obj;
  if (p.stats) Object.assign(st.stats, p.stats);
  if (p.set) for (const [k, v] of Object.entries(p.set)) st[k] = v;
  return JSON.stringify(obj);
}

// ---- in-page probes ----
const PROBE = `(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const tx = (el) => (el.innerText || "").replace(/\\s+/g, " ").trim();
  const app = document.querySelector(".part1-app");
  const screen = app ? app.getAttribute("data-screen-id") : null;
  const q = (sel) => [...document.querySelectorAll(sel)].filter(vis);
  const dlg = q('[role="dialog"]').map((d) => ({ t: tx(d).slice(0, 80), btns: [...d.querySelectorAll("button")].map((b) => tx(b).slice(0, 30)) }));
  return {
    screen,
    h: q("h1,h2").map((e) => tx(e).slice(0, 60)).slice(0, 3),
    hud: (() => { const e = document.querySelector(".hud-container"); return e ? tx(e).slice(0, 220) : ""; })(),
    dlg,
    launcher: q(".ch01-decision-launcher").map((b) => ({ t: tx(b), d: b.disabled })),
    reveal: q(".event-reveal-skip").length,
    choices: q(".choice-card").map((b, i) => ({ i, id: b.getAttribute("data-choice-id"), en: !b.disabled && !b.classList.contains("is-unavailable"), t: tx(b).slice(0, 140) })),
    cards: q(".bp-card").map((b, i) => ({ i, d: b.disabled, t: tx(b).slice(0, 160) })),
    recov: q(".bp-recovery-card").map((b) => ({ d: b.disabled, t: tx(b).slice(0, 100) })),
    outcome: q('[data-testid="outcome-progression-control"]').map((b) => ({ d: b.disabled, t: tx(b).slice(0, 60) })),
    primary: q("button.primary-action").map((b, i) => ({ i, d: b.disabled, t: tx(b).slice(0, 50) })),
    secondary: q("button.secondary-action").map((b, i) => ({ i, d: b.disabled, t: tx(b).slice(0, 50) })),
    nodes: q("button[data-map-node-id]").map((b, i) => ({ i, id: b.getAttribute("data-map-node-id"), cls: b.className.replace(/tactical-frame|map-node/g, "").trim(), d: b.disabled || b.getAttribute("aria-disabled") === "true", cur: b.classList.contains("current"), vis: b.classList.contains("visited"), reach: b.classList.contains("reachable"), tgt: b.getAttribute("data-travel-target") === "true", t: tx(b).slice(0, 110) })),
    enter: q(".prologue-sequence__enter").length, play: q(".prologue-sequence__play").length, skip: q(".prologue-sequence__skip").length,
    main: tx(document.querySelector("#part1-main") || document.body).slice(0, 400),
  };
})()`;

const METRICS = `(() => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const tx = (el) => (el.innerText || el.getAttribute("aria-label") || "").replace(/\\s+/g, " ").trim();
  const key = (el) => (el.className && el.className.toString ? el.className.toString().split(" ").slice(0, 3).join(".") : el.tagName) + "|" + tx(el).slice(0, 36);
  const iw = window.innerWidth;
  const de = document.documentElement;
  const out = { overflowX: Math.max(de.scrollWidth, document.body.scrollWidth) - iw, small: [], clipped: [], toasts: [], hudTop: null, brokenImg: 0, docH: Math.max(de.scrollHeight, document.body.scrollHeight) };
  const act = [...document.querySelectorAll("button, a[href], [role=button], summary, input, select")].filter(vis);
  for (const el of act) {
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight * 3) continue;
    // layout size (offset*), not the transformed rect: a button caught mid-entry animation (scale 0.985) measured 43.6 and counted as small
    const ow = el.offsetWidth || r.width, oh = el.offsetHeight || r.height;
    if (ow < 44 || oh < 44) out.small.push({ k: key(el), w: Math.round(ow), h: Math.round(oh) });
  }
  for (const el of document.querySelectorAll("*")) {
    if (!el.children.length && el.textContent && el.textContent.trim()) {
      const s = getComputedStyle(el);
      if (s.display === "none" || s.visibility === "hidden") continue;
      if (el.classList.contains("sr-only") || el.clientWidth <= 2) continue;
      if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0 && (s.textOverflow === "ellipsis" || s.overflow === "hidden" || s.overflowX === "hidden")) out.clipped.push({ k: key(el), sw: el.scrollWidth, cw: el.clientWidth, ellipsis: s.textOverflow === "ellipsis" });
    }
  }
  const heads = [...document.querySelectorAll("h1,h2,h3,.glitch-text,.choice-card,.bp-card,.map-node")].filter(vis);
  for (const el of document.querySelectorAll('[class*="toast"], [role="status"][class*="route"], [class*="route-"][class*="notice"]')) {
    if (!vis(el)) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 40) continue;
    const hits = [];
    for (const hd of heads) {
      if (el.contains(hd) || hd.contains(el)) continue;
      const b = hd.getBoundingClientRect();
      const ix = Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left));
      const iy = Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top));
      if (ix * iy > 200) hits.push(tx(hd).slice(0, 30) + "(" + Math.round(ix * iy) + ")");
    }
    out.toasts.push({ k: key(el), x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), hits: hits.slice(0, 4) });
  }
  const hud = document.querySelector(".hud-container");
  if (hud) { const r = hud.getBoundingClientRect(); out.hudTop = Math.round(r.top); out.hudH = Math.round(r.height); }
  for (const img of document.images) { if (img.complete && img.naturalWidth === 0 && vis(img)) out.brokenImg += 1; }
  return out;
})()`;

const agg = { overflow: [], small: new Map(), clipped: new Map(), toasts: new Map(), hudTopNeg: [], broken: 0, docHMax: {} };
function addAgg(m, step, screen) {
  if (m.overflowX > 1) agg.overflow.push({ step, screen, by: m.overflowX });
  for (const s of m.small) { const k = screen + "::" + s.k; if (!agg.small.has(k)) agg.small.set(k, { ...s, n: 0, step }); agg.small.get(k).n++; }
  for (const s of m.clipped) { const k = screen + "::" + s.k; if (!agg.clipped.has(k)) agg.clipped.set(k, { ...s, n: 0, step }); agg.clipped.get(k).n++; }
  for (const t of m.toasts) { const k = screen + "::" + t.k; if (!agg.toasts.has(k)) agg.toasts.set(k, { ...t, n: 0, step, overlapN: 0 }); const e = agg.toasts.get(k); e.n++; if (t.hits.length) { e.overlapN++; e.lastHits = t.hits; e.lastRect = [t.x, t.y, t.w, t.h]; } }
  if (m.hudTop !== null && m.hudTop < 0) agg.hudTopNeg.push({ step, screen, top: m.hudTop, hudH: m.hudH });
  agg.broken += m.brokenImg;
  agg.docHMax[screen] = Math.max(agg.docHMax[screen] ?? 0, m.docH);
}

const shotSeen = new Set();
const cardSeen = new Set(); const cardLog = []; const mapLog = []; const battleSettle = []; const battleFrames = []; const wordBreakLog = []; const coachLog = [];
async function shot(tag, full = false) {
  try { await page.screenshot({ path: path.join(out, `${tag}.png`), fullPage: full }); } catch (e) { /* ignore */ }
}
const sleep = (ms) => page.waitForTimeout(ms);
const startT = Date.now();
const rec = (o) => log.write(JSON.stringify({ t: Date.now() - startT, ...o }) + "\n");

await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
await sleep(700);
await shot("00_title");
const titleM = await page.evaluate(METRICS); addAgg(titleM, 0, "TITLE");
rec({ ev: "title", metrics: { ...titleM, small: titleM.small.length, clipped: titleM.clipped.length } });

const prepWaits = []; let restsHere = 0; let prevScreen = null; let prepCount = 0; let prepStart = 0; let step = 0; let softlockCount = 0; let lastSig = ""; let sameCount = 0; let chapterNow = null; const chaptersSeen = new Set();
let prologueMs = null; let prologueClicked = null; const events = []; const battleLog = [];
let lastBattleSnap = null; let curBattle = null; const stepsByScreen = {};
let result = { ended: null }; let ovfFrames = 0; const ovfHits = [];

async function click(locator, desc, timeout = 4000) {
  try { await locator.click({ timeout }); return true; }
  catch (e) { rec({ ev: "clickfail", desc, err: String(e.message).split("\n")[0].slice(0, 160) }); events.push({ kind: "clickfail", desc, step }); return false; }
}

function parseChance(t) { const m = /성공\s*(\d+)\s*%/.exec(t); return m ? Number(m[1]) : null; }

while (step < steps && (Date.now() - startT) < maxMinutes * 60000) {
  const p = await page.evaluate(PROBE);
  { const o = await page.evaluate(() => { const r = window.__ovf; if (!r) return null; const c = { frames: r.frames, hits: r.hits }; r.frames = 0; r.hits = {}; return c; }).catch(() => null); if (o) { ovfFrames += o.frames; for (const [k, v] of Object.entries(o.hits)) ovfHits.push({ step, chapter: chapterNow, pair: k, ...v }); } }
  const sig = JSON.stringify([p.screen, p.h, p.choices.map((c) => c.t), p.cards.map((c) => c.t), p.nodes.length, p.primary.map((b) => b.t), p.outcome.length]);
  if (sig === lastSig) sameCount++; else { sameCount = 0; lastSig = sig; }
  const screen = p.screen ?? "NONE";
  if (screen !== prevScreen) { if (screen === "SAFEHOUSE") restsHere = 0; prevScreen = screen; }
  const injM = /부상 누적\s*(\d+)\s*%/.exec(p.hud); const injury = injM ? Number(injM[1]) : 0;
  const stamM = /기력\s*(\d+)/.exec(p.hud); const stamina = stamM ? Number(stamM[1]) : 100;
  if (/장면을 준비하고 있습니다/.test(p.main) && screen !== "PROLOGUE") {
    prepCount++;
    if (prepCount === 1) prepStart = Date.now();
    if (prepCount < 60) { await sleep(250); continue; }
    if (prepCount === 60) { rec({ ev: "stuck-preparing", step, screen }); events.push({ kind: "stuck-preparing", step, screen }); await shot(`stuckprep_${step}`); }
  } else if (prepCount > 0) { prepWaits.push({ ms: Date.now() - prepStart, screen, step }); prepCount = 0; }

  // chapter detection from HUD or headings
  const mch = /제\s*([1-5])\s*장/.exec(p.hud + " " + p.h.join(" "));
  if (mch && ("CH0" + mch[1]) !== chapterNow) {
    chapterNow = "CH0" + mch[1];
    if (!chaptersSeen.has(chapterNow)) {
      chaptersSeen.add(chapterNow);
      rec({ ev: "chapter", chapter: chapterNow, step, screen });
      events.push({ kind: "chapter", chapter: chapterNow, step, screen });
      if (snapshotOnChapter) {
        const sv = await page.evaluate((k) => localStorage.getItem(k), SAVE_KEY);
        if (sv) fs.writeFileSync(path.join(out, `save_${chapterNow}.json`), sv);
      }
    }
  }
  if (!shotSeen.has(screen + (chapterNow ?? "")) || (step % shotEvery === 0 && sameCount === 0)) await sleep(550);
  if (!shotSeen.has(screen + (chapterNow ?? ""))) { shotSeen.add(screen + (chapterNow ?? "")); await shot(`k_${String(step).padStart(4, "0")}_${screen}_${chapterNow ?? "x"}`, screen === "RESULT"); }
  else if (step % shotEvery === 0 && sameCount === 0) await shot(`s_${String(step).padStart(4, "0")}_${screen}`);

  // tall event screens: dump the block heights so a density lane can see what is tall (only when the document is > 2,000px)
  if (screen === "EVENT") {
    try {
      const dump = await page.evaluate(() => { const root = document.querySelector(".event-layout") ?? document.querySelector(".event-screen"); if (!root) return null; const docH = document.documentElement.scrollHeight; if (docH < 2000) return null; const rows = []; const walk = (el, d) => { for (const c of [...el.children]) { const r = c.getBoundingClientRect(); if (r.height > 60) rows.push({ d, tag: c.tagName.toLowerCase(), cls: (c.className?.toString() ?? "").slice(0, 60), h: Math.round(r.height), text: (c.innerText ?? "").replace(/\s+/g, " ").slice(0, 40) }); if (d < 2) walk(c, d + 1); } }; walk(root, 0); return { docH, title: document.querySelector(".event-copy h1, .event-copy h2")?.textContent?.trim() ?? "", rows }; });
      if (dump && !shotSeen.has("evdump_" + dump.title + dump.docH)) { shotSeen.add("evdump_" + dump.title + dump.docH); fs.writeFileSync(path.join(out, `event_tall_${String(step).padStart(4, "0")}.json`), JSON.stringify(dump, null, 1)); }
    } catch (e) { /* ignore */ }
  }
  const m = await page.evaluate(METRICS); addAgg(m, step, screen);
  if (!shotSeen.has("wb_" + screen + "_" + (chapterNow ?? "x") + "_" + p.h.join("|"))) {
    shotSeen.add("wb_" + screen + "_" + (chapterNow ?? "x") + "_" + p.h.join("|"));
    try {
      const wb = await page.evaluate(() => {
        const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
        const res = [];
        for (const el of document.querySelectorAll("h1, h2, h3, .glitch-text, .choice-card strong, .map-node strong")) {
          if (!vis(el)) continue;
          let broken = 0; let prev = null; let prevNode = null; const text = [];
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let n; while ((n = walker.nextNode())) {
            const t = n.nodeValue;
            for (let i = 0; i < t.length; i++) {
              if (/\s/.test(t[i])) { prev = null; prevNode = null; continue; }
              const rg = document.createRange(); rg.setStart(n, i); rg.setEnd(n, i + 1);
              const rc = rg.getClientRects()[0]; if (!rc) continue;
              if (prev && prevNode === n && rc.top - prev.top > prev.height * 0.6 && Math.abs(rc.left - prev.left) > 2) broken++;
              prev = rc; prevNode = n;
            }
          }
          if (broken) res.push({ t: (el.innerText || "").replace(/\s+/g, " ").slice(0, 40), broken, ws: getComputedStyle(el).wordBreak });
        }
        return res;
      });
      if (wb.length) wordBreakLog.push({ step, screen, chapter: chapterNow, wb });
    } catch (e) { /* ignore */ }
  }
  if (screen === "BATTLE") {
    try {
      const bs = await page.evaluate(() => {
        const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
        const st = document.querySelector(".encounter-settlement");
        const r = st && vis(st) ? st.getBoundingClientRect() : null;
        const pill = document.querySelector(".encounter-location, .encounter-place, [class*=place-pill], [class*=location-pill]");
        const cards = [...document.querySelectorAll(".bp-card")].filter(vis).map((c) => Math.round(c.getBoundingClientRect().height));
        return { settle: r ? { top: Math.round(r.top), bottom: Math.round(r.bottom), h: Math.round(r.height), vh: innerHeight, sy: Math.round(scrollY), t: st.innerText.replace(/\s+/g, " ").slice(0, 240) } : null, cards, docH: document.documentElement.scrollHeight, vh: innerHeight };
      });
      if (bs.settle && !battleSettle.some((x) => x.t === bs.settle.t)) battleSettle.push({ step, chapter: chapterNow, ...bs.settle });
      if (bs.cards.length && battleFrames.length < 6) battleFrames.push({ step, chapter: chapterNow, cards: bs.cards, docH: bs.docH, vh: bs.vh });
    } catch (e) { /* ignore */ }
  }
  if (screen === "DEADLINE_CONSEQUENCE" || screen === "FAILURE") {
    try { const tkey = "dump_" + screen + "_" + step; if (!shotSeen.has(tkey)) { shotSeen.add(tkey); fs.writeFileSync(path.join(out, tkey + ".txt"), await page.evaluate(() => document.body.innerText)); await shot(tkey, true); } } catch (e) { /* ignore */ }
  }
  if (screen === "EVENT") {
    try { const coach = await page.evaluate(() => { const e = document.querySelector("[data-part1-choice-coach]"); return e ? (e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 120) : null; }); if (coach) coachLog.push({ step, chapter: chapterNow, coach }); } catch (e) { /* ignore */ }
  }
  if (screen === "CHAPTER_MAP") {
    try {
      const mp = await page.evaluate(() => {
        const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
        const tx = (el) => (el?.innerText ?? "").replace(/\s+/g, " ").trim();
        const nodes = [...document.querySelectorAll("button[data-map-node-id]")].filter(vis);
        const rects = nodes.map((n) => { const b = n.getBoundingClientRect(); return { x: b.x, y: b.y + scrollY, w: b.width, h: b.height }; });
        let overlaps = 0; for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) { const a = rects[i], b = rects[j]; if (Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 2 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 2) overlaps++; }
        const why = [...document.querySelectorAll(".map-node-key-why")].map((e) => ({ cut: e.scrollHeight > e.clientHeight + 1, lines: Math.round(e.clientHeight / (parseFloat(getComputedStyle(e).lineHeight) || 16)), t: tx(e).slice(0, 80) }));
        const costs = nodes.map((n) => { const t = tx(n); return { id: n.getAttribute("data-map-node-id"), h: Math.round(n.getBoundingClientRect().height), w: Math.round(n.getBoundingClientRect().width), dis: n.disabled || n.getAttribute("aria-disabled") === "true", hasHours: /\d+\s*시간/.test(t), hasDeadlineAfter: /기한/.test(t), t: t.slice(0, 200) }; });
        const hudChips = [...document.querySelectorAll(".hud-container .status-chip")].map((c) => ({ t: tx(c).slice(0, 20), w: Math.round(c.getBoundingClientRect().width), cut: c.scrollWidth > c.clientWidth + 1 }));
        const canvas = document.querySelector(".map-canvas")?.getBoundingClientRect();
        const lockedThumbs = [...document.querySelectorAll("button[data-map-node-id]")].filter((n) => n.disabled || n.getAttribute("aria-disabled") === "true").length;
        return {
          docH: Math.max(document.documentElement.scrollHeight, document.body.scrollHeight), canvasH: Math.round(canvas?.height ?? 0), nodes: nodes.length, overlaps,
          nextAction: tx(document.querySelector(".map-primary-action-detail")?.closest("section, div, p") ?? document.querySelector(".map-primary-action-detail")).slice(0, 220),
          nextEyebrow: [...document.querySelectorAll(".eyebrow")].filter((e) => /다음 행동|다음 목표/.test(e.innerText)).length,
          goalLine: /다음 목표|이동 목표/.test(document.body.innerText),
          research: [...document.querySelectorAll("[data-map-node-research-preview]")].map((e) => tx(e).slice(0, 80)),
          hudText: tx(document.querySelector(".hud-container")).slice(0, 240), hudChips, hudH: Math.round(document.querySelector(".hud-container")?.getBoundingClientRect().height ?? 0),
          why, costs, routeHelp: tx(document.querySelector("#map-route-help")).slice(0, 200), lockedN: lockedThumbs,
          btnLabels: [...document.querySelectorAll("button")].filter(vis).map((b) => tx(b).slice(0, 24)).filter((t) => /현재 위치|탈출|이동 목표|열기/.test(t)),
          exitHeld: !!document.querySelector("[data-exit-state=held]"),
        };
      });
      if (!mapLog.some((x) => x.sig === JSON.stringify([mp.nextAction, mp.research, mp.nodes, mp.hudText]))) mapLog.push({ step, chapter: chapterNow, sig: JSON.stringify([mp.nextAction, mp.research, mp.nodes, mp.hudText]), ...mp });
    } catch (e) { /* ignore */ }
  }
  if ((screen === "EVENT" && p.choices.length) || screen === "BATTLE") {
    try {
      const cs = await page.evaluate((scr) => {
        const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
        const num = (t) => (t.match(/[+\-−]?\d+(?:[.,]\d+)?/g) ?? []).length;
        if (scr === "EVENT") return [...document.querySelectorAll(".choice-card")].filter(vis).map((c) => {
          const label = c.querySelector("strong")?.innerText ?? "";
          const chips = [...c.querySelectorAll(".choice-chip")].filter((x) => vis(x) && !x.classList.contains("choice-chip-extra"));
          const allChips = c.querySelectorAll(".choice-chip").length;
          const vt = (c.innerText ?? "").replace(/\s+/g, " ").trim();
          return { id: c.getAttribute("data-choice-id"), label, labelLen: [...label].length, labelDigits: /\d/.test(label), h: Math.round(c.getBoundingClientRect().height), chipsShown: chips.length, chipsAll: allChips, numTokens: num(vt.replace(label, "")), failLine: /실패하면|위험/.test(vt), closes: /닫히|닫는|되돌릴 수 없/.test(vt), enabled: !c.disabled, t: vt.slice(0, 220) };
        });
        return [...document.querySelectorAll(".bp-card")].filter(vis).map((c) => { const vt = (c.innerText ?? "").replace(/\s+/g, " ").trim(); return { id: "bp", h: Math.round(c.getBoundingClientRect().height), numTokens: num(vt), t: vt.slice(0, 220) }; });
      }, screen);
      for (const c of cs) { const key = screen + "|" + chapterNow + "|" + c.id + "|" + c.t.slice(0, 40); if (!cardSeen.has(key)) { cardSeen.add(key); cardLog.push({ step, screen, chapter: chapterNow, ...c }); } }
    } catch (e) { /* ignore */ }
  }
  if (m.overflowX > 1 || m.hudTop < 0) { const key = `ov_${screen}_${step}`; if (!shotSeen.has(key) && shotSeen.size < 400) { shotSeen.add(key); await shot(`anom_${String(step).padStart(4, "0")}_${screen}`); } }

  // overlays
  if (p.dlg.length) {
    const d = p.dlg[0];
    rec({ ev: "dialog", step, screen, d });
    events.push({ kind: "dialog", step, screen, t: d.t });
    await shot(`dlg_${String(step).padStart(4, "0")}`);
    const btn = page.locator('[role="dialog"] button').first();
    if (await click(btn, "dialog:" + d.btns[0])) { await sleep(300); continue; }
  }

  let acted = null; let desc = "";
  if (screen === "PROLOGUE") {
    if (p.enter) {
      if (prologueMs === null) { prologueMs = Date.now() - startT; rec({ ev: "prologue-enter-visible", ms: prologueMs }); await shot("01_prologue_end"); }
      if (prologueOnly && stopAtScreen === "PROLOGUE_END") { result.ended = "prologue-end"; break; }
      acted = await click(page.locator(".prologue-sequence__enter"), "prologue-enter"); desc = "prologue-enter";
    } else if (p.play) {
      prologueClicked = Date.now() - startT;
      acted = await click(page.locator(".prologue-sequence__play"), "prologue-play"); desc = "prologue-play";
    } else if (skipPrologue && p.skip) {
      acted = await click(page.locator(".prologue-sequence__skip"), "prologue-skip"); desc = "prologue-skip";
    } else {
      // beats playing: record beat headings
      const last = events.at(-1);
      if (!last || last.kind !== "beat" || last.t !== p.h[0]) { events.push({ kind: "beat", t: p.h[0], ms: Date.now() - startT }); if (events.filter((e) => e.kind === "beat").length <= 8) await shot(`beat_${events.filter((e) => e.kind === "beat").length}`); }
      await sleep(700); continue;
    }
  } else if (screen === "BRIEFING") {
    const b = p.primary.find((x) => !x.d);
    if (b) { acted = await click(page.locator("button.primary-action").nth(b.i), "briefing:" + b.t); desc = "briefing:" + b.t; }
  } else if (screen === "EVENT") {
    const en = p.choices.filter((c) => c.en);
    if (p.launcher.length && !p.launcher[0].d && !en.length) { acted = await click(page.locator(".ch01-decision-launcher"), "launcher"); desc = "launcher"; }
    else if (en.length) {
      let pick = en[0];
      const pf = en.find((c) => prefer.includes(c.id)); if (pf) pick = pf;
      if (!pf && strategy === "second" && en.length > 1) pick = en[1];
      if (strategy === "last") pick = en.at(-1);
      acted = await click(page.locator(".choice-card").nth(pick.i), "choice:" + pick.id); desc = `choice:${pick.id}|${pick.t.slice(0, 40)}`;
    } else if (p.outcome.length && !p.outcome[0].d) { acted = await click(page.locator('[data-testid="outcome-progression-control"]'), "outcome"); desc = "outcome"; }
    else if (p.reveal && sameCount > 6) { acted = await click(page.locator(".event-reveal-skip"), "reveal-skip"); desc = "reveal-skip"; }
    else if (p.primary.find((x) => !x.d)) { const b = p.primary.find((x) => !x.d); acted = await click(page.locator("button.primary-action").nth(b.i), "event-primary:" + b.t); desc = "event-primary:" + b.t; }
  } else if (screen === "BATTLE") {
    const aff = p.cards.filter((c) => !c.d);
    if (aff.length) {
      let pick = aff[0];
      if (heal && injury >= 50) { const tie = aff.find((c) => /상처를 묶고/.test(c.t)); if (tie) pick = tie; }
      if (battle === "low") pick = aff.reduce((a, b) => ((parseChance(b.t) ?? 100) < (parseChance(a.t) ?? 100) ? b : a), aff[0]);
      if (battle === "high") pick = aff.reduce((a, b) => ((parseChance(b.t) ?? 0) > (parseChance(a.t) ?? 0) ? b : a), aff[0]);
      const before = await page.evaluate(() => (document.querySelector("#part1-main")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 900));
      acted = await click(page.locator(".bp-card").nth(pick.i), "battle-card"); desc = `battle:${pick.t.slice(0, 60)}`;
      await sleep(250);
      const after = await page.evaluate(() => (document.querySelector("#part1-main")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 900));
      battleLog.push({ step, pick: pick.t.slice(0, 120), before: before.slice(0, 500), after: after.slice(0, 500) });
    } else if (p.recov.length && !p.recov[0].d) { acted = await click(page.locator(".bp-recovery-card"), "battle-recov"); desc = "battle-recov"; }
    else if (p.primary.find((x) => !x.d)) { const b = p.primary.find((x) => !x.d); acted = await click(page.locator("button.primary-action").nth(b.i), "battle-primary:" + b.t); desc = "battle-primary:" + b.t; }
  } else if (screen === "CHAPTER_MAP") {
    const opt = p.nodes.filter((n) => !n.d && n.reach);
    const tgt = opt.find((n) => n.tgt);
    const fresh = opt.filter((n) => !n.cur && !n.vis && !/남은 일 없음/.test(n.t));
    const notSpent = opt.filter((n) => !/남은 일 없음/.test(n.t));
    let pick = tgt ?? fresh[0] ?? notSpent.find((n) => !n.cur) ?? opt.find((n) => !n.cur) ?? opt[0];
    if (strategy === "second" && !tgt && fresh.length > 1) pick = fresh[1];
    if (pick) { acted = await click(page.locator("button[data-map-node-id]").nth(pick.i), "node:" + pick.id); desc = `node:${pick.id}|${pick.t.slice(0, 40)}`; }
    else if (p.primary.find((x) => !x.d)) { const b = p.primary.find((x) => !x.d); acted = await click(page.locator("button.primary-action").nth(b.i), "map-primary:" + b.t); desc = "map-primary:" + b.t; }
  } else if (screen === "SAFEHOUSE") {
    const restCards = p.choices.filter((c) => c.en);
    if (heal && (injury >= 25 || stamina < 40) && restCards.length && restsHere < 2) {
      const pickR = restCards.find((c) => /치료|응급/.test(c.t)) ?? restCards[0];
      restsHere++;
      acted = await click(page.locator(".choice-card").nth(pickR.i), "rest"); desc = "rest:" + pickR.t.slice(0, 40);
    }
    const pr = acted ? null : p.primary.find((x) => !x.d);
    if (acted) { /* rested */ }
    else if (pr) { acted = await click(page.locator("button.primary-action").nth(pr.i), "safehouse-primary:" + pr.t); desc = "safehouse-primary:" + pr.t; }
    else { const sc = p.secondary.find((x) => /지도로 나가기/.test(x.t)); if (sc) { acted = await click(page.locator("button.secondary-action").nth(sc.i), "safehouse-exit"); desc = "safehouse-exit"; } }
  } else if (screen === "DEADLINE_CONSEQUENCE") {
    const pr = p.primary.find((x) => !x.d);
    if (pr) { acted = await click(page.locator("button.primary-action").nth(pr.i), "deadline-continue"); desc = "deadline:" + pr.t; }
  } else if (screen === "RESULT") {
    const pr = p.primary.find((x) => !x.d && !/최종 기록 전체 보기|저장 다시 시도/.test(x.t));
    if (pr) {
      if (!shotSeen.has("result_full_" + chapterNow)) { shotSeen.add("result_full_" + chapterNow); await sleep(2500); await shot(`result_full_${chapterNow}_${step}`, true);
        // block heights of the result screen (children of the layout, then their children) so a density lane can see what is tall
        try { fs.writeFileSync(path.join(out, `result_blocks_${chapterNow}.json`), JSON.stringify(await page.evaluate(() => { const root = document.querySelector(".result-layout") ?? document.querySelector(".result-screen"); const rows = []; const walk = (el, depth) => { for (const c of [...el.children]) { const r = c.getBoundingClientRect(); if (r.height > 30) rows.push({ d: depth, tag: c.tagName.toLowerCase(), cls: (c.className?.toString() ?? "").slice(0, 60), y: Math.round(r.top + scrollY), h: Math.round(r.height), text: (c.innerText ?? "").replace(/\s+/g, " ").slice(0, 50) }); if (depth < 1) walk(c, depth + 1); } }; if (root) walk(root, 0); return { docH: document.documentElement.scrollHeight, rows }; }), null, 1)); } catch (e) { /* ignore */ }
      }
      acted = await click(page.locator("button.primary-action").nth(pr.i), "result-advance:" + pr.t); desc = "result-advance:" + pr.t;
    } else {
      // last chapter: ending screen
      if (!shotSeen.has("ending")) { shotSeen.add("ending"); await sleep(3000); await shot("ending_full", true); fs.writeFileSync(path.join(out, "ending_text.txt"), await page.evaluate(() => document.body.innerText)); }
      if (sameCount > 3) { result.ended = "ending-reached"; break; }
      await sleep(800); continue;
    }
  } else if (screen === "FAILURE") {
    if (!shotSeen.has("failure" + step)) { shotSeen.add("failure" + step); await sleep(1500); await shot(`failure_${String(step).padStart(4, "0")}`, true); fs.writeFileSync(path.join(out, `failure_${step}.txt`), await page.evaluate(() => document.body.innerText)); events.push({ kind: "failure", step }); }
    if (stopOnFailure) { result.ended = "failure"; break; }
    const pr = p.primary.find((x) => !x.d);
    if (pr) { acted = await click(page.locator("button.primary-action").nth(pr.i), "failure-primary:" + pr.t); desc = "failure:" + pr.t; }
  } else {
    await sleep(600);
  }

  if (acted) {
    step++; stepsByScreen[screen] = (stepsByScreen[screen] ?? 0) + 1;
    rec({ ev: "step", step, screen, h: p.h[0], chapter: chapterNow, desc, hud: p.hud.slice(0, 120) });
    softlockCount = 0;
    if (stopAtScreen && stopAtScreen === screen) { result.ended = "stopAtScreen"; break; }
    await sleep(screen === "BATTLE" ? 350 : 220);
  } else {
    // nothing to click yet
    if (sameCount > 25) {
      softlockCount++;
      rec({ ev: "softlock-candidate", step, screen, main: p.main });
      events.push({ kind: "softlock-candidate", step, screen, main: p.main.slice(0, 200) });
      await shot(`softlock_${String(step).padStart(4, "0")}_${screen}`);
      if (softlockCount >= 2) { result.ended = "softlock"; break; }
      sameCount = 0;
      await page.keyboard.press("Escape");
    }
    await sleep(450);
  }
}

const ctaLog = { buttons: [], clicks: [] };
if (result.ended === "ending-reached") {
  try {
    const listBtns = () => page.evaluate(() => {
      const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
      const tx = (el) => (el.innerText ?? el.getAttribute("aria-label") ?? "").replace(/\s+/g, " ").trim();
      return [...document.querySelectorAll("#part1-main button, #part1-main a[href]")].filter(vis).map((b, i) => ({ i, t: tx(b).slice(0, 40), tag: b.tagName, d: b.disabled || b.getAttribute("aria-disabled") === "true", cls: (b.className?.toString() ?? "").split(" ").slice(0, 3).join("."), w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height) }));
    });
    ctaLog.buttons = await listBtns();
    ctaLog.docH = await page.evaluate(() => document.documentElement.scrollHeight);
    ctaLog.allText = (await page.evaluate(() => (document.querySelector("#part1-main")?.innerText ?? ""))).slice(0, 6000);
    await shot("ending_before_cta", true);
    const sigOf = () => page.evaluate(() => JSON.stringify([document.querySelector(".part1-app")?.getAttribute("data-screen-id"), (document.querySelector("#part1-main")?.innerText ?? "").length, (document.querySelector("#part1-main")?.innerText ?? "").slice(0, 120), document.querySelectorAll("[role=dialog]").length, location.href]));
    const cands = ctaLog.buttons.filter((b) => !b.d && !/^$/.test(b.t) && !/설정|오디오|본문으로/.test(b.t)).slice(0, 14);
    for (const c of cands) {
      const before = await sigOf();
      const loc = page.locator("#part1-main button, #part1-main a[href]").filter({ hasText: c.t.slice(0, 20) }).first();
      let ok = false; try { await loc.scrollIntoViewIfNeeded({ timeout: 1500 }); await loc.click({ timeout: 2500 }); ok = true; } catch (e) { /* ignore */ }
      await sleep(1400);
      const after = await sigOf();
      ctaLog.clicks.push({ t: c.t, clicked: ok, changed: before !== after, screenBefore: JSON.parse(before)[0], screenAfter: JSON.parse(after)[0], dialogsAfter: JSON.parse(after)[3] });
      const dlg = page.locator('[role="dialog"] button').first();
      if (await dlg.count()) { await dlg.click({ timeout: 1500 }).catch(() => {}); await sleep(500); }
      if (JSON.parse(after)[0] !== "RESULT") break;
    }
  } catch (e) { ctaLog.err = String(e).slice(0, 200); }
}
fs.writeFileSync(path.join(out, "cta.json"), JSON.stringify(ctaLog, null, 1));
const aud = await page.evaluate(() => ({ plays: window.__aud.plays.length, errors: window.__aud.errors, ended: window.__aud.ended, nodes: window.__aud.nodes, lcp: window.__lcp ?? null, srcs: window.__aud.plays.map((x) => x.src), meta: window.__aud.meta }));
const leaks = await page.evaluate(() => window.__leaks);
{ const o = await page.evaluate(() => { const r = window.__ovf; return r ? { frames: r.frames, hits: r.hits } : null; }).catch(() => null); if (o) { ovfFrames += o.frames; for (const [k, v] of Object.entries(o.hits)) ovfHits.push({ step, chapter: chapterNow, pair: k, ...v }); } }
const final = await page.evaluate(PROBE);
await shot("zz_final", true);
const summary = {
  rafOverlap: { frames: ovfFrames, hitsN: ovfHits.length, hits: ovfHits.slice(0, 40) },
  name, w, h, steps: step, minutes: Math.round((Date.now() - startT) / 600) / 100, ended: result.ended ?? (step >= steps ? "step-limit" : "time-limit"),
  finalScreen: final.screen, chaptersSeen: [...chaptersSeen], prologueMs, prologueClicked, stepsByScreen,
  issues: { console: issues.console.length, pageerror: issues.pageerror.length, http: issues.http.length, failed: issues.failed.length, aborted: issues.aborted.length },
  issueDetail: { console: issues.console.slice(0, 20), pageerror: issues.pageerror.slice(0, 20), http: issues.http.slice(0, 40), failed: issues.failed.slice(0, 20), abortedSample: issues.aborted.slice(0, 5) },
  overflow: agg.overflow.slice(0, 40), overflowN: agg.overflow.length,
  small: [...agg.small.values()].sort((a, b) => b.n - a.n).slice(0, 60),
  clipped: [...agg.clipped.values()].sort((a, b) => b.n - a.n).slice(0, 60),
  toasts: [...agg.toasts.values()].slice(0, 40),
  hudTopNeg: agg.hudTopNeg.slice(0, 30), hudTopNegN: agg.hudTopNeg.length,
  brokenImg: agg.broken, docHMax: agg.docHMax, leaks,
  audio: { plays: aud.plays, uniqueSrc: new Set(aud.srcs).size, errors: aud.errors.slice(0, 30), errorsN: aud.errors.length, ended: aud.ended, nodes: aud.nodes, lcp: aud.lcp },
  events: events.slice(0, 200), prepWaits: { n: prepWaits.length, maxMs: Math.max(0, ...prepWaits.map((x) => x.ms)), over1s: prepWaits.filter((x) => x.ms > 1000).length, list: prepWaits.slice(0, 40) }, battles: battleLog.length,
};
fs.writeFileSync(path.join(out, "cards.json"), JSON.stringify(cardLog));
fs.writeFileSync(path.join(out, "maps.json"), JSON.stringify(mapLog));
fs.writeFileSync(path.join(out, "battle_extra.json"), JSON.stringify({ settle: battleSettle, frames: battleFrames }));
fs.writeFileSync(path.join(out, "wordbreak.json"), JSON.stringify(wordBreakLog));
fs.writeFileSync(path.join(out, "coach.json"), JSON.stringify(coachLog));
try { const appearances = await page.evaluate(() => window.__coachApp); const ls = await page.evaluate(() => ({ choice: localStorage.getItem("donggri-part1-choice-coach-v1"), battle: localStorage.getItem("donggri-part1-battle-note-v1"), map: localStorage.getItem("donggri-part1-map-note-v1") })); fs.writeFileSync(path.join(out, "coach_appearances.json"), JSON.stringify({ appearances, localStorage: ls, steps: step }, null, 1)); } catch (e) { fs.writeFileSync(path.join(out, "coach_appearances.json"), JSON.stringify({ error: String(e) })); }
fs.writeFileSync(path.join(out, "summary.json"), JSON.stringify(summary, null, 2));
fs.writeFileSync(path.join(out, "battles.json"), JSON.stringify(battleLog, null, 1));
fs.writeFileSync(path.join(out, "audio_plays.json"), JSON.stringify({ srcs: aud.srcs, meta: aud.meta }, null, 0));
console.log(JSON.stringify({ name, steps: step, minutes: summary.minutes, ended: summary.ended, finalScreen: summary.finalScreen, chapters: summary.chaptersSeen, prologueMs, issues: summary.issues, overflowN: summary.overflowN, smallN: summary.small.length, clippedN: summary.clipped.length, audio: { plays: aud.plays, errors: summary.audio.errorsN } }));
log.end();
await browser.close();
