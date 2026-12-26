// r298 (copy of driver_r295.mjs): cfg.resEvery, see resources.jsonl below. The r237 and r222 probes kept every audio element of the run alive; they hold WeakRefs now (cfg.toolHold = true keeps the old way). Everything else is unchanged.
// r295 (copy of driver_r290.mjs): before every press the element must be drawn (effective opacity 0.5 or more) and be the thing under its own middle; when it is not after 2.5 s the press is counted in summary.r295.unseen (a failed run) with a picture.
//   After every step: bars that stand over text or a button at rest (summary.r295.covered), and presses that changed nothing (summary.r295.inert). cfg.engine = chromium | webkit, cfg.device = a Playwright device name for webkit.
// r290 (copy of driver_r275.mjs): the settlement after a fight stays until it is pressed, so the driver presses it. Everything else is driver_r275.mjs unchanged.
// r275 (copy of driver_r270.mjs): texts.json = every text node and aria/title/alt string seen in the run (drawn or not) with its first screen, oldWords = those that still carry an old word;
//   cards275 = each pressed card's written costs (bp-cost-*) against the change of the autosaved stats, and the count of numbers on every folded card. cfg.panels = true opens 설정, 내 정보 and 보관함 once per chapter.
// r270 (copy of driver_r248.mjs): cfg.goal = <ending id> picks that path in the chapter 1 settlement through the page, then follows the screen: a card marked 「노리는 길에 가까워짐」 first, never one marked 「멀어짐」 while another is open,
//   the place the map's 「노리는 길」 row names, and the map's 「쉬러 가기」. summary.goal = every pick with the line it carried, the settlements' lines and the ending screen's line.
// r248 (USER-20261206-P1-R248-BOSS-STAMP; copy of driver_r247.mjs): adds summary.r248 = { bars: every map arrival whose bottom bar is shown, with its height, the state of the bar's route paragraph (data-map-bar-axes-fold) and its text;
//   barMax; stamps: after every card press the result stamp against the pressure box (overBox px, goal 0), the first card and the HUD; barFold: the arrivals whose paragraph is folded, each with the 「펼치기 ▾」 button's size and the bar's height folded -> opened -> folded again (the driver presses the button twice) }.
//   Everything else is driver_r247.mjs unchanged.
// r247 (USER-20261206-P1-R247-SHORTCUT-BOSS; copy of driver_r246.mjs): adds summary.r247 = { shortcut: for every scene that showed 「선택으로 ↓」 its kind (edge = strip on the window's bottom edge, row = strip right above a control row,
//   box = lifted small box), the text lines the small box lies over (goal 0), the lines that cross a strip's top edge at the moment it is first seen (goal 0), whether the fade is drawn, the px the page was moved before the strip came up
//   (first card's top when the text was done minus its top when the strip was first seen), the raised top edge (--event-choice-band-extra); endingBars: bar height and text at the map arrivals that carry the ending line }.
//   A recording is counted as playing by its /audio/tts/ path too (r246 counted only names with _lit_, which left out blocks such as EV_CH04_SECURITY_BADGES_han_origin). Everything else is driver_r246.mjs unchanged.
// r246 (USER-20261206-P1-R246-FOLD-LINES; copy of driver_r245.mjs): adds summary.r246 = { endingArrivals: the map arrivals that carry the first route move's ending line, each with firstWindow = the line of the folded row is wholly between the HUD
//   and the bar (or the window's edge), or the bar is up and says it; endingFirstWindow / endingN; axisArrivals: the same for the 「방금 … 경로 a→b」 line; rowHMaxWithEnding;
//   shortcut: for every scene that showed 「선택으로 ↓」 whether it was the strip or the lifted small box, the height of the fade drawn above the strip, the text lines that cross the strip's top edge, and for the lifted box the number of
//   text lines of the article it lies over (0 = it found a place that touches no line), inlineInstead: the scenes where the in-flow 「다음 행동 · 선택 N개 ↓」 line stood in the window while the first card was below it and the
//   recording played (r246 draws no floating shortcut then; r243.voiceShortcut.belowButNotShown leaves that time out), shortcutWithInline: scenes where both were up for 0.3 s or more }. Everything else is driver_r245.mjs unchanged.
// r245 (USER-20261206-P1-R245-LARGE-TEXT-TERMS; copy of driver_r244.mjs): adds summary.r245 = { eventFirst: { n, cardInPage (= r237.eventFirst.cardIn: the first card's page position against the window height), cardInWin (the first card's top
//   between the HUD and the window's last 44px as the window stands at rest, i.e. after a press of 「선택으로 ↓」 scrolled the page), pageOrWin, pressedNotInPage (rows where the page says no and the window says yes) },
//   endingLines: the map arrivals whose folded row, route line or bar carried the first route move's 「이 변화로 가까워진 결말 …」 line (text, bar height) }. The r244 eval run counted 80/91 by the page position after it had pressed the shortcut in 11 scenes
//   (r239 keeps a body open when its first card is already in the window); the window count is what a player who pressed it sees. Everything else is driver_r244.mjs unchanged.
// r244 (USER-20261206-P1-R244-FIRST-NOTE; copy of driver_r243.mjs): adds summary.r244 = { foldRows: at every map arrival the folded head row (its text, the 「방금 … 경로 a→b」 line when the last choice moved a route value,
//   row and line height, clipped or not, the 「펼치기」 button's size), how many reachable cards are 60 % in the band between the HUD and the bar with their name row in it, and how much of the own card the bar hides (px) }.
//   A picture is kept of the first six arrivals that carry the 「방금」 line (foldaxis_N.png). Everything else is driver_r243.mjs unchanged (summary.r243.voiceShortcut keeps its name).
// r243 (copy of driver_r241.mjs, USER-20261206-P1-R243-NARROW-READING): summary.r243.voiceShortcut. A 100 ms sampler in the page records, per event, the time the scene's recording was still being read over a finished text
//   (the body is not folded then), where the first choice card stood, whether the 「선택으로 ↓」 button was drawn (its box, any control under it), and how it left (card in the window / recording over).
//   During the fold wait the driver presses the button on every other event that shows it (cfg.pressShortcut !== false) and records the card's top 900 ms later, where the focus is, and the count of recordings playing before and after.
// r241 (copy of driver_r240.mjs): cfg.saveTrail = true writes the saved record (and the stored battle hand, when there is one) after every step into <out>/trail/ (NNNN_<screen>_<chapter>.save.json / .hand.json), so a save from the middle of a chapter, from inside a fight or from just before an ending can be picked afterwards; cfg.patch.handFile also seeds the stored hand (donggri-part1-battle-hand-v1); every reload inside a fight also records the stored hand before and after (handBefore / handAfter).
// r240 (copy of driver_r237.mjs): cfg.reloadInBoss = one reload inside the first BOSS fight after a hand press (summary.r240.bossReload: pressure / repeat counts / hand / HUD stamina before and after); every reload also records sameCards and the HUD text. Perf: long tasks (PerformanceObserver longtask), screen-id changes and clicks are drained every step into perf.jsonl; summary.r240.perf = long task count / total / max, per screen, and chapter transitions (ms from the last click to the next chapter's first screen).
// r237 (copy of driver_r235.mjs): cfg.voice=false puts the voice channel at 0 (the fold then waits only for the 0.7 s start of the line sequence); every run records summary.r237 = { fold: per event the [data-body-fold] states (voice = text done and the recording still playing, closed, open) with the voice audio playing at each change,
//   plays: every non-looping audio start with the fold state at that moment (a start while "closed" = a recording playing from a folded block), foldedWhilePlaying, playsWhileClosed }, cfg.foldWaitMs = how long an event measure waits for the voice-held fold to settle (default 0; the voice-on runs use 45000), the event first-card rows carry foldState and voicePending, and each hand's priced cards ([data-bp-price]) and the fatal line's blocks (one row + 「다른 카드 보기」) are logged (r237.hands).
// r235 (copy of driver_r234.mjs): adds summary.r235.fatalLine = the 「치명」 line under the hand (data-part1-fatal-detail) against what really happened: for every card press whose card is in the line's details, the card's own result is compared with the autosaved stats a moment after the press (cardOnly; failure/partial presses),
//   and when the press ended the fight as lost the line's total (card cost + defeat effects, 「기록이 끝납니다」) is compared with the stats on the first map/failure screen after the settlement. Written to fatal_line.json as well.
// r234 (copy of driver_r233.mjs, no logic change): the HUD edge measure already records the element text (summary.r228.edge examples carry `text`: 「오디오」 vs 「설정」, the r233 probes read the first .audio-mixer-toggle, which is 「설정」); find HUD buttons by their text, never by the first element of the class.
// r233 (copy of driver_r232.mjs): adds summary.r233 = { pressTags (every 「outcome」 and 「한 갈래 길」 press: was the app's own auto-advance armed at the moment of the press — [data-outcome-auto-meter="armed"] / .single-path-timer), mapWin (per map arrival: cards of the board inside the window — reachable / locked / fold row), foldRow state }. The press kinds come from steps.jsonl (desc).
// r231 (copy of driver_r230.mjs): adds cfg.axe = path of axe.min.js: at every NEW screen state (screen id x sub-state: boss intro card, settlement panel, fight kind, event typing/choices/outcome/HUD open, chapter result vs ending, map arrival/mid, dialog, notice; per chapter) axe-core runs once (1 s after the state appeared, wcag2a/aa/21/22 + best-practice) and the accessibility tree (page ariaSnapshot: headings and button names in order) is written to a11y/<key>.yml; summary.r231 = { axe: [{key, chapter, step, critical, serious, moderate, minor, ids, sev}], axeSerious, axeStates, a11yDumps }. summary.r231.settle = per settlement panel top-clip px (stage top - panel top) and whether the panel's top is inside the window.
// r230 (copy of driver_r229.mjs): the injury read from the HUD text also accepts the folded phone bar (「부상 12%」, no 「누적」); everything else unchanged (summary.r227.eventFirst = first choice card at rest per event, summary.band = fixed 「선택 N개」 bar overlap with typing text, summary.r228.battleFirst2 = battle first-screen cards, summary.r229 = settlements).
// r229 (copy of driver_r228.mjs): adds summary.r229 = { settlements (every fight: the settlement panel as shown - kind, cause line, rows, event-effects line - and the HUD change from the fight's start to the first screen after it; checked only when the next screen is the map, because an event's own entry cost lands in the same moment), settleChecked, settleMismatch (a displayed total that differs from the autosaved stats change), settleExact }, bgmAbortN (rejected BGM play() calls named AbortError) }.
// r228 (copy of driver_r227.mjs): adds summary.r228 = { edge (EVERY visible element's getBoundingClientRect().right against the window width at every step, per screen; content only (a control or an element with its own text; pictures, particles and aria-hidden decoration skipped); an overflow-x auto/scroll box inside the window excuses its content, overflow hidden/clip ancestors do NOT (that is the cut): count of steps with an element beyond the window, the max px, up to 12 example elements), battleFirst2 (per fight, 1.5 s after the battle screen appeared: window height, cards' bottoms, whole-column dump of every block above the first card with its height), mapAll (EVERY map arrival, not only the first of a chapter: current description and the current node fully inside the window between the HUD and the bottom bar, scroll, first/mid-chapter) }.
// r227 (copy of driver_r226.mjs): adds summary.r227 = { mapDesc (per chapter map arrival: is the whole current-place description inside the first screen and clear of the bottom 「다음 행동」 bar), eventFirst (per event at rest, page coordinates against the window height: first card / in-flow line / top note / carry-over box on the first screen, and whether any sign of a choice is there), battleFirst (per fight: cards whose bottom is inside the window on the first hand) }.
// r226 (copy of driver_r225.mjs): adds summary.r226 = { routeSummaries (carry-over receipt text per chapter and event), receipts (outcome receipt summary and lines, dupFirst count) }.
// r225 (copy of driver_r224.mjs): summary.fights also carries `boss` (the battle root's data-encounter-kind), `marked` (per card pressed: whether it carried the threat-move ▲, data-bp-move) and `moveLines` (the 「대응」 line texts seen); the battle-card click records them.
// r224 (copy of driver_r223.mjs): adds summary.r224 = { mapArrivals (per chapter: scroll, the route-axes line above the board and the bar's axes line on screen?), inlineBand (events whose in-flow 「선택 N개」 line stood, long-scene notes), reload (one reload inside the first fight with a hand press: pressure and repeat counts before/after),
// endingNewGame (the 「다른 선택으로 새 게임」 button's y and screens once the page stopped changing) }.
// r223 (copy of driver_r222.mjs): adds summary.band (the fixed 「선택 N개」 bar: samples with it shown, its overlap with scene text blocks and with controls, max px) and summary.held (event steps where the choice rail was held back while the scene typed).
// r221: battle "fit" = a player who reads the card faces (an exit card when the face says 성공하면 이탈, otherwise the best chance for its failure price, a card already used in this fight only when nothing else is open; the read card ◎ first);
// summary.fights = per fight: chapter, presses, the labels, the most one label was pressed, how often a ◎ card was pressed, injury/stamina/noise at the start and the end.
// Gamer-perspective driver: real UI clicks, per-step measurements. Usage: node driver.mjs cfg.json
import { chromium, webkit, devices } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";
import path from "node:path";

const cfg = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const {
  name, w, h, steps = 500, strategy = "first", battle = "first", url, outRoot = ".",
  patch = null, snapshotOnChapter = true, stopOnFailure = false, stopAtScreen = null, maxMinutes = 40,
  prologueOnly = false, skipPrologue = false, engine = "chromium", heal = false, prefer = [], afterPrologueSteps = null, dpr = 1, shotEvery = 40, lcp = false, noPrologueWait = false,
} = cfg;
const out = path.join(outRoot, name);
fs.mkdirSync(out, { recursive: true });
const log = fs.createWriteStream(path.join(out, "steps.jsonl"));
const SAVE_KEY = "donggri-part1-survival-save-v1";
const goalLog = { set: null, picks: [], settlements: [], visits: {}, rests: {} };

// engine "webkit": Playwright's WebKit with the iPhone 13 profile (touch, iOS user agent), viewport/dpr from the cfg; it needs a user gesture for audio like a phone does.
const browser = engine === "webkit" ? await webkit.launch({ headless: true }) : await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await browser.newContext(engine === "webkit" ? { ...devices[cfg.device ?? "iPhone 13"], viewport: { width: w, height: h }, deviceScaleFactor: dpr } : { viewport: { width: w, height: h }, deviceScaleFactor: dpr });
const page = await ctx.newPage();
// r298: cfg.resEvery = n writes <out>/resources.jsonl every n steps: browser processes (memory by role), DOM nodes, live audio elements / contexts / buffers, live images, listeners and timers.
//   Objects are followed by WeakRef, so the tool keeps nothing alive. Chromium is asked to collect garbage first; WebKit cannot be asked.
const resFile = cfg.resEvery ? path.join(out, "resources.jsonl") : null; const cdp = resFile && engine !== "webkit" ? await ctx.newCDPSession(page) : null;
if (cdp) await cdp.send("Performance.enable");
page.on("crash", () => { if (resFile) fs.appendFileSync(resFile, JSON.stringify({ crash: true, at: Date.now() }) + "\n"); });
// cfg.keepSrc = true: a media element cannot give its source back, as before r298 (the other half of a before/after pair on one server).
if (cfg.keepSrc) await page.addInitScript(() => { const was = Element.prototype.removeAttribute; Element.prototype.removeAttribute = function (name) { if (this instanceof HTMLMediaElement && name === "src") return undefined; return was.call(this, name); }; const load = HTMLMediaElement.prototype.load; HTMLMediaElement.prototype.load = function () { return this.paused && this.currentTime === 0 ? undefined : load.call(this); }; });
if (resFile) await page.addInitScript(() => {
  const held = { audio: [], ctx: [], buf: [], img: [], node: { made: 0 } }; const R = (window.__res = { held, timers: new Set(), intervals: new Set(), listeners: new Map(), rafs: 0, observers: 0 });
  const wrap = (name, list) => { const Was = window[name]; if (!Was) return; const Now = function (...a) { const o = Reflect.construct(Was, a, new.target === Now ? Was : new.target ?? Was); list.push(new WeakRef(o)); return o; }; Now.prototype = Was.prototype; Object.setPrototypeOf(Now, Was); window[name] = Now; };
  wrap("Audio", held.audio); wrap("Image", held.img); wrap("AudioContext", held.ctx); wrap("webkitAudioContext", held.ctx);
  const make = Document.prototype.createElement; Document.prototype.createElement = function (tag, ...rest) { const e = make.call(this, tag, ...rest); const k = String(tag).toLowerCase(); if (k === "audio" || k === "video") held.audio.push(new WeakRef(e)); if (k === "img") held.img.push(new WeakRef(e)); return e; };
  const BC = window.BaseAudioContext ?? window.AudioContext; if (BC) {
    const dec = BC.prototype.decodeAudioData; BC.prototype.decodeAudioData = function (...a) { const p = dec.apply(this, a); p?.then?.((b) => held.buf.push(new WeakRef(b)), () => undefined); return p; };
    const cre = BC.prototype.createBuffer; BC.prototype.createBuffer = function (...a) { const b = cre.apply(this, a); held.buf.push(new WeakRef(b)); return b; };
  }
  const st = window.setTimeout, ct = window.clearTimeout, si = window.setInterval, ci = window.clearInterval;
  window.setTimeout = (fn, ms, ...a) => { const id = st(() => { R.timers.delete(id); typeof fn === "function" ? fn(...a) : 0; }, ms); R.timers.add(id); return id; }; window.clearTimeout = (id) => { R.timers.delete(id); R.intervals.delete(id); ct(id); };
  window.setInterval = (fn, ms, ...a) => { const id = si(fn, ms, ...a); R.intervals.add(id); return id; }; window.clearInterval = (id) => { R.intervals.delete(id); R.timers.delete(id); ci(id); };
  // Listeners on window, document and media elements: the ones that outlive a screen.
  const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener; const kind = (o) => (o === window ? "window" : o === document ? "document" : o instanceof HTMLMediaElement ? "media" : null); const keys = new WeakMap(); let n = 0; const idOf = (f) => { if (!keys.has(f)) keys.set(f, (n += 1)); return keys.get(f); };
  EventTarget.prototype.addEventListener = function (type, fn, o) { const k = kind(this ?? window); if (k && fn && k !== "media" && !o?.once) R.listeners.set(k + type + idOf(fn) + Boolean(o?.capture ?? o === true), k); return add.call(this, type, fn, o); };
  EventTarget.prototype.removeEventListener = function (type, fn, o) { const k = kind(this ?? window); if (k && fn) R.listeners.delete(k + type + idOf(fn) + Boolean(o?.capture ?? o === true)); return rem.call(this, type, fn, o); };
});
const procs = async () => {
  const { execFile } = await import("node:child_process"); const rows = await new Promise((done) => execFile("powershell", ["-NoProfile", "-Command", "Get-CimInstance Win32_Process | Select-Object ProcessId,ParentProcessId,Name,PrivatePageCount,WorkingSetSize,@{n='T';e={if($_.CommandLine -match '--type=([a-z-]+)'){$Matches[1]}else{''}}} | ConvertTo-Json -Compress"], { maxBuffer: 1 << 26, windowsHide: true }, (e, s) => { try { done(JSON.parse(s)); } catch { done([]); } }));
  const mine = new Set([process.pid]); for (let i = 0; i < 6; i += 1) for (const r of rows) if (mine.has(r.ParentProcessId)) mine.add(r.ProcessId);
  const roles = {}; for (const r of rows) if (r.ProcessId !== process.pid && mine.has(r.ProcessId) && !/powershell|conhost|node/i.test(r.Name)) { const k = r.Name.replace(/\.exe$/i, "") + (r.T ? ":" + r.T : ""); roles[k] = (roles[k] ?? 0) + Math.round(r.PrivatePageCount / 1048576); } return roles;
};
async function resources(step, screen, chapter) {
  try {
    if (cdp) { await cdp.send("HeapProfiler.collectGarbage"); await cdp.send("HeapProfiler.collectGarbage"); }
    const inPage = await page.evaluate(() => {
      const R = window.__res, live = (list) => { const out = list.map((r) => r.deref()).filter(Boolean); return [...new Set(out)]; };
      const audio = live(R.held.audio), bufs = live(R.held.buf), imgs = [...new Set([...live(R.held.img), ...document.images])].filter((i) => i.naturalWidth), bySrc = new Map(imgs.map((i) => [i.currentSrc || i.src, i.naturalWidth * i.naturalHeight * 4]));
      const w = {}; for (const k of R.listeners.values()) w[k] = (w[k] ?? 0) + 1;
      return { dom: document.querySelectorAll("*").length, audioLive: audio.length, audioWithSrc: audio.filter((a) => a.currentSrc && a.readyState > 0).length, audioPlaying: audio.filter((a) => !a.paused).length, audioCtx: live(R.held.ctx).map((c) => c.state).join(), buffers: bufs.length, buffersMB: Math.round(bufs.reduce((s, b) => s + b.length * b.numberOfChannels * 4, 0) / 1048576 * 10) / 10, imagesLive: imgs.length, imagesInPage: document.images.length, imageKinds: bySrc.size, imagesMB: Math.round([...bySrc.values()].reduce((s, v) => s + v, 0) / 1048576), timers: R.timers.size, intervals: R.intervals.size, listeners: w, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null };
    });
    const m = cdp ? Object.fromEntries((await cdp.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value])) : null;
    fs.appendFileSync(resFile, JSON.stringify({ step, screen, chapter, at: Date.now(), procMB: await procs(), ...(cdp && cfg.pressure ? { afterPressureMB: await (async () => { await cdp.send("Memory.simulatePressureNotification", { level: "critical" }); await new Promise((r) => setTimeout(r, 1500)); return procs(); })() } : {}), ...inPage, ...(m ? { nodes: m.Nodes, jsListeners: m.JSEventListeners, heapAfterGcMB: Math.round(m.JSHeapUsedSize / 1048576 * 10) / 10 } : {}) }) + "\n");
  } catch (e) { fs.appendFileSync(resFile, JSON.stringify({ step, failed: String(e.message).slice(0, 120) }) + "\n"); }
}
// r295: a tool can press a card a player cannot see, so the press proves the element is on the screen first.
const r295 = { presses: 0, unseen: [], covered: [], inert: [], waitedMs: 0 };
const SEEN = (el) => {
  const target = el.tagName === "INPUT" && el.closest("label") ? el.closest("label") : el;
  let r = target.getBoundingClientRect();
  if (r.top < 0 || r.bottom > innerHeight) { target.scrollIntoView({ block: "center", behavior: "instant" }); r = target.getBoundingClientRect(); }
  let opacity = 1; for (let e = target; e; e = e.parentElement) { const s = getComputedStyle(e); if (s.display === "none" || s.visibility === "hidden") return { ok: false, why: "hidden" }; opacity *= Number(s.opacity); }
  if (r.width < 2 || r.height < 2) return { ok: false, why: "no box" };
  if (opacity < 0.5) return { ok: false, why: `opacity ${opacity.toFixed(2)}` };
  const x = r.left + r.width / 2, middle = () => Math.min(innerHeight - 1, Math.max(0, r.top + Math.min(r.height, innerHeight) / 2));
  let hit = document.elementFromPoint(x, middle());
  // A player scrolls a half-covered card clear of the bars; what is still covered after that is a fault of the page.
  if (hit && !target.contains(hit)) { for (const block of ["center", "start", "end"]) { target.scrollIntoView({ block, behavior: "instant" }); r = target.getBoundingClientRect(); hit = document.elementFromPoint(x, middle()); if (hit && target.contains(hit)) break; } }
  if (!hit || !(target.contains(hit) || hit.contains(target))) return { ok: false, why: `under ${hit ? hit.tagName + "." + String(hit.className).slice(0, 50) : "nothing"}` };
  return { ok: true };
};
{
  const proto = Object.getPrototypeOf(page.locator("body")); const press = proto.click;
  proto.click = async function (options) {
    const until = Date.now() + Math.min(2500, options?.timeout ?? 2500); let state = null; const from = Date.now();
    do { state = await this.first().evaluate(SEEN, undefined, { timeout: 1500 }).catch((e) => ({ ok: null, why: String(e.message).split("\n")[0].slice(0, 90) })); if (state.ok) break; await new Promise((r) => setTimeout(r, 120)); } while (Date.now() < until);
    r295.presses += 1; r295.waitedMs += Date.now() - from;
    if (state.ok === false) { const words = await this.first().evaluate((e) => (e.innerText || e.getAttribute("aria-label") || e.className).replace(/\s+/g, " ").slice(0, 70)).catch(() => ""); r295.unseen.push({ why: state.why, words, url: page.url() }); await page.screenshot({ path: path.join(out, `unseen_${r295.unseen.length}.png`) }).catch(() => {}); throw new Error(`not visible: ${state.why}: ${words}`); }
    return press.call(this, options);
  };
}
// Fixed or sticky bars against the text lines and controls they stand over while nothing moves. The page scrolls under them, so only what cannot be scrolled clear counts: a bar over the last lines of a page that is at its end, or over its first lines at the top.
const COVERED = () => {
  const shown = (el) => el.getClientRects().length > 0 && el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  if ([...document.querySelectorAll('[role="dialog"]')].some(shown)) return [];
  const bars = [...document.querySelectorAll(".hud-container, .map-mobile-next, .event-choice-band, .map-screen-mobile-next")].filter((el) => shown(el) && ["fixed", "sticky"].includes(getComputedStyle(el).position));
  const atTop = scrollY < 2, atEnd = scrollY + innerHeight > document.documentElement.scrollHeight - 2; const bad = [];
  for (const bar of bars) {
    const b = bar.getBoundingClientRect(); const low = b.top > innerHeight / 2;
    if (low ? !atEnd : !atTop) continue;
    const walk = document.createTreeWalker(document.querySelector(".part1-app") ?? document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement; if (!n.nodeValue.trim() || !p || bars.some((x) => x.contains(p)) || p.closest(".sr-only") || !shown(p)) continue;
      const g = document.createRange(); g.selectNodeContents(n);
      for (const r of g.getClientRects()) if (r.width > 2 && r.bottom > b.top + 3 && r.top < b.bottom - 3 && r.right > b.left + 2 && r.left < b.right - 2) { const hit = document.elementFromPoint(Math.min(b.right - 3, Math.max(b.left + 3, (r.left + r.right) / 2)), Math.min(b.bottom - 2, Math.max(b.top + 2, (r.top + r.bottom) / 2))); if (hit && bar.contains(hit)) { bad.push({ bar: String(bar.className).slice(0, 40), text: n.nodeValue.trim().slice(0, 50) }); break; } }
      if (bad.length > 3) return bad;
    }
  }
  return bad;
};

const issues = { console: [], pageerror: [], http: [], failed: [], aborted: [], media: [] };
page.on("console", (m) => { if (m.type() === "error") issues.console.push({ t: Date.now(), text: m.text().slice(0, 300) }); });
page.on("pageerror", (e) => issues.pageerror.push({ t: Date.now(), text: String(e.message).slice(0, 300) }));
page.on("response", (r) => { if (r.status() >= 400) issues.http.push({ status: r.status(), url: r.url() }); });
page.on("requestfailed", (r) => {
  const f = r.failure()?.errorText ?? "";
  (f.includes("ABORTED") ? issues.aborted : issues.failed).push({ url: r.url(), f });
});

await page.addInitScript(({ voiceOn , toolHold }) => {
  try { if (!voiceOn && !sessionStorage.getItem("__r237mix")) { sessionStorage.setItem("__r237mix", "1"); localStorage.setItem("part1-audio-mix-v1", JSON.stringify({ bgm: 1, sfx: 1, voice: 0 })); } } catch {}
  window.__r237 = { fold: [], plays: [], aud: [] }; const weakList = () => { let refs = []; return { add(o) { if (!this.includes(o)) refs.push(new WeakRef(o)); }, push(o) { this.add(o); }, live() { refs = refs.filter((r) => r.deref()); return refs.map((r) => r.deref()).filter(Boolean); }, includes(o) { return refs.some((r) => r.deref() === o); }, filter(fn) { return this.live().filter(fn); }, [Symbol.iterator]() { return this.live()[Symbol.iterator](); } }; }; window.__weakList = weakList; if (!toolHold) window.__r237.aud = weakList();
  window.__r243 = { ev: {} };
  setInterval(() => {
    const m = document.querySelector("main.event-screen"); if (!m) return;
    const ev = m.dataset.eventId; if (!ev) return;
    const band = document.querySelector(".event-choice-band"); const mode = band?.dataset.eventChoiceBandMode ?? null; const shown = band?.dataset.eventChoiceBand === "shown";
    const card = document.querySelector(".event-screen .ch01-decision-launcher") ?? document.querySelector(".event-screen .novel-choice-rail .novel-choice-card");
    const cr = card && card.getClientRects().length ? card.getBoundingClientRect() : null;
    const typing = !!document.querySelector(".event-reveal-skip") || document.querySelectorAll(".event-copy .typing-container.is-pending").length > 0;
    const playing = window.__r237playing ? window.__r237playing() : 0;
    const row = (window.__r243.ev[ev] ??= { ev, w: innerWidth, H: innerHeight, firstAt: Date.now(), textDoneAt: null, playingAfterText: 0, cardTopAtTextDone: null, cardBelowMs: 0, cardBelowWhilePlayingMs: 0, shortcutMs: 0, shortcutShownAt: null, shortcutRect: null, shortcutOverControl: 0, shortcutGoneAt: null, goneWhy: null, fullBarAfterText: 0, fold: m.dataset.bodyFold ?? null });
    row.fold = m.dataset.bodyFold ?? null;
    if (typing || !cr) return;
    if (row.textDoneAt === null) { row.textDoneAt = Date.now(); row.cardTopAtTextDone = Math.round(cr.top); }
    const below = cr.top > innerHeight - 44;
    if (playing > 0) row.playingAfterText += 1;
    if (below) row.cardBelowMs += 100;
    if (below && playing > 0) row.cardBelowWhilePlayingMs += 100;
    const inl = document.querySelector(".event-screen [data-event-inline-band] button"); const ir = inl && inl.getClientRects().length ? inl.getBoundingClientRect() : null; const hudE = document.querySelector(".hud-container"); const hudBt = hudE ? hudE.getBoundingClientRect().bottom : 0;
    const inlineIn = !!ir && ir.height > 2 && ir.top >= hudBt && ir.top <= innerHeight - 36;
    if (below && playing > 0 && inlineIn && !(shown && mode === "voice")) row.inlineInsteadMs = (row.inlineInsteadMs ?? 0) + 100;
    if (shown && mode === "voice" && inlineIn) row.shortcutWithInlineMs = (row.shortcutWithInlineMs ?? 0) + 100;
    if (shown && mode !== "voice") row.fullBarAfterText += 1;
    if (shown && mode === "voice") {
      row.shortcutMs += 100;
      const br = band.getBoundingClientRect();
      if (row.shortcutShownAt === null) { row.shortcutShownAt = Date.now(); row.shortcutRect = { left: Math.round(br.left), top: Math.round(br.top), w: Math.round(br.width), h: Math.round(br.height), btnH: Math.round(band.querySelector("button")?.getBoundingClientRect().height ?? 0), text: (band.innerText || "").trim(), cardTop: Math.round(cr.top), playing, lift: band.dataset.eventChoiceBandLift ?? null, rowKind: band.dataset.eventChoiceBandRow ?? null, nudge: band.dataset.eventChoiceBandNudge ?? null, crossAttr: band.dataset.eventChoiceBandCross ?? null, extra: band.style.getPropertyValue('--event-choice-band-extra') || null, scrollY: Math.round(scrollY), fadeH: (() => { const btn = band.querySelector("button"); if (!btn) return 0; const g = getComputedStyle(btn, "::before"); return g && g.content && g.content !== "none" ? Math.round(parseFloat(g.height) || 0) : 0; })(), ...(() => { const art = document.querySelector(".event-screen .event-copy"); let over = 0, cross = 0; if (art) { const w = document.createTreeWalker(art, NodeFilter.SHOW_TEXT); const rg = document.createRange(); for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.nodeValue || !n.nodeValue.trim()) continue; rg.selectNodeContents(n); for (const r of rg.getClientRects()) { if (r.width < 2 || r.height < 2) continue; if (r.right > br.left + 1 && r.left < br.right - 1 && r.bottom > br.top + 2 && r.top < br.bottom - 2) over += 1; if (r.top < br.top - 2 && r.bottom > br.top + 2 && r.right > br.left + 1 && r.left < br.right - 1) cross += 1; } } } return { overText: over, crossTop: cross }; })() }; }
      for (const c of document.querySelectorAll(".event-screen button, .event-screen summary, .event-screen a[href]")) { if (!c.getClientRects().length) continue; const r = c.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; if (r.bottom > br.top + 1 && r.top < br.bottom - 1 && r.right > br.left + 1 && r.left < br.right - 1) { row.shortcutOverControl += 1; row.overSample ??= (c.innerText || c.className || "").toString().slice(0, 40); break; } }
    } else if (row.shortcutShownAt !== null && row.shortcutGoneAt === null) { row.shortcutGoneAt = Date.now(); row.goneWhy = !below ? "card-in-window" : playing === 0 ? "recording-over" : inlineIn ? "inline-line-in-window" : "other"; }
  }, 100);
  const op = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (...a) {
    if (!window.__r237.aud.includes(this)) window.__r237.aud.push(this);
    if (!this.loop) { const m = document.querySelector("main.event-screen"); window.__r237.plays.push({ t: Date.now(), src: (this.currentSrc || this.src || "").split("/").pop().slice(0, 60), ev: m?.dataset.eventId ?? null, fold: m?.dataset.bodyFold ?? null }); }
    return op.apply(this, a);
  };
  window.__r237playing = () => window.__r237.aud.filter((x) => !x.loop && !x.paused && !x.ended && x.volume > 0 && /_lit_|\/audio\/tts\//.test(x.currentSrc || x.src || "")).length;
  let prev = null;
  setInterval(() => {
    const m = document.querySelector("main.event-screen"); if (!m) { prev = null; return; }
    const st = { ev: m.dataset.eventId, fold: m.dataset.bodyFold ?? null };
    if (!prev || prev.ev !== st.ev || prev.fold !== st.fold) window.__r237.fold.push({ t: Date.now(), ev: st.ev, from: prev && prev.ev === st.ev ? prev.fold : "(new)", to: st.fold, playing: window.__r237playing(), scrollY: Math.round(scrollY), w: innerWidth });
    prev = st;
  }, 50);
}, { voiceOn: cfg.voice !== false, toolHold: cfg.toolHold === true });
if (cfg.large) await page.addInitScript(() => { try { if (!sessionStorage.getItem("__r216large")) { sessionStorage.setItem("__r216large", "1"); localStorage.setItem("donggri-part1-player-settings-v1", JSON.stringify({ textSpeed: "normal", fontScale: "large", browserTts: false, screenShake: true, highContrast: false, autoAdvance: true, narrationVoice: true })); } } catch {} });
await page.addInitScript(({ patchValue, handValue, saveKey }) => {
  window.__aud = { plays: [], errors: [], ended: 0, meta: {}, nodes: { buf: 0, osc: 0 }, afterReject: [], bgmSamples: [] };
  // r222 (rubric 47): the BGM state reader. A BGM element is one with loop = true. __bgmNow() lists each one's paused / currentTime / readyState; after every rejected play() the state is read again 1.5 s and 4 s later (is a BGM element playing and moving?).
  window.__bgmEls = window.__r237?.aud?.live ? window.__weakList() : new Set();
  window.__bgmNow = () => [...window.__bgmEls].map((el) => ({ src: (el.currentSrc || el.src || "").split("/").pop(), paused: el.paused, t: Math.round(el.currentTime * 100) / 100, rs: el.readyState, vol: Math.round(el.volume * 100) / 100, muted: el.muted, ended: el.ended }));
  const origPlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    const src = this.currentSrc || this.src;
    if (!this.__hooked) {
      this.__hooked = true;
      this.addEventListener("error", () => window.__aud.errors.push({ src: this.currentSrc || this.src, err: "media-error", code: this.error && this.error.code }));
      this.addEventListener("ended", () => { window.__aud.ended += 1; });
      this.addEventListener("loadedmetadata", () => { window.__aud.meta[this.currentSrc || this.src] = this.duration; });
    }
    if (this.loop) window.__bgmEls.add(this);
    window.__aud.plays.push({ src, t: Math.round(performance.now()) });
    const p = origPlay.apply(this, arguments);
    if (p && p.catch) p.catch((e) => {
      window.__aud.errors.push({ src, err: String(e && e.name) + ":" + String(e && e.message).slice(0, 80), t: Math.round(performance.now()) });
      if (this.loop) {
        const rec = { src: String(src).split("/").pop(), err: String(e && e.name), at: Math.round(performance.now()), own: null, now15: null, now40: null };
        window.__aud.afterReject.push(rec);
        setTimeout(() => { rec.own = { paused: this.paused, t: Math.round(this.currentTime * 100) / 100 }; rec.now15 = window.__bgmNow(); }, 1500);
        setTimeout(() => { rec.now40 = window.__bgmNow(); }, 4000);
      }
    });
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
    if (handValue) localStorage.setItem("donggri-part1-battle-hand-v1", handValue);
    sessionStorage.setItem("__patched", "1");
  }
}, { patchValue: patch ? buildPatch(patch) : null, handValue: patch?.handFile ? fs.readFileSync(patch.handFile, "utf8") : null, saveKey: SAVE_KEY });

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
  // r188 rescore additions: text nodes under 12px (by class chain) and the settings/audio toggles that are visible on this screen.
  out.smallFont = [];
  { const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); let nd; while ((nd = walker.nextNode())) { const t = nd.nodeValue.trim(); if (!t) continue; const el = nd.parentElement; if (!el || el.closest("script, style")) continue; const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); if (r.width <= 0 || r.height <= 0 || cs.visibility === "hidden" || cs.display === "none" || parseFloat(cs.opacity) <= 0.05) continue; const fsz = parseFloat(cs.fontSize); if (fsz >= 12) continue; const chain = []; for (let e = el, i = 0; e && i < 3; e = e.parentElement, i++) chain.push((e.className && typeof e.className === "string" ? e.className.split(" ")[0] : e.tagName.toLowerCase())); out.smallFont.push({ fs: fsz, cls: chain.join("<"), t: t.slice(0, 16) }); } }
  out.toggles = [...document.querySelectorAll(".audio-mixer-toggle")].filter(vis).map((e) => [tx(e).slice(0, 4), e.offsetWidth, e.offsetHeight]);
  { const band = document.querySelector(".event-choice-band"); const rail = document.querySelector(".event-screen .novel-choice-rail");
    out.held = rail ? rail.dataset.revealHold === "true" : null;
    out.band = null;
    if (band && band.dataset.eventChoiceBand === "shown") {
      const br = band.getBoundingClientRect(); let textPx = 0, ctlPx = 0;
      const inter = (a, b) => (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 ? Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : 0);
      for (const p of document.querySelectorAll(".event-screen .scene-block .typing-container, .event-screen .event-title")) { const rr = p.getBoundingClientRect(); if (rr.width < 2 || rr.height < 2) continue; textPx += inter(br, rr); }
      let ctlKeyOut = null; for (const c of document.querySelectorAll(".event-screen button, .event-screen summary, .event-screen a[href]")) { if (c.closest(".event-choice-band")) continue; const rr = c.getBoundingClientRect(); if (rr.width < 2 || rr.height < 2) continue; const v = inter(br, rr); if (v > 0 && !ctlKeyOut) ctlKeyOut = (c.className && c.className.toString ? c.className.toString().split(" ").slice(0, 3).join(".") : c.tagName) + "|" + tx(c).slice(0, 30) + "|top" + Math.round(rr.top) + "|bandTop" + Math.round(br.top) + "|inner" + innerHeight + "|lift" + (band.dataset.eventChoiceBandLift ?? 0); ctlPx += v; }
      out.band = { h: Math.round(br.height), textPx: Math.round(textPx), ctlPx: Math.round(ctlPx), ctlKey: ctlKeyOut }; } }
  return out;
})()`;

const agg = { bandSamples: 0, bandTextMax: 0, bandCtlMax: 0, bandCtlN: 0, heldSteps: 0, eventSteps: 0, overflow: [], small: new Map(), clipped: new Map(), toasts: new Map(), hudTopNeg: [], broken: 0, docHMax: {}, smallFont: new Map(), noToggle: new Map(), toggleSmall: [] };
function addAgg(m, step, screen) {
  if (m.overflowX > 1) agg.overflow.push({ step, screen, by: m.overflowX });
  for (const s of m.small) { const k = screen + "::" + s.k; if (!agg.small.has(k)) agg.small.set(k, { ...s, n: 0, step }); agg.small.get(k).n++; }
  for (const s of m.clipped) { const k = screen + "::" + s.k; if (!agg.clipped.has(k)) agg.clipped.set(k, { ...s, n: 0, step }); agg.clipped.get(k).n++; }
  for (const t of m.toasts) { const k = screen + "::" + t.k; if (!agg.toasts.has(k)) agg.toasts.set(k, { ...t, n: 0, step, overlapN: 0 }); const e = agg.toasts.get(k); e.n++; if (t.hits.length) { e.overlapN++; e.lastHits = t.hits; e.lastRect = [t.x, t.y, t.w, t.h]; } }
  if (m.hudTop !== null && m.hudTop < 0) agg.hudTopNeg.push({ step, screen, top: m.hudTop, hudH: m.hudH });
  agg.broken += m.brokenImg;
  for (const f of m.smallFont ?? []) { const k = screen + "::" + f.fs + "px " + f.cls; if (!agg.smallFont.has(k)) agg.smallFont.set(k, { screen, fs: f.fs, cls: f.cls, ex: f.t, n: 0, step }); agg.smallFont.get(k).n++; }
  if (m.toggles) { if (m.toggles.length === 0) { if (!agg.noToggle.has(screen)) agg.noToggle.set(screen, { n: 0, step }); agg.noToggle.get(screen).n++; } for (const t of m.toggles) if (t[1] < 44 || t[2] < 44) agg.toggleSmall.push({ step, screen, t }); }
  agg.docHMax[screen] = Math.max(agg.docHMax[screen] ?? 0, m.docH);
  if (m.held !== null && m.held !== undefined) { agg.eventSteps += 1; if (m.held) agg.heldSteps += 1; }
  if (m.band) { agg.bandSamples += 1; agg.bandTextMax = Math.max(agg.bandTextMax, m.band.textPx); agg.bandCtlMax = Math.max(agg.bandCtlMax, m.band.ctlPx); if (m.band.ctlPx > 0) agg.bandCtlN += 1; }
}

const shotSeen = new Set();
async function shot(tag, full = false) {
  try { await page.screenshot({ path: path.join(out, `${tag}.png`), fullPage: full }); } catch (e) { /* ignore */ }
}
const sleep = (ms) => page.waitForTimeout(ms);
const startT = Date.now();
const rec = (o) => log.write(JSON.stringify({ t: Date.now() - startT, ...o }) + "\n");

await page.addInitScript(() => {
  window.__r240 = { lt: [], nav: [], clicks: [] };
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__r240.lt.push({ t: Math.round(performance.timeOrigin + e.startTime), d: Math.round(e.duration) }); }).observe({ type: "longtask", buffered: true }); } catch {}
  document.addEventListener("click", (e) => { const b = e.target && e.target.closest ? e.target.closest("button,a,[role=button]") : null; window.__r240.clicks.push({ t: Date.now(), x: ((b && b.innerText) || "").replace(/\s+/g, " ").slice(0, 40) }); }, true);
  let prev = "";
  const tick = () => { const a = document.querySelector(".part1-app"); if (a) { const h = (document.querySelector("h1,h2")?.innerText || "").replace(/\s+/g, " ").slice(0, 30); const cur = (a.getAttribute("data-screen-id") || ""); if (cur !== prev) { prev = cur; window.__r240.nav.push({ t: Date.now(), s: cur, h }); } } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
  window.__r240drain = () => { const o = window.__r240; window.__r240 = { lt: [], nav: [], clicks: [] }; return o; };
});
const r243 = { seen: 0, presses: [] };
const r240 = { bossReload: null, perf: { lt: [], nav: [], clicks: [] } }; let bossReloadDone = false;
const perfLog = fs.createWriteStream(path.join(out, "perf.jsonl"));
const drainPerf = async (screenNow, chap) => { const d = await page.evaluate(() => (window.__r240drain ? window.__r240drain() : null)).catch(() => null); if (!d) return; for (const x of d.lt) { const row = { k: "lt", ...x, screen: screenNow, chapter: chap }; r240.perf.lt.push(row); perfLog.write(JSON.stringify(row) + String.fromCharCode(10)); } for (const x of d.nav) { const row = { k: "nav", ...x, chapter: chap }; r240.perf.nav.push(row); perfLog.write(JSON.stringify(row) + String.fromCharCode(10)); } for (const x of d.clicks) { const row = { k: "click", ...x }; r240.perf.clicks.push(row); perfLog.write(JSON.stringify(row) + String.fromCharCode(10)); } };
await page.addInitScript(() => {
  window.__t275 = new Map(); window.__stamps = [];
  const grab = () => {
    const screen = document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? "NONE"; const add = (raw, kind) => { const t = (raw ?? "").replace(/\s+/g, " ").trim(); if (t && !window.__t275.has(t)) window.__t275.set(t, kind + "|" + screen); };
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) { const tag = n.parentElement?.tagName; if (tag === "SCRIPT" || tag === "STYLE") continue; add(n.nodeValue, "text"); }
    for (const e of document.querySelectorAll("[aria-label],[title],[alt],[placeholder],[aria-valuetext],[aria-description]")) for (const a of ["aria-label", "title", "alt", "placeholder", "aria-valuetext", "aria-description"]) add(e.getAttribute(a), a);
    const st = document.querySelector(".encounter-stamp"); if (st) { const key = st.textContent; const last = window.__stamps.at(-1); if (!last || last.el !== st) window.__stamps.push({ el: st, t: Date.now(), outcome: st.getAttribute("data-outcome"), text: key }); }
  };
  setInterval(() => { try { grab(); } catch {} }, 250);
  window.__t275drain = () => { const out = [...window.__t275].filter(([, v]) => !v.startsWith("#")); for (const [k, v] of out) window.__t275.set(k, "#" + v); return out; };
});
const t275 = new Map(); const c275 = { presses: 0, checked: 0, mismatch: 0, rows: [], hands: 0, cards: 0, maxNumbers: 0, overThree: 0, exposedCards: 0, overThreeRows: [] }; let hand275 = ""; const panelsSeen = new Set();
const drain275 = async () => { for (const [k, v] of await page.evaluate(() => window.__t275drain?.() ?? []).catch(() => [])) if (!t275.has(k)) t275.set(k, v + "|" + (chapterNow ?? "") + "|" + step); };
const COST275 = (t) => { const num = (re, src) => { const m = re.exec(src ?? ""); return m ? Number(m[1]) : 0; }; const fail = t.split(". 부분 성공")[0]; const [own, half = ""] = t.split("부분 성공 시 "); const after = (g, src) => new RegExp(g + " \\d+% → (\\d+)%", "u").exec(src)?.[1] ?? null; const part = /부분 성공 <?\d+%: (.*?)\.(?: |$)/u.exec(t)?.[1] ?? ""; return { failure: { injury: num(/부상 \+(\d+)/u, fail), infection: num(/감염 위험 \+(\d+)/u, fail) }, partial: { injury: num(/부상 \+(\d+)/u, part), infection: num(/감염 위험 \+(\d+)/u, part) }, heal: { injury: after("부상", own), infection: after("감염 위험", own) }, partialHeal: { injury: after("부상", half), infection: after("감염 위험", half) } }; };
await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
await sleep(700);
await shot("00_title");
const titleM = await page.evaluate(METRICS); addAgg(titleM, 0, "TITLE");
rec({ ev: "title", metrics: { ...titleM, small: titleM.small.length, clipped: titleM.clipped.length } });
if (cfg.offline) { await ctx.setOffline(true); r240.offline = { phase: "offline", steps: 0, byScreen: {}, banners: {}, after: 0 }; rec({ ev: "offline-on" }); }

const r224 = { mapArrivals: [], inlineBandEvents: 0, longNoteEvents: 0, eventSteps: 0, reload: null, endingNewGame: null }; const mapArrSeen = new Set(); let reloadDone = false;
// r226: carry-over sentences and outcome receipts as they are on screen: routeSummaries = the 「이전 선택의 후폭풍」 receipt text per (chapter, event heading); receipts = outcome receipt summary/body lines (dupFirst = the first body line equals the summary).
const r226 = { routeSummaries: [], receipts: [], seenRoute: new Set(), seenReceipt: new Set() };
const r227 = { eventFirst: [], seenEvent: new Set(), battleFirst: [], battleSeen: new Set() };
const r229 = { fights: [], cur: null };
const r237 = { hands: [], lastHandFp: null };
const r235 = { fatalLine: { handsWithLine: 0, presses: 0, pressesWithDetail: 0, cardOnlyChecked: 0, cardOnlyMismatch: 0, fatalChecked: 0, fatalMismatch: 0, endedChecked: 0, endedMismatch: 0, mismatches: [], fatalRecords: [] } };
const FATAL_DETAIL = () => { const el = document.querySelector("[data-part1-fatal-detail]"); if (!el) return null; try { return JSON.parse(el.getAttribute("data-part1-fatal-detail")); } catch { return null; } };
const fatalFinish = (f) => {
  const pend = f.fatalPending; if (!pend) return; delete f.fatalPending;
  const L = r235.fatalLine; const rec0 = { label: pend.label, outcome: pend.outcome, row: { total: pend.row.total, ended: pend.row.ended, cardOnly: pend.row.cardOnly }, start: pend.start, next: f.nextScreen, end: f.endLS };
  if (f.nextScreen === "FAILURE") { L.endedChecked += 1; if (!pend.row.ended) { L.endedMismatch += 1; L.mismatches.push({ kind: "ended-not-warned", ...rec0 }); } L.fatalRecords.push({ ...rec0, ok: pend.row.ended }); return; }
  if (f.nextScreen !== "CHAPTER_MAP" || !f.endLS) { L.fatalRecords.push({ ...rec0, skipped: true }); return; }
  L.fatalChecked += 1; L.endedChecked += 1;
  const okI = Math.ceil(f.endLS.injury) === Math.ceil(pend.row.total.injury), okF = Math.ceil(f.endLS.infection) === Math.ceil(pend.row.total.infection);
  if (!okI || !okF) { L.fatalMismatch += 1; L.mismatches.push({ kind: "fatal-total", ...rec0 }); }
  if (pend.row.ended) { L.endedMismatch += 1; L.mismatches.push({ kind: "warned-but-alive", ...rec0 }); }
  L.fatalRecords.push({ ...rec0, ok: okI && okF });
};
// The stats the game itself keeps (the autosave in localStorage is written on every store change): the HUD chips show peaks/rounded values on some screens, so the settlement is compared with the saved stats, not the HUD text.
const READ_LS = () => { try { const o = JSON.parse(localStorage.getItem("donggri-part1-survival-save-v1") || "null"); const st = o && (o.state ?? o).stats; if (!st) return null; return { injury: Number(st.injury ?? 0), infection: Number(st.infection ?? 0), noise: Number(st.noise ?? 0), stamina: Number(st.stamina ?? 0) }; } catch { return null; } };
const SETTLE_FN = () => { const e = document.querySelector("[data-part1-encounter-settlement]"); if (!e) return null; const q = (sel) => document.querySelector(sel); const b = e.getBoundingClientRect(); const g = document.querySelector(".encounter-stage")?.getBoundingClientRect(); return { kind: e.getAttribute("data-part1-encounter-settlement"), cause: q("[data-part1-settlement-cause]")?.textContent ?? null, gain: q("[data-part1-settlement-gain]")?.textContent ?? null, rows: [...e.querySelectorAll("li[data-part1-settlement-stat]")].map((li) => ({ label: li.getAttribute("data-part1-settlement-stat"), value: Number(li.getAttribute("data-part1-settlement-value")) })), after: q("[data-part1-settlement-after]")?.textContent ?? null, caption: q(".bp-settlement-caption")?.textContent ?? null, panelTop: Math.round(b.top), stageTop: g ? Math.round(g.top) : null }; };
const settleRecord = (f) => { fatalFinish(f); const a = f.startLS, b = f.endLS; const keys = ["부상", "감염 위험", "소음", "기력"]; const map = { 부상: "injury", "감염 위험": "infection", 소음: "noise", 기력: "stamina" }; const real = a && b ? Object.fromEntries(keys.map((k) => [k, Math.ceil(b[map[k]] - a[map[k]])])) : null; const shown = Object.fromEntries((f.settle.rows ?? []).map((r) => [r.label, r.value])); const diff = real ? Object.fromEntries(keys.map((k) => [k, (shown[k] ?? 0) - real[k]])) : null; const checked = f.nextScreen === "CHAPTER_MAP" && !!real; return { chapter: f.chapter, boss: f.boss, kind: f.settle.kind, cause: f.settle.cause, gain: f.settle.gain, rows: f.settle.rows, after: f.settle.after, caption: f.settle.caption, clippedTop: f.settle.stageTop !== null ? f.settle.stageTop - f.settle.panelTop : null, start: a, end: b, real, diff, nextScreen: f.nextScreen, checked, mismatch: checked && keys.some((k) => diff[k] !== 0), exact: checked && keys.every((k) => diff[k] === 0) }; };
const r233 = { pressTags: [], mapWin: [] };
const r244rows = []; let r244shots = 0;
const FOLDROW_FN = () => { const row = document.querySelector('[data-map-head-fold-row]'); if (!row) return null; const line = row.querySelector('[data-map-head-fold-line]'); if (!line) return null; const ax = row.querySelector('[data-map-head-fold-axis]'); const btn = row.querySelector('[data-map-head-fold-toggle]'); const H = innerHeight; const hud = document.querySelector('.hud-container'); const hudB = hud ? hud.getBoundingClientRect().bottom : 0; const bar = document.querySelector('.map-mobile-next'); const barShown = bar?.dataset.mapMobileNext === 'shown'; const limit = barShown && bar ? bar.getBoundingClientRect().top : H; const share = (b) => (b.height > 0 ? Math.max(0, Math.min(b.bottom, limit) - Math.max(b.top, hudB)) / b.height : 0); const reach = [...document.querySelectorAll('button[data-map-node-id].reachable:not(.current):not(:disabled)')].map((c) => { const b = c.getBoundingClientRect(); const n = c.querySelector('.map-node-name')?.getBoundingClientRect(); return { share: Math.round(share(b) * 100) / 100, nameIn: !!n && n.top >= hudB && n.bottom <= limit }; }); const cur = document.querySelector('button[data-map-node-id].current')?.getBoundingClientRect(); const lr = line.getBoundingClientRect(); const br = btn?.getBoundingClientRect(); const rr = row.getBoundingClientRect(); const lh = parseFloat(getComputedStyle(line).lineHeight) || 17; return { w: innerWidth, state: row.closest('[data-map-head-fold]')?.getAttribute('data-map-head-fold') ?? null, text: line.innerText.replace(/\s+/g, ' ').trim(), axis: ax ? ax.innerText.replace(/\s+/g, ' ').trim() : null, axisOwnLine: ax ? Math.round(ax.getBoundingClientRect().top - lr.top) > 4 : null, rowH: Math.round(rr.height), lineH: Math.round(lr.height), lines: Math.round(lr.height / lh), clipped: line.scrollHeight > line.clientHeight + 1, overflowX: line.scrollWidth > line.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth, btn: br ? [Math.round(br.width), Math.round(br.height)] : null, rowInWin: rr.top >= hudB - 1 && rr.bottom <= limit + 1, reach: reach.length, seen: reach.filter((r) => r.share >= 0.6).length, named: reach.filter((r) => r.share >= 0.6 && r.nameIn).length, ownShare: cur ? Math.round(share(cur) * 100) / 100 : null, ownCutByBar: cur && barShown ? Math.max(0, Math.round(cur.bottom - limit)) : 0, barShown, barH: barShown && bar ? Math.round(bar.getBoundingClientRect().height) : 0, ending: row.querySelector('[data-map-head-fold-ending]')?.innerText?.replace(/\s+/g, ' ').trim() ?? null, barEnding: document.querySelector('[data-map-bar-axis-ending]')?.innerText?.replace(/\s+/g, ' ').trim() ?? null, routeEnding: document.querySelector('[data-map-axis-ending]')?.textContent?.replace(/\s+/g, ' ').trim() ?? null, scrollY: Math.round(scrollY), endingInWin: (() => { const e = row.querySelector('[data-map-head-fold-ending]'); if (!e) return null; const eb = e.getBoundingClientRect(); return eb.height > 0 && eb.top >= hudB - 1 && eb.bottom <= limit + 1; })(), axisInWin: ax ? (ax.getBoundingClientRect().top >= hudB - 1 && ax.getBoundingClientRect().bottom <= limit + 1) : null, barAxisLast: barShown ? (document.querySelector('[data-map-bar-axis-last]')?.innerText?.replace(/\s+/g, ' ').trim() ?? null) : null, hudB: Math.round(hudB), rowTop: Math.round(rr.top), barFold: barShown ? (document.querySelector('[data-map-bar-axes-fold]')?.dataset.mapBarAxesFold ?? null) : null, barText: barShown && bar ? bar.innerText.replace(/\s+/g, ' ').trim().slice(0, 260) : null, barMore: (() => { const m = document.querySelector('[data-map-bar-axes-more]'); if (!m) return null; const mb = m.getBoundingClientRect(); return mb.height > 0 ? [Math.round(mb.width), Math.round(mb.height)] : null; })() }; };
const r228 = { edge: { steps: 0, over: 0, max: 0, byScreen: {}, examples: [] }, battleFirst2: [], battleSeen2: new Set(), mapAll: [], mapPrev: null };
const EDGE_FN = () => {
  // r228: only CONTENT (a control, or an element with its own text) counts; pictures, particles, aria-hidden decoration and other bleed that the page crops on purpose do not. An overflow:hidden ancestor does NOT excuse content (that is how a clipped column hid from the document-width check); only an overflow-x auto/scroll box that is itself inside the window does.
  const W = innerWidth; const bad = [];
  const CTL = new Set(["BUTTON", "A", "INPUT", "SELECT", "TEXTAREA", "SUMMARY", "LABEL"]);
  for (const e of document.querySelectorAll(".part1-app *")) {
    const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) continue;
    if (!(r.right > W + 0.5 || r.left < -0.5)) continue;
    if (e.closest("svg") || e.closest("[aria-hidden='true']") || ["IMG", "VIDEO", "CANVAS", "PICTURE"].includes(e.tagName)) continue;
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!CTL.has(e.tagName) && !own) continue;
    if (e.checkVisibility && !e.checkVisibility({ checkVisibilityCSS: true })) continue;
    let clipped = false; for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const cs = getComputedStyle(a); if (cs.overflowX === "auto" || cs.overflowX === "scroll") { const ar = a.getBoundingClientRect(); if (ar.right <= W + 0.5 && ar.left >= -0.5) { clipped = true; break; } } }
    if (clipped) continue;
    const cs = getComputedStyle(e); if (parseFloat(cs.opacity) < 0.02) continue;
    bad.push({ tag: e.tagName, cls: String(e.className?.baseVal ?? e.className ?? "").slice(0, 60), left: Math.round(r.left * 10) / 10, right: Math.round(r.right * 10) / 10, text: (e.textContent || "").trim().slice(0, 20) });
  }
  return { W, n: bad.length, max: bad.reduce((m, b) => Math.max(m, b.right - W, -b.left), 0), sample: bad.slice(0, 6) };
};
const EVSTACK_FN = () => {
  const c = document.querySelector(".novel-choice-card, .choice-card"); if (!c) return null; const rc = (e) => { const b = e.getBoundingClientRect(); return { top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY), h: Math.round(b.height) }; };
  const rows = []; const root = document.querySelector("#part1-main") || document.body; for (let e = c; e && e !== document.documentElement; e = e.parentElement) { for (let sib = e.previousElementSibling; sib; sib = sib.previousElementSibling) { const r = rc(sib); if (r.h > 0) rows.push({ cls: (sib.className || "").toString().replace(/\s+/g, ".").slice(0, 46) || sib.tagName, ...r, t: (sib.innerText || "").replace(/\s+/g, " ").slice(0, 30) }); } }
  const body = document.querySelector(".event-copy .typing-container, .event-copy .novel-scene-stack"); const cs = body ? getComputedStyle(body) : null;
  rows.sort((a, b) => a.top - b.top); return { rows, card: rc(c), bodyFont: cs?.fontSize, bodyLH: cs?.lineHeight };
};
const STACK_FN = () => {
  const H = innerHeight; const cards = [...document.querySelectorAll(".bp-card")]; const c1 = cards[0]; if (!c1) return null;
  const rc = (e) => { const b = e.getBoundingClientRect(); return { top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY), h: Math.round(b.height) }; };
  const root = document.querySelector(".encounter-screen"); const rows = [];
  // every element above the first card that is a "block": walk the chain of ancestors of the first card and list each ancestor's earlier siblings
  const chain = []; for (let e = c1; e && e !== root.parentElement; e = e.parentElement) chain.push(e);
  for (const a of chain) { for (let sib = a.previousElementSibling; sib; sib = sib.previousElementSibling) { const r = rc(sib); if (r.h > 0) rows.push({ cls: (sib.className || "").toString().replace(/\s+/g, ".").slice(0, 46) || sib.tagName, ...r, t: (sib.innerText || "").replace(/\s+/g, " ").slice(0, 34) }); } }
  rows.sort((a, b) => a.top - b.top);
  return { H, w: innerWidth, scrollY: Math.round(scrollY), firstNote: root.getAttribute("data-first-note"), n: cards.length, card1: rc(c1), card2Bottom: cards[1] ? rc(cards[1]).bottom : null, fully: cards.filter((c) => rc(c).bottom <= H).length, cardHs: cards.map((c) => rc(c).h), boss: root.getAttribute("data-encounter-kind") === "boss", rows };
};

const r231 = { axe: [], seenAxe: new Set(), dumps: 0, axeSrc: cfg.axe ? fs.readFileSync(cfg.axe, "utf8") : null, settleTop: [] };
const AXE_KEY_FN = () => {
  const q = (sel) => document.querySelector(sel);
  const app = q(".part1-app"); const screen = app?.getAttribute("data-screen-id") ?? "NONE"; const parts = [screen];
  if (q('[role="dialog"]')) parts.push("dialog");
  if (q("[data-part1-boss-card]")) parts.push("boss-card");
  if (q("[data-part1-encounter-settlement]")) parts.push("settlement");
  if (screen === "BATTLE") parts.push(q('[data-encounter-kind="boss"]') ? "boss" : "normal");
  if (screen === "EVENT") { parts.push(q(".choice-card, .novel-choice-card") ? "choices" : "typing"); if (q('[data-hud-fold="open"]')) parts.push("hud-open"); if (q(".outcome-copy-receipt")) parts.push("outcome"); }
  if (screen === "RESULT") parts.push(q('[data-testid="part1-new-game-from-ending"]') ? "ending" : "chapter-result");
  if (screen === "CHAPTER_MAP") parts.push(q(".map-current-description") ? "mid" : "arrival");
  if (q("[data-part1-resource-kind]")) parts.push("notice");
  return parts.join("|");
};
async function axeScan(key, step) {
  if (!r231.axeSrc) return;
  try {
    // the autosave toast fades in and out for 1.4 s: axe reads its colour mid-fade (opacity) as low contrast, so the scan waits until it is gone (waited here, counted in r231.badgeWaits)
    // the route-shift toast (.axis-shift-toast) fades too: for the scan both toasts are held at their settled, full-opacity look (animation off) so the colours axe reads are the design's, not a frame of the fade
    await page.evaluate(() => { if (!document.getElementById('__axe_settle')) { const t = document.createElement('style'); t.id = '__axe_settle'; t.textContent = '.axis-shift-toast, .axis-shift-toast *, .autosave-badge { animation: none !important; opacity: 1 !important; transition: none !important; }'; document.head.appendChild(t); } });
    { const gone = await page.waitForFunction(() => !document.querySelector('.autosave-badge'), null, { timeout: 2600 }).then(() => true).catch(() => false); if (!gone) r231.badgeStuck = (r231.badgeStuck ?? 0) + 1; }
    if (!(await page.evaluate(() => !!window.axe))) await page.evaluate(r231.axeSrc);
    const res = await page.evaluate(async () => {
      const r = await window.axe.run(document, { resultTypes: ["violations"], runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } });
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, nodes: v.nodes.slice(0, 3).map((n) => ({ target: n.target.join(" > ").slice(0, 140), html: n.html.slice(0, 140), msg: (n.any[0]?.message ?? n.all[0]?.message ?? n.none[0]?.message ?? "").slice(0, 140) })) }));
    });
    const cnt = (imp) => res.filter((v) => v.impact === imp).reduce((a, v) => a + v.n, 0);
    if (cnt("critical") + cnt("serious") > 0) { try { const geo = await page.evaluate(() => { const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return [Math.round(b.top * 10) / 10, Math.round(b.bottom * 10) / 10]; }; const hud = document.querySelector(".hud-container"); const bar = document.querySelector(".map-mobile-next"); const tb = document.querySelector("[data-map-focus='current']"); let top = null; if (tb) { const b = tb.getBoundingClientRect(); const seen = {}; for (let i = 0; i <= 6; i += 1) for (let j = 0; j <= 4; j += 1) { const x = b.left + (b.width * i) / 6 + 0.01, y = b.top + (b.height * j) / 4 + 0.01; if (y < 0 || y > innerHeight || x < 0 || x > innerWidth) continue; const el = document.elementFromPoint(x, y); const k = el ? `${el.tagName}.${String(el.className).slice(0, 40)}${el === tb || tb.contains(el) ? " (self)" : ""}` : "none"; seen[k] = (seen[k] || 0) + 1; } top = seen; }
    return { topAtPoints: top, scrollY: Math.round(scrollY), H: innerHeight, hud: r(hud), bar: bar ? { r: r(bar), shown: bar.getAttribute("data-map-mobile-next") } : null, tools: [...document.querySelectorAll(".map-board-tools button")].map((b) => ({ t: (b.textContent || "").trim().slice(0, 8), r: r(b) })), nodes: [...document.querySelectorAll("[data-map-node-id]")].map((b) => ({ id: b.getAttribute("data-map-node-id"), r: r(b) })) }; }); r231.axeGeo = (r231.axeGeo || []).concat([{ step, geo }]); await page.screenshot({ path: path.join(out, `axe_${String(step).padStart(4, "0")}.png`) }); } catch {} }
    r231.axe.push({ key, chapter: chapterNow, step, critical: cnt("critical"), serious: cnt("serious"), moderate: cnt("moderate"), minor: cnt("minor"), ids: res.map((v) => `${v.id}:${v.impact}:${v.n}`), sev: res.filter((v) => v.impact === "critical" || v.impact === "serious") });
    try { const tree = await page.locator("body").ariaSnapshot(); fs.mkdirSync(path.join(out, "a11y"), { recursive: true }); fs.writeFileSync(path.join(out, "a11y", `${String(r231.dumps).padStart(2, "0")}_${chapterNow ?? "x"}_${key.replace(/[^A-Za-z0-9_-]+/g, "_")}.yml`), tree); r231.dumps += 1; } catch (e) { rec({ ev: "a11y-dump-fail", err: String(e.message).slice(0, 120) }); }
  } catch (e) { rec({ ev: "axe-fail", key, err: String(e.message).slice(0, 160) }); }
}
const prepWaits = []; let restsHere = 0; let roomExits = { node: null, n: 0 }; let prevScreen = null; let prepCount = 0; let prepStart = 0; let step = 0; const fights = []; let fightPrev = null; let fightChapter = null; let softlockCount = 0; let lastSig = ""; let sameCount = 0; let chapterNow = null; const chaptersSeen = new Set();
let prologueMs = null; let prologueClicked = null; const events = []; const battleLog = []; const battleClicks = { cardTaps: 0, autoClicks: 0, waits: 0, autoStops: [] }; const r248Stamps = []; let autoPressed = false;
let lastBattleSnap = null; let curBattle = null; const stepsByScreen = {};
let result = { ended: null };

async function click(locator, desc, timeout = 4000) {
  // The pointer left by the last press can stand on the edge of a button whose hover lift moves it off and on again; Playwright then never calls it stable. A finger leaves no pointer.
  await page.mouse.move(0, 0).catch(() => {});
  try { await locator.click({ timeout }); return true; }
  catch (e) { rec({ ev: "clickfail", desc, err: String(e.message).split("\n")[0].slice(0, 160) }); events.push({ kind: "clickfail", desc, step }); return false; }
}

function parseChance(t) { const m = /성공\s*(\d+)\s*%/.exec(t); return m ? Number(m[1]) : null; }

const bgmSamples = []; const r295Seen = new Set();
while (step < steps && (Date.now() - startT) < maxMinutes * 60000) {
  const p = await page.evaluate(PROBE);
  const sig = JSON.stringify([p.screen, p.h, p.choices.map((c) => c.t), p.cards.map((c) => c.t), p.nodes.length, p.primary.map((b) => b.t), p.outcome.length]);
  if (sig === lastSig) sameCount++; else { sameCount = 0; lastSig = sig; }
  const screen = p.screen ?? "NONE";
  const r295Words = () => page.evaluate(() => (document.querySelector(".part1-app")?.innerText ?? "") + [...document.querySelectorAll("details")].map((e) => e.open).join("") + (document.querySelector("[data-event-id]")?.dataset.eventId ?? "")).catch(() => "");
  { // once per place: the page is taken to its end and back to its top, and what the bars stand over there is written down
    const key = `${screen}|${p.h[0] ?? ""}|${p.cards.length > 0}|${p.choices.length > 0}`;
    if (!r295Seen.has(key) && !["PROLOGUE", "NONE"].includes(screen)) {
      r295Seen.add(key); await sleep(500);
      const y = await page.evaluate(() => { const y = scrollY; scrollTo({ top: 1e6, behavior: "instant" }); return y; }).catch(() => 0); await sleep(450);
      const end = await page.evaluate(COVERED).catch(() => []);
      await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" })).catch(() => {}); await sleep(300);
      const top = await page.evaluate(COVERED).catch(() => []);
      for (const row of [...end.map((e) => ({ at: "end", ...e })), ...top.map((e) => ({ at: "top", ...e }))]) r295.covered.push({ screen, key, chapter: chapterNow, ...row });
      if (end.length + top.length) await shot(`covered_${r295.covered.length}`);
      await page.evaluate((v) => scrollTo({ top: v, behavior: "instant" }), y).catch(() => {});
    }
  }
  const r295Before = await r295Words();
  await drain275();
  if (cfg.panels && screen === "CHAPTER_MAP" && chapterNow && !panelsSeen.has(chapterNow) && !p.dlg.length) {
    panelsSeen.add(chapterNow);
    for (const name of ["내 정보", "보관함", "설정"]) {
      const b = page.getByRole("button", { name: new RegExp("^" + name) }).first();
      if (await b.count()) { await b.click({ timeout: 2500 }).catch(() => {}); await sleep(900); await shot(`panel_${chapterNow}_${name}`); await drain275(); const close = page.locator('[role="dialog"] button', { hasText: "닫기" }).first(); if (await close.count()) await close.click({ timeout: 2500 }).catch(() => {}); else await page.keyboard.press("Escape"); await sleep(400); }
    }
  }
  if (screen === "BATTLE") {
    const hand = await page.evaluate(() => [...document.querySelectorAll(".encounter-buttons .bp-card")].map((el) => { const line = [el.querySelector(".bp-card-title"), el.querySelector(".bp-card-key")].map((e) => e?.innerText ?? "").join(" ").replace(/\[\d+\]/g, "").replace(/\s+/g, " ").trim(); return { line, n: (line.match(/\d+(?:\.\d+)?/g) ?? []).length, exposed: !!el.querySelector("[data-bp-exposed]"), locked: el.disabled }; })).catch(() => []);
    const fp = hand.map((c) => c.line).join("|");
    if (hand.length && fp !== hand275) { hand275 = fp; c275.hands += 1; for (const c of hand) { c275.cards += 1; if (c.exposed) c275.exposedCards += 1; else { c275.maxNumbers = Math.max(c275.maxNumbers, c.n); if (c.n > 3) { c275.overThree += 1; c275.overThreeRows.push(c.line); } } } }
  }
  await drainPerf(screen, chapterNow);
  if (cfg.offline && r240.offline) {
    const off = r240.offline;
    const BN = () => page.evaluate(() => [...document.querySelectorAll("[data-part1-resource-kind]")].map((e) => (e.getAttribute("data-part1-resource-kind") + "/" + e.getAttribute("data-part1-resource-status") + "/" + (e.innerText || "").replace(/\s+/g, " ").slice(0, 90)))).catch(() => []);
    const WHERE = () => page.evaluate(() => ({ screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id") ?? null, h: [...document.querySelectorAll("h1,h2")].map((e) => (e.innerText || "").replace(/\s+/g, " ").slice(0, 50)).slice(0, 3), hud: (document.querySelector(".hud-container")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 160), body: (document.body?.innerText ?? "").replace(/\s+/g, " ").slice(0, 240), imgs: [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getBoundingClientRect().width > 0).length, imgAll: document.images.length })).catch((e) => ({ err: String(e.message).slice(0, 120) }));
    if (off.phase === "offline") {
      for (const b of await BN()) off.banners[b] = (off.banners[b] ?? 0) + 1;
      off.steps += 1; off.byScreen[screen] = (off.byScreen[screen] ?? 0) + 1;
      if (screen === "RESULT") {
        off.resultStep = step; off.resultMinutes = Math.round((Date.now() - startT) / 600) / 100; off.atResult = await WHERE(); off.saveAtResult = await page.evaluate((k) => { try { const s = JSON.parse(localStorage.getItem(k)); const st = s.state ?? s; return { chapter: st.currentChapterId, screen: st.currentScreenId, completed: (st.completedEvents ?? []).length, stats: st.stats }; } catch { return null; } }, SAVE_KEY);
        await shot("offline_1_result", true);
        // next chapter pressed while offline
        const pr = p.primary.find((x) => !x.d && !/최종 기록 전체 보기|저장 다시 시도/.test(x.t));
        if (pr) { await click(page.locator("button.primary-action").nth(pr.i), "offline-result-advance:" + pr.t); await sleep(6000); }
        off.afterAdvanceOffline = await WHERE(); off.bannersAfterAdvance = await BN(); await shot("offline_2_after_advance");
        // a few more presses offline on whatever came up (briefing / map), 6 s
        for (let k = 0; k < 3; k += 1) { const b = page.locator("button.primary-action:not([disabled])").first(); if (await b.count()) { await b.click({ timeout: 2000 }).catch(() => {}); await sleep(2000); } }
        off.afterMoreOffline = await WHERE(); off.bannersAfterMore = await BN(); await shot("offline_3_more");
        // connection back without a reload: does the notice clear, does 「작전 기록 다시 받기」 (or the advance button) open the next chapter?
        await ctx.setOffline(false); await sleep(8000);
        off.afterOnlineNoReload = await WHERE(); off.bannersAfterOnline = await BN();
        { const retry = page.getByRole("button", { name: /작전 기록 다시 받기/ }).first(); let pressed = null; if (await retry.count()) { await retry.click({ timeout: 2000 }).catch(() => {}); pressed = "retry"; await sleep(5000); } else if ((await WHERE()).screen === "RESULT") { const adv = page.locator("button.primary-action:not([disabled])").first(); if (await adv.count()) { await adv.click({ timeout: 2000 }).catch(() => {}); pressed = "advance"; await sleep(5000); } } off.afterRetry = { pressed, where: await WHERE(), banners: await BN() }; }
        await shot("offline_3b_online_no_reload");
        off.saveBeforeOfflineReload = await page.evaluate((k) => { try { const s = JSON.parse(localStorage.getItem(k)); const st = s.state ?? s; return { chapter: st.currentChapterId, screen: st.currentScreenId, completed: (st.completedEvents ?? []).length }; } catch { return null; } }, SAVE_KEY);
        await ctx.setOffline(true); await sleep(500);
        // reload while offline
        let relErr = null; try { await page.reload({ waitUntil: "domcontentloaded", timeout: 15000 }); } catch (e) { relErr = String(e.message).slice(0, 200); }
        await sleep(1500);
        off.offlineReload = { error: relErr, url: page.url(), where: await WHERE() }; await shot("offline_4_reload_offline");
        await ctx.setOffline(false);
        let backErr = null; try { if (relErr || !/^https?:/.test(page.url())) await page.goto(url, { waitUntil: "load", timeout: 60000 }); else await page.reload({ waitUntil: "load", timeout: 60000 }); } catch (e) { backErr = String(e.message).slice(0, 200); }
        await sleep(1500);
        const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); let contPressed = false; if (await cont.count()) { await cont.click().catch(() => {}); contPressed = true; }
        await sleep(3000);
        off.onlineReload = { error: backErr, contPressed, where: await WHERE(), banners: await BN(), save: await page.evaluate((k) => { try { const s = JSON.parse(localStorage.getItem(k)); const st = s.state ?? s; return { chapter: st.currentChapterId, screen: st.currentScreenId, completed: (st.completedEvents ?? []).length, stats: st.stats }; } catch { return null; } }, SAVE_KEY) };
        await shot("offline_5_reload_online");
        off.phase = "online"; rec({ ev: "offline-result", off }); continue;
      }
    } else if (off.phase === "online") {
      off.after += 1; off.lastScreenOnline = screen;
      if (off.after >= (cfg.offline.stepsAfter ?? 14)) { off.endWhere = await WHERE(); result.ended = "offline-probe-done"; break; }
    }
  }
  if (screen !== "NONE" && !/장면을 준비하고 있습니다/.test(p.main ?? "")) { const ed = await page.evaluate(EDGE_FN); r228.edge.steps += 1; const bs = (r228.edge.byScreen[screen] ??= { steps: 0, over: 0, max: 0 }); bs.steps += 1; if (ed.n > 0) { r228.edge.over += 1; bs.over += 1; bs.max = Math.max(bs.max, ed.max); r228.edge.max = Math.max(r228.edge.max, ed.max); if (r228.edge.examples.length < 12) { const ex = { step, screen, n: ed.n, max: ed.max, sample: ed.sample };
      // r234: what the over-the-edge HUD button is doing at that moment (animations, transforms), the same measure again after 1.5 s, and a photo; the r233 probes read the first .audio-mixer-toggle (「설정」), this finds the button by its text.
      ex.now = await page.evaluate(() => { const b = [...document.querySelectorAll(".audio-mixer-toggle")].find((e) => (e.textContent || "").trim() === "오디오"); if (!b) return null; const r = b.getBoundingClientRect(); const anim = (el) => el.getAnimations ? el.getAnimations({ subtree: false }).map((a) => a.animationName || a.transitionProperty || a.constructor.name) : []; const chain = []; for (let e = b; e && e !== document.body; e = e.parentElement) { const cs = getComputedStyle(e); chain.push({ cls: String(e.className).slice(0, 40), tf: cs.transform === "none" ? "" : cs.transform, pos: cs.position, anim: anim(e), left: Math.round(e.getBoundingClientRect().left * 10) / 10 }); } return { left: r.left, right: r.right, w: r.width, chain: chain.slice(0, 6) }; });
      try { await page.screenshot({ path: path.join(out, `edge_${String(step).padStart(4, "0")}.png`) }); } catch {}
      await new Promise((r) => setTimeout(r, 1500));
      ex.later = await page.evaluate(() => { const b = [...document.querySelectorAll(".audio-mixer-toggle")].find((e) => (e.textContent || "").trim() === "오디오"); if (!b) return null; const r = b.getBoundingClientRect(); return { left: r.left, right: r.right, W: innerWidth }; });
      r228.edge.examples.push(ex); } } }
  if (screen === "EVENT") { const eb = await page.evaluate(() => ({ inline: !!document.querySelector("[data-event-inline-band]"), longNote: !!document.querySelector("[data-event-long-note]") })); r224.eventSteps += 1; if (eb.inline) r224.inlineBandEvents += 1; if (eb.longNote) r224.longNoteEvents += 1; }
  if (screen === "EVENT") { const cap = await page.evaluate(() => { const rs = document.querySelector("[data-testid=\"p1-route-summary\"] p"); const rc = document.querySelector(".outcome-copy-receipt"); return { rs: rs ? rs.innerText.trim() : null, h: (document.querySelector("h1,h2")?.innerText ?? "").slice(0, 40), rcS: rc?.querySelector("strong")?.innerText.trim() ?? null, rcL: rc ? [...rc.querySelectorAll("li")].map((x) => x.innerText.trim()) : null }; }); const key = `${chapterNow}|${cap.h}|${(cap.rs ?? cap.rcS ?? "").slice(0, 40)}`; if (cap.rs && !r226.seenRoute.has(key)) { r226.seenRoute.add(key); r226.routeSummaries.push({ chapter: chapterNow, step, h: cap.h, text: cap.rs }); } if (cap.rcS !== null && !r226.seenReceipt.has(key)) { r226.seenReceipt.add(key); r226.receipts.push({ chapter: chapterNow, step, h: cap.h, summary: cap.rcS, lines: cap.rcL, dupFirst: !!(cap.rcL && cap.rcL[0] === cap.rcS) }); } }
  if (screen === "EVENT" && (cfg.foldWaitMs ?? 0) > 0) { const tw = Date.now(); let pressedHere = false; while (Date.now() - tw < cfg.foldWaitMs && (await page.evaluate(() => document.querySelector("main.event-screen")?.dataset.bodyFold === "voice"))) {
    if (!pressedHere && cfg.pressShortcut !== false) { const sc = page.locator('.event-choice-band[data-event-choice-band="shown"][data-event-choice-band-mode="voice"] button').first(); if (await sc.count()) { pressedHere = true; r243.seen += 1; if (r243.seen % 2 === 1) {
      const before = await page.evaluate(() => ({ ev: document.querySelector("main.event-screen")?.dataset.eventId ?? null, playing: window.__r237playing ? window.__r237playing() : 0, scrollY: Math.round(scrollY), cardTop: Math.round((document.querySelector(".event-screen .ch01-decision-launcher") ?? document.querySelector(".event-screen .novel-choice-rail .novel-choice-card"))?.getBoundingClientRect().top ?? -1) }));
      if (r243.presses.length < 6) await shot(`scb_${String(step).padStart(4, "0")}`, false).catch(() => {});
      await sc.click({ timeout: 2000 }).catch(() => {}); await sleep(900);
      const after = await page.evaluate(() => { const card = document.querySelector(".event-screen .ch01-decision-launcher") ?? document.querySelector(".event-screen .novel-choice-rail .novel-choice-card"); const hud = document.querySelector(".hud-container"); const a = document.activeElement; return { playing: window.__r237playing ? window.__r237playing() : 0, scrollY: Math.round(scrollY), cardTop: Math.round(card?.getBoundingClientRect().top ?? -1), H: innerHeight, hudBottom: Math.round(hud?.getBoundingClientRect().bottom ?? 0), focusInRail: !!(a && a.closest(".novel-choice-rail")), focusTag: a ? `${a.tagName}.${(a.className || "").toString().split(" ")[0]}` : null, bandShown: document.querySelector(".event-choice-band")?.dataset.eventChoiceBand === "shown", fold: document.querySelector("main.event-screen")?.dataset.bodyFold ?? null }; });
      // r247: a press whose 0.9 s reading falls into the pause between two lines (260 ms after a clip ends plus the next clip's start) read 0 recordings although the sequence went on (EV_CH04_SECURITY_BADGES: its first clip is 4.15 s
      // and ends right there in every first-choice run). The reading is taken again every 100 ms for up to 1.5 s; lateMs = how long until a recording played again (null = none did).
      after.lateMs = null; if (before.playing > 0 && after.playing === 0) { for (let waited = 100; waited <= 1500; waited += 100) { await sleep(100); if (await page.evaluate(() => (window.__r237playing ? window.__r237playing() : 0)) > 0) { after.lateMs = waited; break; } } }
      r243.presses.push({ step, chapter: chapterNow, ...before, after, ok: after.cardTop >= after.hudBottom && after.cardTop <= after.H - 44 && !after.bandShown, playingKept: before.playing === 0 || after.playing > 0 || after.lateMs !== null, playingAt900: after.playing > 0 }); if (r243.presses.length <= 6) await shot(`sc_${String(step).padStart(4, "0")}`, true).catch(() => {}); } } }
    await sleep(150); } }
  if (screen === "EVENT") { const ef = await page.evaluate(() => {
    if (document.querySelector(".event-reveal-skip") || document.querySelectorAll(".event-copy .typing-rest").length > 0 || document.querySelectorAll(".event-copy .typing-container.is-pending").length > 0) return null;
    const H = innerHeight; const hud = document.querySelector(".hud-container"); const hs = hud ? getComputedStyle(hud) : null; const hudBottom = hud && hs && ["sticky", "fixed"].includes(hs.position) ? Math.round(hud.getBoundingClientRect().bottom) : 0;
    const R = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2) return null; return { top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY) }; };
    const inView = (r) => !!r && r.top >= hudBottom && r.bottom <= H;
    const card = R(document.querySelector(".novel-choice-card, .choice-card")); const inline = R(document.querySelector("[data-event-inline-band]")); const note = R(document.querySelector("[data-event-long-note]")); const carry = R(document.querySelector(".route-summary-receipt"));
    const fixedEl = [...document.querySelectorAll(".event-choice-band")].find((b) => b.dataset.eventChoiceBand === "shown");
    return { h: (document.querySelector(".event-title")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 40), H, cards: document.querySelectorAll(".novel-choice-card, .choice-card").length, cardIn: !!card && card.top < H, cardInWin: !!card && (card.top - Math.round(scrollY)) >= hudBottom && (card.top - Math.round(scrollY)) <= H - 44, scrollYAtRest: Math.round(scrollY), inlineIn: inView(inline), noteIn: inView(note), fixedIn: !!fixedEl, carryTop: carry ? carry.top : null, carryIn: inView(carry), outcome: !!document.querySelector(".outcome-copy-receipt"), foldState: document.querySelector("main.event-screen")?.dataset.bodyFold ?? null };
  }); if (ef) ef.voicePending = ef.foldState === "voice"; if (ef && ef.cards > 0) { const k = `${chapterNow}|${ef.h}`; if (!r227.seenEvent.has(k)) { r227.seenEvent.add(k); ef.stack = await page.evaluate(EVSTACK_FN); if (process.env.EXPERIMENTS_EVENT) { ef.exp = {}; const cardTop = () => page.evaluate(() => { const c = document.querySelector(".novel-choice-card, .choice-card"); if (!c) return null; const b = c.getBoundingClientRect(); return { top: Math.round(b.top + scrollY), H: innerHeight, scrollY: Math.round(scrollY) }; }); ef.cardPage = await cardTop(); for (const ex of JSON.parse(fs.readFileSync(process.env.EXPERIMENTS_EVENT, "utf8"))) { await page.evaluate((css) => { const t = document.createElement("style"); t.id = "__exp"; t.textContent = css; document.head.appendChild(t); }, ex.css); await sleep(250); const ct = await cardTop(); const ed = await page.evaluate(EDGE_FN); ef.exp[ex.name] = { top: ct?.top ?? null, over: ed.n }; await page.evaluate(() => document.getElementById("__exp")?.remove()); await sleep(100); } } r227.eventFirst.push({ chapter: chapterNow, step, ...ef, indicator: ef.cardIn || ef.inlineIn || ef.noteIn || ef.fixedIn }); } } }
  if (screen === "BATTLE") { const hh = await page.evaluate(() => { const cards = [...document.querySelectorAll(".bp-card")]; if (!cards.length) return null; const open = cards.filter((c) => !c.disabled); const priced = open.filter((c) => c.querySelector("[data-bp-price]")); const fl = document.querySelector("[data-part1-fatal-lose]"); const wrap = document.querySelector("[data-part1-fatal-wrap]"); const more = document.querySelector(".encounter-fatal-more"); const fr = fl ? fl.getBoundingClientRect() : null; return { fp: cards.map((c) => (c.querySelector(".bp-card-title")?.innerText ?? "").trim()).join("|") + "#" + open.length + "#" + priced.length, cards: cards.length, open: open.length, priced: priced.length, free: open.length - priced.length, prices: priced.map((c) => Number(c.querySelector("[data-bp-price]").getAttribute("data-bp-price"))), boss: document.querySelector("[data-encounter-kind]")?.getAttribute("data-encounter-kind") === "boss", fatalShown: !!fl, fatalList: fl?.getAttribute("data-part1-fatal-list") ?? null, fatalRows: fl ? fl.querySelectorAll(".encounter-fatal-lose-row").length : 0, fatalMore: !!more, fatalMoreH: more ? Math.round(more.getBoundingClientRect().height) : 0, fatalH: fr ? Math.round(fr.height + (more ? more.getBoundingClientRect().height : 0)) : 0, w: innerWidth }; }); if (hh && r237.lastHandFp !== hh.fp) { r237.lastHandFp = hh.fp; r237.hands.push({ chapter: chapterNow, fight: fights.length, ...hh }); } }
  if (screen === "BATTLE" && !r227.battleSeen.has(fights.length)) { const bf = await page.evaluate(() => { const H = innerHeight; const cards = [...document.querySelectorAll(".bp-card")].map((c) => { const b = c.getBoundingClientRect(); return { top: Math.round(b.top + scrollY), bottom: Math.round(b.bottom + scrollY) }; }); if (!cards.length) return null; return { H, w: innerWidth, n: cards.length, fully: cards.filter((c) => c.bottom <= H).length, card2Bottom: cards[1]?.bottom ?? null, boss: document.querySelector("[data-encounter-kind]")?.getAttribute("data-encounter-kind") === "boss" }; }); if (bf) { r227.battleSeen.add(fights.length); r227.battleFirst.push({ chapter: chapterNow, fight: fights.length, ...bf }); } }
  if (screen === "BATTLE" && !r228.battleSeen2.has(fights.length)) { r228.battleSeen2.add(fights.length); await sleep(1500); const st = await page.evaluate(STACK_FN);
    // EXPERIMENTS (env, a JSON file [{name, css}]): the same real first screen re-measured with extra CSS added for 200 ms, so the savings of each rule are read on the same hand and state.
    if (st && process.env.EXPERIMENTS) { st.exp = {}; for (const ex of JSON.parse(fs.readFileSync(process.env.EXPERIMENTS, "utf8"))) { await page.evaluate((css) => { const t = document.createElement("style"); t.id = "__exp"; t.textContent = css; document.head.appendChild(t); }, ex.css); await sleep(250); const m = await page.evaluate(() => { const H = innerHeight; const cards = [...document.querySelectorAll(".bp-card")].map((c) => c.getBoundingClientRect()); return { c2b: Math.round((cards[1]?.bottom ?? 0) + scrollY), fully: cards.filter((c) => c.bottom + scrollY <= H).length }; }); const ed = await page.evaluate(EDGE_FN); st.exp[ex.name] = { ...m, over: ed.n }; await page.evaluate(() => document.getElementById("__exp")?.remove()); await sleep(100); } }
    if (st) { r228.battleFirst2.push({ chapter: chapterNow, fight: fights.length, ...st }); if (r228.battleFirst2.length <= 8) await page.screenshot({ path: path.join(out, `bf2_${String(fights.length).padStart(2, "0")}.png`) }); } }
  if (screen === "CHAPTER_MAP" && r228.mapPrev !== "CHAPTER_MAP") { await sleep(1900); const first = !mapArrSeen.has(chapterNow); const ma = await page.evaluate(() => {
    const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); if (b.width < 1 || b.height < 1) return null; return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
    const hud = rc(document.querySelector(".hud-container")); const hudB = hud ? hud.bottom : 0; const bar = document.querySelector(".map-mobile-next"); const barShown = bar?.dataset.mapMobileNext === "shown"; const limit = barShown && bar ? bar.getBoundingClientRect().top : H;
    const d = rc(document.querySelector(".map-current-description")); const cur = rc(document.querySelector("button[data-map-node-id].current"));
    const inWin = (r) => !!r && r.top >= hudB && r.bottom <= limit;
    const bl = document.querySelector('[data-map-bar-axis-last]'); const al = document.querySelector('[data-map-axis-last]'); const bw = document.querySelector('[data-map-bar-axis-what]'); const barEl = document.querySelector('.map-mobile-next'); const barR = barEl ? barEl.getBoundingClientRect() : null; const winOf = (e) => { const b = e.getBoundingClientRect(); return b.top >= hudB && b.bottom <= limit; }; const cards = [...document.querySelectorAll('button[data-map-node-id]')]; const nodeWin = { total: cards.length, reachTotal: cards.filter((c) => !c.disabled).length, lockTotal: cards.filter((c) => c.disabled).length, reachIn: cards.filter((c) => !c.disabled && winOf(c)).length, lockIn: cards.filter((c) => c.disabled && winOf(c)).length, anyIn: cards.filter(winOf).length, foldRow: !!document.querySelector('[data-map-locked-fold]'), foldText: document.querySelector('[data-map-locked-fold]')?.innerText?.replace(/\s+/g, ' ').trim() ?? null, canvasH: Math.round(document.querySelector('.map-canvas')?.getBoundingClientRect().height ?? 0), canvasTop: Math.round((document.querySelector('.map-canvas')?.getBoundingClientRect().top ?? 0) + scrollY) }; return { nodeWin, H, w: innerWidth, scrollY: Math.round(scrollY), barTop: Math.round(limit), hudB: Math.round(hudB), desc: d, cur, descIn: inWin(d), curIn: inWin(cur), curBehindBar: !!cur && cur.bottom > limit && cur.top < H, both: inWin(d) && inWin(cur), axisLastBar: bl ? bl.innerText.replace(/\s+/g, ' ').trim() : null, axisLastAbove: al ? al.innerText.replace(/\s+/g, ' ').trim() : null, axisWhatBar: bw ? bw.innerText.replace(/\s+/g, ' ').trim() : null, barH: barR ? Math.round(barR.height) : null, barShown };
  }); r228.mapAll.push({ chapter: chapterNow, step, first, ...ma }); { const fr = await page.evaluate(FOLDROW_FN).catch(() => null); if (fr) { if (fr.barFold === "folded" && fr.barMore) { const barNow = () => page.evaluate(() => { const bar = document.querySelector('.map-mobile-next'); return { h: Math.round(bar.getBoundingClientRect().height), fold: document.querySelector('[data-map-bar-axes-fold]')?.dataset.mapBarAxesFold ?? null, text: bar.innerText.replace(/\s+/g, ' ').trim().slice(0, 400), more: (() => { const m = document.querySelector('[data-map-bar-axes-more]'); const mb = m?.getBoundingClientRect(); return mb ? [Math.round(mb.width), Math.round(mb.height)] : null; })(), ox: document.documentElement.scrollWidth > innerWidth }; }); await page.screenshot({ path: path.join(out, `barfold_${step}_folded.png`) }).catch(() => {}); const more = page.locator('[data-map-bar-axes-more]').first(); await more.click().catch(() => {}); await page.waitForTimeout(250); const opened = await barNow().catch(() => null); await page.screenshot({ path: path.join(out, `barfold_${step}_open.png`) }).catch(() => {}); await more.click().catch(() => {}); await page.waitForTimeout(250); const again = await barNow().catch(() => null); fr.barPress = { opened, again }; }
    r244rows.push({ chapter: chapterNow, step, ...fr }); if (fr.axis && r244shots < 6) { r244shots += 1; await page.screenshot({ path: path.join(out, `foldaxis_${r244shots}.png`) }).catch(() => {}); } } } }
  r228.mapPrev = screen;
  if (screen !== prevScreen) { if (screen === "SAFEHOUSE") restsHere = 0; prevScreen = screen; }
  if (screen === "EVENT" || screen === "BATTLE" || screen === "RESULT") roomExits = { node: null, n: 0 };
  if (screen === "BATTLE" && fightPrev !== "BATTLE") { const hs = /기력\s*(\d+)/.exec(p.hud); fights.push({ chapter: chapterNow, picks: [], marked: [], moveLines: [], boss: await page.evaluate(() => document.querySelector("[data-encounter-kind]")?.getAttribute("data-encounter-kind") === "boss"), obs: 0, startStamina: hs ? Number(hs[1]) : null, startHud: p.hud.slice(0, 120), bossIntro: /보스/.test(p.main) }); }
  fightPrev = screen;
  // r229: a fight record of its own (two fights can follow each other on the BATTLE screen, so the screen id alone does not mark the start of one): the autosaved stats at the first BATTLE step, the settlement panel when it shows,
  // and the autosaved stats at the first step after it (the next screen decides whether the change is the fight's alone: an event's own entry cost lands in the same moment, so only a map after the fight is checked).
  if (screen === "BATTLE") {
    if (!r229.cur) r229.cur = { chapter: chapterNow, boss: await page.evaluate(() => document.querySelector("[data-encounter-kind]")?.getAttribute("data-encounter-kind") === "boss"), startLS: await page.evaluate(READ_LS), settle: null };
    const sp = await page.evaluate(SETTLE_FN);
    if (sp) { if (!r229.cur.settle) r229.cur.settle = sp; }
    else if (r229.cur.settle) { r229.cur.endLS = await page.evaluate(READ_LS); r229.cur.nextScreen = "BATTLE"; r229.fights.push(settleRecord(r229.cur)); r229.cur = { chapter: chapterNow, boss: false, startLS: r229.cur.endLS, settle: null }; }
  } else if (r229.cur && screen !== "NONE") {
    if (r229.cur.settle) { r229.cur.endLS = await page.evaluate(READ_LS); r229.cur.nextScreen = screen; r229.fights.push(settleRecord(r229.cur)); }
    r229.cur = null;
  }
  const injM = /부상(?: 누적)?\s*(\d+)\s*%/.exec(p.hud); const injury = injM ? Number(injM[1]) : 0;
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
  if (r231.axeSrc && screen !== "NONE" && screen !== "PROLOGUE" && !/장면을 준비하고 있습니다/.test(p.main ?? "")) {
    const k0 = await page.evaluate(AXE_KEY_FN); const kk = `${chapterNow ?? "x"}|${k0}`;
    if (!r231.seenAxe.has(kk)) { await sleep(1000); const k1 = await page.evaluate(AXE_KEY_FN); if (k1 === k0) { r231.seenAxe.add(kk); await axeScan(k0, step); } }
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
  let m = await page.evaluate(METRICS);
  // r223: a band sample that overlaps a control may be a frame before the bar's own re-check (typing growth, scroll); measure it again 300 ms later and count the settled value separately.
  if (m.band && m.band.ctlPx > 0) { agg.bandCtlTransient = (agg.bandCtlTransient ?? 0) + 1; { let prevY = -1; for (let k = 0; k < 12; k += 1) { const y = await page.evaluate(() => Math.round(window.scrollY)); if (y === prevY) break; prevY = y; await sleep(150); } } await sleep(200); const m2 = await page.evaluate(METRICS); if (m2.band) { agg.bandCtlSettledSamples = (agg.bandCtlSettledSamples ?? 0) + 1; if (m2.band.ctlPx > 0) { agg.bandCtlSettledN = (agg.bandCtlSettledN ?? 0) + 1; (agg.bandCtlKeys ??= []).push(m2.band.ctlKey); agg.bandCtlSettledMax = Math.max(agg.bandCtlSettledMax ?? 0, m2.band.ctlPx); } } m = m2; }
  addAgg(m, step, screen);
  if (m.overflowX > 1 || m.hudTop < 0) { const key = `ov_${screen}_${step}`; if (!shotSeen.has(key) && shotSeen.size < 400) { shotSeen.add(key); await shot(`anom_${String(step).padStart(4, "0")}_${screen}`); } }

  if (cfg.goal && !goalLog.set && chapterNow === "CH01" && screen === "RESULT") {
    await sleep(1500);
    await page.locator(".route-goal__fold > summary").first().click();
    await page.locator(`[data-goal-option="${cfg.goal}"] input`).first().click();
    goalLog.set = await page.evaluate(() => localStorage.getItem("donggri-part1-route-goal-v1"));
    await shot("goal_set");
  }
  if (cfg.goal && screen === "RESULT") { const line = await page.evaluate(() => (document.querySelector("[data-part1-goal-delta]")?.innerText ?? document.querySelector(".result-aimed-path")?.innerText ?? "").replace(/\s+/g, " ")).catch(() => ""); if (line && !goalLog.settlements.some((row) => row.line === line)) goalLog.settlements.push({ chapter: chapterNow, line }); }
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
  if (screen !== "BATTLE") autoPressed = false;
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
      if (cfg.goal) {
        const marks = await page.evaluate(() => [...document.querySelectorAll(".choice-card")].map((card) => { const line = card.querySelector("[data-choice-ending-shift]"); return { shift: line?.getAttribute("data-choice-ending-shift") ?? null, text: (line?.innerText ?? "").replace(/\s+/g, " ") }; }));
        const of = (c) => marks[c.i]?.shift ?? null;
        pick = en.find((c) => of(c) === "closer") ?? en.find((c) => of(c) !== "farther") ?? en[0];
        goalLog.picks.push({ step, chapter: chapterNow, id: pick.id, shift: of(pick), line: marks[pick.i]?.text ?? "", passed: en.filter((c) => c !== pick && of(c)).map((c) => ({ id: c.id, shift: of(c), line: marks[c.i].text })) });
      }
      { if (/한 갈래 길/.test(pick.t)) { const timer = await page.evaluate(() => !!document.querySelector(".single-path-timer")).catch(() => null); r233.pressTags.push({ step, kind: "singlepath", armed: timer ? "armed" : "none" }); } } acted = await click(page.locator(".choice-card").nth(pick.i), "choice:" + pick.id); desc = `choice:${pick.id}|${pick.t.slice(0, 40)}`;
    } else if (p.outcome.length && !p.outcome[0].d) { { const armed = await page.evaluate(() => document.querySelector('[data-outcome-auto-meter]')?.getAttribute('data-outcome-auto-meter') ?? 'none').catch(() => 'err'); r233.pressTags.push({ step, kind: 'outcome', armed }); } acted = await click(page.locator('[data-testid="outcome-progression-control"]'), "outcome"); desc = "outcome"; }
    else if (p.reveal && sameCount > 6) { acted = await click(page.locator(".event-reveal-skip"), "reveal-skip"); desc = "reveal-skip"; }
    else if (p.primary.find((x) => !x.d)) { const b = p.primary.find((x) => !x.d); acted = await click(page.locator("button.primary-action").nth(b.i), "event-primary:" + b.t); desc = "event-primary:" + b.t; }
  } else if (screen === "BATTLE" && (await page.locator("[data-part1-encounter-settlement]").count())) {
    await sleep(700); const next = page.locator("[data-part1-settlement-next]"); acted = await click((await next.count()) ? next.first() : page.locator("[data-part1-encounter-settlement]").first(), "settlement"); desc = "settlement";
  } else if (screen === "BATTLE") {
    const aff = p.cards.filter((c) => !c.d);
    // r224: one reload inside the first fight that has a hand press (after the card's 3 s hand-over); the fight must come back at the same pressure with the same repeat counts and no second entry cost.
    const isBossNow = !!fights.at(-1)?.boss; const wantOrd = cfg.reloadInBattle && !reloadDone && !isBossNow; const wantBoss = cfg.reloadInBoss && !bossReloadDone && isBossNow;
    if ((wantOrd || wantBoss) && (fights.at(-1)?.picks.length ?? 0) >= 1 && aff.length) {
      if (wantBoss) bossReloadDone = true; else reloadDone = true; await sleep(2600); await drainPerf(screen, chapterNow);
      const SNAP = () => page.evaluate(() => ({ pressure: (document.querySelector(".encounter-pressure strong")?.innerText ?? "").replace(/\s+/g, ""), repeats: [...document.querySelectorAll("[data-bp-repeat]")].map((e) => (e.closest(".bp-card")?.querySelector(".bp-card-title")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 14) + ":" + e.getAttribute("data-bp-repeat")).sort(), cards: [...document.querySelectorAll(".bp-card")].map((e) => (e.querySelector(".bp-card-title")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 14)), hud: (((document.querySelector(".part1-app")?.innerText ?? "").replace(/\s+/g, " ").match(/부상 누적 \d+ 감염 위험 \d+ 소음 \d+ 기력 \d+\/100/) ?? [""])[0]), logTail: [...document.querySelectorAll(".battle-log-list p")].slice(-2).map((e) => e.innerText.slice(0, 60)) }));
      const HANDREC = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem("donggri-part1-battle-hand-v1") ?? "null"); } catch { return "unreadable"; } });
      const beforeSnap = await SNAP(); const handBefore = await HANDREC();
      await page.reload({ waitUntil: "networkidle" }); await sleep(1500);
      const cont = page.getByRole("button", { name: /작전 계속|이어/ }).first(); if (await cont.count()) await cont.click().catch(() => {});
      let back = false; for (let k = 0; k < 24; k += 1) { await sleep(400); if ((await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id"))) === "BATTLE") { back = true; break; } }
      await sleep(1800);
      const afterSnap = await SNAP(); const handAfter = await HANDREC();
      const st = (s) => { const m = /기력\s*(\d+)/.exec(s.hud); return m ? Number(m[1]) : null; }; const inj = (s) => { const m = /부상 누적\s*(\d+)/.exec(s.hud); return m ? Number(m[1]) : null; };
      const relRec = { handBefore, handAfter, chapter: chapterNow, boss: !!wantBoss, backInBattle: back, before: beforeSnap, after: afterSnap, samePressure: beforeSnap.pressure === afterSnap.pressure, sameRepeats: JSON.stringify(beforeSnap.repeats) === JSON.stringify(afterSnap.repeats), sameCards: JSON.stringify(beforeSnap.cards) === JSON.stringify(afterSnap.cards), sameCardSet: JSON.stringify([...beforeSnap.cards].sort()) === JSON.stringify([...afterSnap.cards].sort()), staminaBefore: st(beforeSnap), staminaAfter: st(afterSnap), injuryBefore: inj(beforeSnap), injuryAfter: inj(afterSnap) };
      if (wantBoss) r240.bossReload = relRec; else { r224.reload = relRec; }
      try { await page.screenshot({ path: path.join(out, wantBoss ? "reload_boss_after.png" : "reload_normal_after.png") }); } catch {}
      rec({ ev: wantBoss ? "boss-reload" : "battle-reload", back, samePressure: relRec.samePressure, sameRepeats: relRec.sameRepeats, sameCards: relRec.sameCards });
      continue;
    }
    // r212: battle "auto" presses 「이 교전 자동 진행」 once per encounter whenever it is enabled, waits while the screen plays the rounds, and takes over by hand (the rules below)
    // for one round after the run stopped by itself or where the screen keeps the first round for the player (boss). Every other battle value behaves as before.
    const autoInfo = battle === "auto" ? await page.evaluate(() => { const b = document.querySelector("[data-part1-auto-run]"); return b ? { state: b.getAttribute("data-part1-auto-run"), d: b.disabled, note: document.querySelector("[data-part1-auto-note]")?.textContent ?? "", panel: document.querySelector("[data-part1-auto-panel]")?.getAttribute("data-part1-auto-panel") ?? null } : null; }) : null;
    if (autoInfo && autoInfo.state === "on") { battleClicks.waits++; await sleep(500); continue; }
    if (autoInfo && autoInfo.state === "off" && !autoInfo.d && !autoPressed) { acted = await click(page.locator("[data-part1-auto-run]"), "battle-auto"); desc = "battle-auto"; battleClicks.autoClicks++; autoPressed = true; await sleep(300); }
    else if (aff.length) {
      if (autoInfo && /멈춤/.test(autoInfo.note) && !battleClicks.autoStops.includes(autoInfo.note)) battleClicks.autoStops.push(autoInfo.note);
      if (autoInfo && autoPressed && /멈춤/.test(autoInfo.note)) { battleClicks.autoStopCount = (battleClicks.autoStopCount ?? 0) + 1; (battleClicks.autoStopLog ??= []).push({ fight: fights.length, chapter: fights.at(-1)?.chapter ?? null, note: autoInfo.note.slice(0, 200) }); } // r223: every stop, not only new wordings
      autoPressed = false; // the run is over or never started: this round is by hand, then the button may be pressed again
      let pick = aff[0];
      if (heal && injury >= 50) { const tie = aff.find((c) => /상처를 묶고/.test(c.t)); if (tie) pick = tie; }
      if (battle === "low") pick = aff.reduce((a, b) => ((parseChance(b.t) ?? 100) < (parseChance(a.t) ?? 100) ? b : a), aff[0]);
      if (battle === "high") pick = aff.reduce((a, b) => ((parseChance(b.t) ?? 0) > (parseChance(a.t) ?? 0) ? b : a), aff[0]);
      if (battle === "fit") {
        const cur = fights.at(-1); const labelOf = (t) => t.replace(/^\S+\s/u, "").split(/ (?:성공|빠져나가기|먼저|보스|물자)/u)[0].trim();
        const failCost = (t) => { const m = /실패하면\s*([\s\S]*)/u.exec(t); return m ? [...m[1].matchAll(/(?:부상|감염|소음)\s*\+?(\d+)/gu)].reduce((a, x) => a + Number(x[1]), 0) : 0; };
        const used = (c) => (cur?.picks ?? []).includes(labelOf(c.t));
        const score = (c) => { const ch = (parseChance(c.t) ?? 40) / 100; return ch - (1 - ch) * (failCost(c.t) / 40) + (/성공하면 이탈(?! 가능)/u.test(c.t) ? 0.15 : /성공하면 이탈 가능/u.test(c.t) ? 0.05 : 0) + (/^◎/u.test(c.t) && !(cur?.obs > 0) ? 0.12 : 0) - (/^◎/u.test(c.t) && (cur?.obs > 0) ? 0.3 : 0); };
        const pool = aff.filter((c) => !used(c)); const from = pool.length ? pool : aff;
        pick = from.reduce((a, b) => (score(b) > score(a) ? b : a), from[0]);
      }
      const before = await page.evaluate(() => (document.querySelector("#part1-main")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 900));
      { const cur0 = fights.at(-1); if (cur0) { const mk = await page.locator(".bp-card").nth(pick.i).getAttribute("data-bp-move").catch(() => null); cur0.marked.push(mk ?? ""); const ml = await page.evaluate(() => document.querySelector("[data-part1-threat-move-line]")?.textContent ?? "").catch(() => ""); cur0.moveLines.push(ml); } }
      const pre275 = await page.evaluate((i) => { const c = document.querySelectorAll(".bp-card")[i]; const ids = (c?.getAttribute("aria-describedby") ?? "").split(" "); const el = document.getElementById(ids.find((x) => x.startsWith("bp-cost-")) ?? ""); return { cost: el?.textContent ?? "", chips: [...(c?.querySelectorAll(".encounter-action-chip") ?? [])].map((e) => e.textContent), at: Date.now() }; }, pick.i).catch(() => null);
      const fl0 = await page.evaluate(FATAL_DETAIL).catch(() => null); const lsPre = await page.evaluate(READ_LS).catch(() => null); if (fl0) r235.fatalLine.handsWithLine += 1; r235.fatalLine.presses += 1;
      acted = await click(page.locator(".bp-card").nth(pick.i), "battle-card"); desc = `battle:${pick.t.slice(0, 60)}`; battleClicks.cardTaps++; { const cur = fights.at(-1); if (cur) { const lab = pick.t.replace(/^\S+\s/u, "").split(/ (?:성공|빠져나가기|먼저|보스|물자)/u)[0].trim(); cur.picks.push(lab); if (/^◎/u.test(pick.t)) cur.obs += 1; } }
      await sleep(250);
      { const st248 = await page.evaluate(() => { const st = document.querySelector(".encounter-stamp"); const box = document.querySelector(".encounter-pressure"); if (!st || !box) return null; const a = st.getBoundingClientRect(), b = box.getBoundingClientRect(); const card = document.querySelector(".encounter-buttons .encounter-action-card")?.getBoundingClientRect(); const hud = document.querySelector(".hud-container")?.getBoundingClientRect(); const scr = document.querySelector(".encounter-screen"); return { kind: scr?.dataset.encounterKind ?? null, fold: scr?.dataset.bossHeadFold ?? null, w: innerWidth, stamp: [Math.round(a.top), Math.round(a.bottom)], box: [Math.round(b.top), Math.round(b.bottom)], overBox: Math.max(0, Math.round(Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top))), overHand: card ? Math.max(0, Math.round(a.bottom - card.top)) : 0, underHud: hud && a.bottom > 0 ? Math.max(0, Math.round(hud.bottom - a.top)) : 0, inWindow: a.top >= 0 && a.bottom <= innerHeight, lines: Math.round((a.height - 16) / (parseFloat(getComputedStyle(st).lineHeight) || 20)), text: st.textContent.slice(0, 70) }; }).catch(() => null); if (st248) r248Stamps.push({ fight: fights.length, chapter: fights.at(-1)?.chapter ?? null, ...st248 }); }
      const after = await page.evaluate(() => (document.querySelector("#part1-main")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 900));
      if (pre275 && acted && lsPre) {
        c275.presses += 1; let out275 = null; for (let k = 0; k < 8 && !out275; k += 1) { out275 = await page.evaluate((at) => { const x = window.__stamps.filter((e) => e.t >= at).at(-1); return x ? x.outcome : null; }, pre275.at).catch(() => null); if (!out275) await sleep(120); }
        const ls275 = await page.evaluate(READ_LS).catch(() => null); const want = COST275(pre275.cost); const kind = /fail/i.test(out275 ?? "") ? "failure" : /partial/i.test(out275 ?? "") ? "partial" : out275 ? "success" : null;
        if (ls275 && kind) { const row = { chapter: chapterNow, card: pick.t.slice(0, 24), outcome: out275, pre: lsPre, post: ls275, cost: pre275.cost }; let ok = true;
          for (const g of ["injury", "infection"]) { const target = kind === "success" ? (want.heal[g] === null ? null : Number(want.heal[g])) : kind === "partial" && want.partialHeal[g] !== null ? Number(want.partialHeal[g]) : Math.min(100, Math.ceil(lsPre[g] + want[kind][g])); if (target !== null && Math.ceil(ls275[g]) !== target) { ok = false; row["bad_" + g] = { shown: target, real: ls275[g] }; } }
          c275.checked += 1; if (!ok) c275.mismatch += 1; row.ok = ok; c275.rows.push(row); }
      }
      { const lab = pick.t.replace(/^\S+\s/u, "").split(/ (?:성공|빠져나가기|먼저|보스|물자)/u)[0].trim(); const rows = (fl0 ?? []).filter((r) => lab === r.label || lab.startsWith(r.label + " "));
        if (rows.length) {
          r235.fatalLine.pressesWithDetail += 1;
          const om = /(부분 성공|실패|성공) · (?:거리|압박)/u.exec(after); const outcome = om ? (om[1] === "부분 성공" ? "partial" : om[1] === "실패" ? "failure" : "success") : null;
          const lsPost = await page.evaluate(READ_LS).catch(() => null);
          const sp2 = await page.evaluate(SETTLE_FN).catch(() => null);
          const lost = Boolean(sp2 && sp2.kind === "lost") || Boolean(await page.evaluate(() => document.querySelector(".part1-app")?.getAttribute("data-screen-id") === "FAILURE"));
          const row = rows.find((r) => r.outcome === outcome);
          if (row && lsPre && lsPost && (outcome === "failure" || outcome === "partial")) {
            r235.fatalLine.cardOnlyChecked += 1;
            if (Math.ceil(lsPost.injury) !== Math.ceil(row.cardOnly.injury) || Math.ceil(lsPost.infection) !== Math.ceil(row.cardOnly.infection)) { r235.fatalLine.cardOnlyMismatch += 1; r235.fatalLine.mismatches.push({ kind: "card-only", label: lab, outcome, row: row.cardOnly, pre: lsPre, post: lsPost, lost }); }
          }
          if (row && lost && r229.cur) r229.cur.fatalPending = { label: lab, outcome, row, start: lsPre };
        } }
      battleLog.push({ step, pick: pick.t.slice(0, 120), before: before.slice(0, 500), after: after.slice(0, 500) });
    } else if (p.recov.length && !p.recov[0].d) { acted = await click(page.locator(".bp-recovery-card"), "battle-recov"); desc = "battle-recov"; }
    else if (p.primary.find((x) => !x.d)) { const b = p.primary.find((x) => !x.d); acted = await click(page.locator("button.primary-action").nth(b.i), "battle-primary:" + b.t); desc = "battle-primary:" + b.t; }
  } else if (screen === "CHAPTER_MAP") {
    if (!mapArrSeen.has(chapterNow)) {
      mapArrSeen.add(chapterNow); await sleep(1900);
      r224.mapArrivals.push({ chapter: chapterNow, ...(await page.evaluate(() => {
        const H = innerHeight; const rc = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
        const hud = rc(document.querySelector(".hud-container")); const axes = rc(document.querySelector("[data-map-route-axes]")); const bar = document.querySelector(".map-mobile-next"); const barShown = bar?.dataset.mapMobileNext === "shown"; const barAxesEl = document.querySelector("[data-map-bar-axes]"); const barAxes = rc(barAxesEl);
        const inView = (r) => !!r && r.h > 0 && r.top >= (hud?.bottom ?? 0) && r.bottom <= H;
        const dEl = document.querySelector(".map-current-description"); const dR = rc(dEl); const limit = barShown && bar ? bar.getBoundingClientRect().top : H; const descVisible = !!dR && dR.top >= (hud?.bottom ?? 0) && dR.bottom <= limit; const descBarOverlap = dR && barShown && bar ? Math.max(0, Math.min(dR.bottom, bar.getBoundingClientRect().bottom) - Math.max(dR.top, bar.getBoundingClientRect().top)) : 0;
        return { descVisible, descBarOverlap: Math.round(descBarOverlap), descRect: dR, barTopPx: bar ? Math.round(bar.getBoundingClientRect().top) : null, curDesc: (document.querySelector(".map-current-description")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 260), H, scrollY: Math.round(scrollY), docH: document.documentElement.scrollHeight, axesAboveBoardInView: inView(axes), barShown, barAxesInView: barShown && inView(barAxes), barAxesText: barAxesEl ? (barAxesEl.innerText || "").replace(/\s+/g, " ") : null, barH: bar ? Math.round(bar.getBoundingClientRect().height) : 0, axesVisibleSomewhere: inView(axes) || (barShown && inView(barAxes)) };
      })) });
    }
    const opt = p.nodes.filter((n) => !n.d && n.reach);
    const tgt = opt.find((n) => n.tgt);
    const fresh = opt.filter((n) => !n.cur && !n.vis && !/남은 일 없음/.test(n.t));
    const notSpent = opt.filter((n) => !/남은 일 없음/.test(n.t));
    let pick = tgt ?? fresh[0] ?? notSpent.find((n) => !n.cur) ?? opt.find((n) => !n.cur) ?? opt[0];
    if (strategy === "second" && !tgt && fresh.length > 1) pick = fresh[1];
    if (cfg.goal && !tgt?.key) {
      const line = await page.evaluate(() => document.querySelector("[data-route-goal-line]")?.textContent ?? "").catch(() => "");
      const places = /아직 잠긴 사건/.test(line) ? [] : (line.split(" — ")[1] ?? "").replace(/^먼저 /u, "").split("(")[0].split(", ").filter(Boolean);
      const wanted = opt.find((n) => !n.cur && places.some((place) => n.t.includes(place)) && !/남은 일 없음/.test(n.t)) ?? opt.find((n) => n.cur && places.some((place) => n.t.includes(place)) && !/남은 일 없음/.test(n.t));
      if (wanted && (goalLog.visits[wanted.id] = (goalLog.visits[wanted.id] ?? 0) + 1) <= 3) pick = wanted;
    }
    const restGo = heal ? page.locator("[data-map-rest-go]:visible").first() : null;
    if (restGo && await restGo.count() && (goalLog.rests[chapterNow] = (goalLog.rests[chapterNow] ?? 0) + 1) <= 4) { acted = await click(restGo, "rest-go"); desc = "rest-go"; }
    else if (pick) { acted = await click(page.locator("button[data-map-node-id]").nth(pick.i), "node:" + pick.id); desc = `node:${pick.id}|${pick.t.slice(0, 40)}`; }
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
    else {
      // r297: with no scene marked as the first, the run only ever left the room (900 steps in one save). After two exits in a row from the same room it opens the first scene listed there.
      const node = await page.evaluate(() => document.querySelector("[data-safehouse-node]")?.getAttribute("data-safehouse-node") ?? null);
      const listedScene = page.locator("[data-safehouse-event-id]:visible").first();
      if (roomExits.node === node && roomExits.n >= 2 && await listedScene.count()) { const t = (await listedScene.innerText()).replace(/\s+/g, " ").slice(0, 40); acted = await click(listedScene, "safehouse-scene:" + t); desc = "safehouse-scene:" + t; }
      else { const sc = p.secondary.find((x) => /지도로 나가기/.test(x.t)); if (sc) { acted = await click(page.locator("button.secondary-action").nth(sc.i), "safehouse-exit"); desc = "safehouse-exit"; roomExits = { node, n: roomExits.node === node ? roomExits.n + 1 : 1 }; } }
    }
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
      if (!shotSeen.has("ending")) { shotSeen.add("ending"); await sleep(3000); await shot("ending_full", true); fs.writeFileSync(path.join(out, "ending_text.txt"), await page.evaluate(() => document.body.innerText));
        // r166: block-by-block heights of the final screen (what makes it 4,000+px at 375), top-level children of the result layout and one level below for the tall ones.
        fs.writeFileSync(path.join(out, "ending_blocks.json"), JSON.stringify(await page.evaluate(() => {
          const rows = [];
          const walk = (el, depth) => { for (const c of el.children) { const r = c.getBoundingClientRect(); if (r.height < 40) continue; rows.push({ depth, y: Math.round(r.top + scrollY), h: Math.round(r.height), tag: c.tagName.toLowerCase(), cls: (c.className || "").toString().split(" ").slice(0, 3).join("."), text: (c.innerText || "").replace(/\s+/g, " ").slice(0, 40) }); if (depth < 2 && r.height > 260) walk(c, depth + 1); } };
          const root = document.querySelector(".result-layout") || document.querySelector(".result-screen") || document.body;
          walk(root, 0);
          return { docH: document.documentElement.scrollHeight, rows };
        }), null, 1)); }
      if (sameCount > 3 && !r224.endingNewGame) { r224.endingNewGame = await page.evaluate(() => { const e = document.querySelector('[data-testid="part1-new-game-from-ending"]'); const H = innerHeight; if (!e) return null; const r = e.getBoundingClientRect(); return { H, top: Math.round(r.top + scrollY), bottom: Math.round(r.bottom + scrollY), screens: Math.round(((r.top + scrollY) / H) * 100) / 100, twoScreens: 2 * H, insideTwoScreens: r.top + scrollY <= 2 * H, docH: document.documentElement.scrollHeight, codaFold: document.querySelector('[data-testid="part1-ending-coda-fold"]')?.getAttribute("data-part1-coda-fold") ?? null, jump: (() => { const j = document.querySelector('[data-part1-jump-new-game]'); const g = document.querySelector('[data-part1-jump-next]'); const rr = (el) => { if (!el) return null; const x = el.getBoundingClientRect(); return { top: Math.round(x.top + scrollY), bottom: Math.round(x.bottom + scrollY), w: Math.round(x.width), h: Math.round(x.height) }; }; const a = rr(j); return { newGame: a, goal: rr(g), newGameInFirstWindow: !!a && a.bottom <= H }; })() }; }); }
      if (sameCount > 3) {
        // r166: the final screen reveals itself in phases; dump its block heights once it has stopped changing (not at first sight).
        try { fs.writeFileSync(path.join(out, "ending_blocks_final.json"), JSON.stringify(await page.evaluate(() => {
          const rows = [];
          const walk = (el, depth) => { for (const c of el.children) { const r = c.getBoundingClientRect(); if (r.height < 40) continue; rows.push({ depth, y: Math.round(r.top + scrollY), h: Math.round(r.height), tag: c.tagName.toLowerCase(), cls: (c.className || "").toString().split(" ").slice(0, 3).join("."), text: (c.innerText || "").replace(/\s+/g, " ").slice(0, 40) }); if (depth < 2 && r.height > 260) walk(c, depth + 1); } };
          walk(document.querySelector(".result-layout") || document.querySelector(".result-screen") || document.body, 0);
          return { docH: document.documentElement.scrollHeight, rows };
        }), null, 1)); } catch { /* best effort */ }
        // r243: the 「결말 스냅샷 · 3장」 fold (closed on phones, open from 721px): its state, the row's height, the three cards (in the DOM, drawn or not), the page height; then one press and one more.
        try { r243.endingFold = await page.evaluate(async () => { const sec = document.querySelector('[data-testid="part1-ending-result-snapshots"]'); const det = sec?.querySelector("details.ending-snapshot-fold"); const closing = document.querySelector('[data-testid="part1-ending-closing-scene"]'); if (!sec || !det) return { present: !!sec, fold: !!det }; const sum = det.querySelector("summary"); const state = () => ({ open: det.open, secH: Math.round(sec.getBoundingClientRect().height), sumH: Math.round(sum.getBoundingClientRect().height), cardsInDom: sec.querySelectorAll("[data-ending-snapshot]").length, cardsDrawn: [...sec.querySelectorAll("[data-ending-snapshot]")].filter((e) => e.getBoundingClientRect().height > 0).length, docH: document.documentElement.scrollHeight }); const before = state(); sum.click(); await new Promise((r) => setTimeout(r, 300)); const opened = state(); sum.click(); await new Promise((r) => setTimeout(r, 300)); const again = state(); return { present: true, fold: true, w: innerWidth, summary: sum.innerText.replace(/\s+/g, " ").trim(), closingSceneH: closing ? Math.round(closing.getBoundingClientRect().height) : null, closingParagraphs: closing ? closing.querySelectorAll(":scope > div > p").length : null, snapshotCount: sec.getAttribute("data-snapshot-count"), before, opened, again }; }); } catch { /* best effort */ }
        goalLog.ending = await page.evaluate(() => ({ aimed: (document.querySelector(".result-aimed-path")?.innerText ?? "").replace(/\s+/g, " "), title: document.querySelector("h1")?.innerText ?? "" })).catch(() => null);
        fs.writeFileSync(path.join(out, "goal.json"), JSON.stringify(goalLog, null, 1));
        result.ended = "ending-reached"; break;
      }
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
    { let changed = false; for (const until = Date.now() + 5000; Date.now() < until && !changed;) { changed = (await r295Words()) !== r295Before; if (!changed) await sleep(150); } if (!changed) { r295.inert.push({ step, screen, chapter: chapterNow, desc }); await shot(`inert_${step}`); } }
    if (step % 6 === 0) { try { const bs = await page.evaluate(() => ({ at: Math.round(performance.now()), els: window.__bgmNow(), hidden: document.hidden })); bgmSamples.push({ step, screen, ...bs }); } catch {} }
    rec({ ev: "step", step, screen, h: p.h[0], chapter: chapterNow, desc, hud: p.hud.slice(0, 120) });
    if (cfg.saveTrail) { try { const tr = await page.evaluate((k) => ({ save: localStorage.getItem(k), hand: localStorage.getItem("donggri-part1-battle-hand-v1") }), SAVE_KEY); const dir = path.join(out, "trail"); fs.mkdirSync(dir, { recursive: true }); const base = path.join(dir, `${String(step).padStart(4, "0")}_${screen}_${chapterNow ?? "x"}`); if (tr.save) fs.writeFileSync(`${base}.save.json`, tr.save); if (tr.hand) fs.writeFileSync(`${base}.hand.json`, tr.hand); } catch {} }
    if (resFile && step % cfg.resEvery === 0) await resources(step, screen, chapterNow);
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

await drain275();
const OLD275 = /성향|점수|노선|진실 루트|경로 값|결말 조건에 쓰이|결말이 읽는|경로가 기울|결말 축|이동 오염|부상 누적|(?<![압구건단비감긴신함농위어엔])축(?![소축적전하제복척출대])/u;
const old275 = [...t275].filter(([k]) => OLD275.test(k)).map(([k, v]) => ({ text: k.slice(0, 260), at: v }));
fs.writeFileSync(path.join(out, "texts.json"), JSON.stringify([...t275], null, 0)); fs.writeFileSync(path.join(out, "old_words.json"), JSON.stringify(old275, null, 1)); fs.writeFileSync(path.join(out, "cards275.json"), JSON.stringify(c275, null, 1));
console.log(JSON.stringify({ texts: t275.size, oldWords: old275.length, cards: { ...c275, rows: c275.rows.length, overThreeRows: c275.overThreeRows.slice(0, 5) } }));
const audExtra = await page.evaluate(() => ({ afterReject: window.__aud.afterReject, now: window.__bgmNow() })).catch(() => ({ afterReject: [], now: [] }));
const aud = await page.evaluate(() => ({ plays: window.__aud.plays.length, errors: window.__aud.errors, ended: window.__aud.ended, nodes: window.__aud.nodes, lcp: window.__lcp ?? null, srcs: window.__aud.plays.map((x) => x.src), meta: window.__aud.meta }));
await drainPerf("END", chapterNow);
const perfSummary = (() => { const lt = r240.perf.lt; const by = {}; for (const x of lt) { const b = (by[x.screen] ??= { n: 0, total: 0, max: 0 }); b.n += 1; b.total += x.d; b.max = Math.max(b.max, x.d); } const nav = r240.perf.nav; const clicks = r240.perf.clicks; const trans = []; const navAll = []; for (let i = 1; i < nav.length; i += 1) { const c = [...clicks].reverse().find((k) => k.t <= nav[i].t); const ms = c ? nav[i].t - c.t : null; if (ms !== null) navAll.push(ms); if (nav[i - 1].s === "RESULT") trans.push({ from: nav[i - 1].s, to: nav[i].s, chapter: nav[i].chapter, h: nav[i].h, msFromClick: ms, click: c ? c.x : null }); } navAll.sort((a, b) => a - b); return { lcp: null, longTasks: lt.length, totalMs: lt.reduce((a, x) => a + x.d, 0), maxMs: Math.max(0, ...lt.map((x) => x.d)), over200: lt.filter((x) => x.d >= 200).length, byScreen: by, resultTransitions: trans, screenChanges: navAll.length, screenChangeMsP50: navAll[Math.floor(navAll.length / 2)] ?? null, screenChangeMsP90: navAll[Math.floor(navAll.length * 0.9)] ?? null, screenChangeMsMax: navAll.at(-1) ?? null }; })();
perfLog.end();
const final = await page.evaluate(PROBE);
await shot("zz_final", true);
const fightStats = fights.map((f) => ({ chapter: f.chapter, presses: f.picks.length, picks: f.picks, obsPresses: f.obs, boss: f.boss, marked: f.marked, moveLines: f.moveLines, maxSame: Math.max(0, ...Object.values(f.picks.reduce((a, l) => { a[l] = (a[l] ?? 0) + 1; return a; }, {}))), startStamina: f.startStamina }));
const r237Page = await page.evaluate(() => ({ fold: window.__r237?.fold ?? [], plays: (window.__r237?.plays ?? []) })).catch(() => ({ fold: [], plays: [] }));
const r237Events = {}; for (const f of r237Page.fold) { (r237Events[f.ev] ??= []).push(f); }
const r237Fold = Object.entries(r237Events).map(([ev, log]) => ({ ev, states: log.map((x) => x.to), closedPlaying: (log.find((x) => x.to === "closed") ?? {}).playing ?? null, hadVoiceHold: log.some((x) => x.to === "voice"), closed: log.some((x) => x.to === "closed"), keptOpen: log.some((x) => x.to === "voice") && !log.some((x) => x.to === "closed") && log.some((x) => x.to === "open"), scrollAtEnd: log.at(-1)?.scrollY ?? 0 }));
const r237Plays = r237Page.plays.filter((x) => /_lit_/.test(x.src)); // recorded story lines (EV_*_lit_<kind>_L<n>); card/UI sounds that follow a choice are not voice
const r237First = r227.eventFirst.filter((e) => e.cards > 0 && !e.outcome);
const r237Summary = { fold: { events: r237Fold.length, withVoiceHold: r237Fold.filter((e) => e.hadVoiceHold).length, closed: r237Fold.filter((e) => e.closed).length, keptOpen: r237Fold.filter((e) => e.keptOpen).length, closedWhilePlaying: r237Fold.filter((e) => e.closed && (e.closedPlaying ?? 0) > 0).length, list: r237Fold.slice(0, 120) }, plays: { n: r237Plays.length, whileClosed: r237Plays.filter((x) => x.fold === "closed").length, whileClosedList: r237Plays.filter((x) => x.fold === "closed").slice(0, 20) }, eventFirst: { n: r237First.length, cardIn: r237First.filter((e) => e.cardIn).length, voicePending: r237First.filter((e) => e.voicePending).length, cardInExPending: r237First.filter((e) => !e.voicePending && e.cardIn).length, nExPending: r237First.filter((e) => !e.voicePending).length }, hands: { n: r237.hands.length, withOpenGe2: r237.hands.filter((h) => h.open >= 2).length, noFreeCard: r237.hands.filter((h) => h.open >= 2 && h.free === 0).length, allPay: r237.hands.filter((h) => h.open >= 2 && h.priced === h.open).length, meanPriced: +(r237.hands.reduce((a, h) => a + h.priced, 0) / Math.max(1, r237.hands.length)).toFixed(2), fatalShown: r237.hands.filter((h) => h.fatalShown).length, fatalOneRow: r237.hands.filter((h) => h.fatalShown && h.fatalRows <= 1).length, fatalWithMore: r237.hands.filter((h) => h.fatalMore).length, fatalMoreH: [...new Set(r237.hands.filter((h) => h.fatalMore).map((h) => h.fatalMoreH))], fatalHeights: r237.hands.filter((h) => h.fatalShown).map((h) => h.fatalH).slice(0, 80), list: r237.hands.slice(0, 80) } };
const r243Page = await page.evaluate(() => Object.values(window.__r243?.ev ?? {})).catch(() => []);
const r243Rows = r243Page.filter((x) => x.textDoneAt !== null);
const r243Summary = { endingFold: r243.endingFold ?? null, voiceShortcut: { events: r243Rows.length, playingAfterText: r243Rows.filter((x) => x.playingAfterText >= 6).length, cardBelowWhilePlaying: r243Rows.filter((x) => x.cardBelowWhilePlayingMs >= 1200).length, shown: r243Rows.filter((x) => x.shortcutShownAt !== null).length, belowButNotShown: r243Rows.filter((x) => (x.cardBelowWhilePlayingMs - (x.inlineInsteadMs ?? 0)) >= 1500 && x.shortcutShownAt === null).map((x) => ({ ev: x.ev, ms: x.cardBelowWhilePlayingMs, fold: x.fold })), minBtnH: Math.min(...r243Rows.filter((x) => x.shortcutRect).map((x) => x.shortcutRect.btnH), 999), overControl: r243Rows.filter((x) => x.shortcutOverControl > 0).map((x) => ({ ev: x.ev, n: x.shortcutOverControl, over: x.overSample })), goneWhy: r243Rows.reduce((a, x) => { if (x.goneWhy) a[x.goneWhy] = (a[x.goneWhy] ?? 0) + 1; return a; }, {}), stillShownAtLeave: r243Rows.filter((x) => x.shortcutShownAt !== null && x.shortcutGoneAt === null).length, fullBarAfterText: r243Rows.filter((x) => x.fullBarAfterText > 0).length, pressesSeen: r243.seen, presses: r243.presses, pressOk: r243.presses.filter((x) => x.ok).length, pressPlayingKept: r243.presses.filter((x) => x.playingKept).length, rows: r243Rows } };
const r244withAxis = r244rows.filter((r) => r.axis); const r245First = r227.eventFirst.filter((e) => e.cards > 0 && !e.outcome); const r246End = r244rows.filter((r) => r.ending || r.barEnding || r.routeEnding).map((r) => ({ chapter: r.chapter, step: r.step, w: r.w, rowH: r.rowH, ending: r.ending, endingInWin: r.endingInWin, axisInWin: r.axisInWin, barShown: r.barShown, barH: r.barH, barEnding: r.barShown ? r.barEnding : null, firstWindow: !!r.endingInWin || (r.barShown && !!r.barEnding), named: r.named, reach: r.reach, seen: r.seen, ownCutByBar: r.ownCutByBar, scrollY: r.scrollY, clipped: r.clipped, overflowX: r.overflowX })); const r246Axis = r244rows.filter((r) => r.axis).map((r) => ({ chapter: r.chapter, step: r.step, w: r.w, rowH: r.rowH, axis: r.axis, axisInWin: r.axisInWin, barShown: r.barShown, barAxisLast: r.barAxisLast, firstWindow: !!r.axisInWin || (r.barShown && !!r.barAxisLast), named: r.named, ownCutByBar: r.ownCutByBar, scrollY: r.scrollY })); const r246Short = r243Rows.filter((x) => x.shortcutRect).map((x) => ({ ev: x.ev, lift: x.shortcutRect.lift, w: x.shortcutRect.w, h: x.shortcutRect.h, top: x.shortcutRect.top, fadeH: x.shortcutRect.fadeH, overText: x.shortcutRect.overText, crossTop: x.shortcutRect.crossTop })); const r247Short = r243Rows.filter((x) => x.shortcutRect).map((x) => ({ ev: x.ev, kind: x.shortcutRect.lift ? (x.shortcutRect.rowKind === "strip" ? "row" : "box") : "edge", lift: x.shortcutRect.lift, w: x.shortcutRect.w, h: x.shortcutRect.h, top: x.shortcutRect.top, fadeH: x.shortcutRect.fadeH, crossAttr: x.shortcutRect.crossAttr, extra: x.shortcutRect.extra, nudge: x.shortcutRect.nudge, overText: x.shortcutRect.overText, crossTop: x.shortcutRect.crossTop, moved: x.cardTopAtTextDone !== null ? x.cardTopAtTextDone - x.shortcutRect.cardTop : null, scrollY: x.shortcutRect.scrollY, goneWhy: x.goneWhy }));
const r247 = { shortcut: { shown: r247Short.length, edge: r247Short.filter((x) => x.kind === "edge").length, row: r247Short.filter((x) => x.kind === "row").length, box: r247Short.filter((x) => x.kind === "box").length, boxOverText: r247Short.filter((x) => x.kind === "box" && x.overText > 0).length, stripCrossTop: r247Short.filter((x) => x.kind !== "box" && x.crossTop > 0).length, edgeCrossTop: r247Short.filter((x) => x.kind === "edge" && x.crossTop > 0).length, edgeMoved: r247Short.filter((x) => x.kind === "edge" && x.moved > 0).length, movedMax: Math.max(0, ...r247Short.map((x) => x.moved ?? 0)), nudge: r247Short.filter((x) => x.kind === "edge").reduce((acc, x) => { const k = (x.nudge || "-").replace(/:\d+$/, ""); acc[k] = (acc[k] ?? 0) + 1; return acc; }, {}), fadeWithoutCross: r247Short.filter((x) => x.fadeH > 0 && x.crossTop === 0).length, list: r247Short }, endingBars: r246End.map((r) => ({ chapter: r.chapter, w: r.w, barShown: r.barShown, barH: r.barH, barEnding: r.barEnding, rowH: r.rowH, endingInWin: r.endingInWin, ending: r.ending })) };
const r248Bars = r244rows.filter((r) => r.barShown).map((r) => ({ chapter: r.chapter, step: r.step, w: r.w, barH: r.barH, barFold: r.barFold, barMore: r.barMore, barText: r.barText, barPress: r.barPress ?? null, ownCutByBar: r.ownCutByBar, named: r.named, reach: r.reach }));
const r248 = { stamps: { n: r248Stamps.length, overBox: r248Stamps.filter((x) => x.overBox > 0).length, overBoxMax: Math.max(0, ...r248Stamps.map((x) => x.overBox)), overHand: r248Stamps.filter((x) => x.overHand > 0).length, underHud: r248Stamps.filter((x) => x.inWindow && x.underHud > 0).length, boss: r248Stamps.filter((x) => x.kind === 'boss').length, list: r248Stamps }, bars: r248Bars.length, barMax: Math.max(0, ...r248Bars.map((r) => r.barH)), barOver100: r248Bars.filter((r) => r.barH > 100).length, barFold: r248Bars.filter((r) => r.barFold), list: r248Bars };
const summary = { r295: { presses: r295.presses, unseenN: r295.unseen.length, unseen: r295.unseen, coveredN: r295.covered.length, covered: r295.covered, inertN: r295.inert.length, inert: r295.inert, waitedMs: r295.waitedMs, engine, device: cfg.device ?? null }, r248, r247, r246: { endingN: r246End.length, endingFirstWindow: r246End.filter((r) => r.firstWindow).length, endingArrivals: r246End, rowHMaxWithEnding: r246End.length ? Math.max(...r246End.filter((r) => r.ending).map((r) => r.rowH), 0) : null, axisN: r246Axis.length, axisFirstWindow: r246Axis.filter((r) => r.firstWindow).length, axisArrivals: r246Axis, shortcut: { shown: r246Short.length, strip: r246Short.filter((x) => !x.lift).length, stripWithFade: r246Short.filter((x) => !x.lift && x.fadeH >= 12).length, stripLineCrossTop: r246Short.filter((x) => !x.lift && x.crossTop > 0).length, lifted: r246Short.filter((x) => x.lift).length, liftedOverText: r246Short.filter((x) => x.lift && x.overText > 0).length, list: r246Short, inlineInstead: r243Rows.filter((x) => (x.inlineInsteadMs ?? 0) >= 600).map((x) => ({ ev: x.ev, ms: x.inlineInsteadMs, belowMs: x.cardBelowWhilePlayingMs, shortcutShown: x.shortcutShownAt !== null })), shortcutWithInline: r243Rows.filter((x) => (x.shortcutWithInlineMs ?? 0) >= 300).map((x) => ({ ev: x.ev, ms: x.shortcutWithInlineMs })) } }, r245: { eventFirst: { n: r245First.length, cardInPage: r245First.filter((e) => e.cardIn).length, cardInWin: r245First.filter((e) => e.cardInWin).length, pageOrWin: r245First.filter((e) => e.cardIn || e.cardInWin).length, pressedNotInPage: r245First.filter((e) => !e.cardIn && e.cardInWin).map((e) => ({ chapter: e.chapter, step: e.step, h: e.h, fold: e.foldState, scrollY: e.scrollYAtRest })), neither: r245First.filter((e) => !e.cardIn && !e.cardInWin).map((e) => ({ chapter: e.chapter, step: e.step, h: e.h, fold: e.foldState, scrollY: e.scrollYAtRest })) }, endingLines: r244rows.filter((r) => r.ending || r.barEnding || r.routeEnding).map((r) => ({ chapter: r.chapter, step: r.step, w: r.w, axis: r.axis, ending: r.ending, barEnding: r.barEnding, routeEnding: r.routeEnding, rowH: r.rowH, clipped: r.clipped, overflowX: r.overflowX, barH: r.barH, rowInWin: r.rowInWin, named: r.named, ownCutByBar: r.ownCutByBar })) }, r244: { foldRows: r244rows, arrivals: r244rows.length, withAxis: r244withAxis.length, axisOwnLine: r244withAxis.filter((r) => r.axisOwnLine).length, clipped: r244rows.filter((r) => r.clipped).length, overflowX: r244rows.filter((r) => r.overflowX).length, minBtnH: r244rows.length ? Math.min(...r244rows.map((r) => r.btn?.[1] ?? 0)) : null, rowH: [...new Set(r244rows.map((r) => r.rowH))].sort((a, c) => a - c), noNamed: r244rows.filter((r) => r.reach > 0 && r.named === 0).length, withReach: r244rows.filter((r) => r.reach > 0).length, ownCut: r244rows.filter((r) => r.ownCutByBar > 0).map((r) => ({ chapter: r.chapter, step: r.step, px: r.ownCutByBar })) }, r243: r243Summary, r240: { bossReload: r240.bossReload, perf: perfSummary, offline: r240.offline ?? null }, r237: r237Summary, r235, r233, r231: { axeGeo: r231.axeGeo ?? [], axe: r231.axe, axeStates: r231.axe.length, badgeStuck: r231.badgeStuck ?? 0, axeCritical: r231.axe.reduce((a, x) => a + x.critical, 0), axeSerious: r231.axe.reduce((a, x) => a + x.serious, 0), axeModerate: r231.axe.reduce((a, x) => a + x.moderate, 0), axeStatesWithSevere: r231.axe.filter((x) => x.critical + x.serious > 0).map((x) => ({ key: x.key, chapter: x.chapter, ids: x.ids })), a11yDumps: r231.dumps }, r229: { settlements: r229.fights, settleChecked: r229.fights.filter((x) => x.checked).length, settleMismatch: r229.fights.filter((x) => x.mismatch).length, settleExact: r229.fights.filter((x) => x.exact).length, settleLost: r229.fights.filter((x) => x.kind === "lost").length, settleClipped: r229.fights.filter((x) => x.clippedTop !== null && x.clippedTop > 2).length, bgmAbortN: audExtra.afterReject.filter((x) => x.err === "AbortError").length, abortErrorsInAudio: aud.errors.filter((x) => /AbortError/.test(x.err ?? "")).length }, r228: { edge: r228.edge, battleFirst2: r228.battleFirst2, mapAll: r228.mapAll }, r227: { mapDesc: r224.mapArrivals.map((m) => ({ chapter: m.chapter, descVisible: m.descVisible, descBarOverlap: m.descBarOverlap, barTop: m.barTopPx, desc: m.descRect })), eventFirst: r227.eventFirst, eventFirstN: r227.eventFirst.length, eventNoIndicatorN: r227.eventFirst.filter((e) => !e.indicator).length, carryEvents: r227.eventFirst.filter((e) => e.carryTop !== null).map((e) => ({ chapter: e.chapter, h: e.h, carryTop: e.carryTop, carryIn: e.carryIn })), battleFirst: r227.battleFirst, battleTwoCardsN: r227.battleFirst.filter((b) => b.fully >= 2).length, battleFirstN: r227.battleFirst.length }, r226: { routeSummaries: r226.routeSummaries, receipts: r226.receipts, receiptsN: r226.receipts.length, dupFirstN: r226.receipts.filter((x) => x.dupFirst).length }, fights: fightStats,
  name, w, h, steps: step, minutes: Math.round((Date.now() - startT) / 600) / 100, ended: result.ended ?? (step >= steps ? "step-limit" : "time-limit"),
  finalScreen: final.screen, chaptersSeen: [...chaptersSeen], prologueMs, prologueClicked, stepsByScreen,
  issues: { console: issues.console.length, pageerror: issues.pageerror.length, http: issues.http.length, failed: issues.failed.length, aborted: issues.aborted.length },
  issueDetail: { console: issues.console.slice(0, 20), pageerror: issues.pageerror.slice(0, 20), http: issues.http.slice(0, 40), failed: issues.failed.slice(0, 20), abortedSample: issues.aborted.slice(0, 5) },
  overflow: agg.overflow.slice(0, 40), overflowN: agg.overflow.length,
  small: [...agg.small.values()].sort((a, b) => b.n - a.n).slice(0, 60),
  clipped: [...agg.clipped.values()].sort((a, b) => b.n - a.n).slice(0, 60),
  toasts: [...agg.toasts.values()].slice(0, 40),
  hudTopNeg: agg.hudTopNeg.slice(0, 30), hudTopNegN: agg.hudTopNeg.length,
  brokenImg: agg.broken, docHMax: agg.docHMax,
  band: { transientControlOverlapSamples: agg.bandCtlTransient ?? 0, settledRechecks: agg.bandCtlSettledSamples ?? 0, settledControlOverlapSamples: agg.bandCtlSettledN ?? 0, settledControlOverlapMaxPx: agg.bandCtlSettledMax ?? 0, settledControlKeys: (agg.bandCtlKeys ?? []).slice(0, 12), samplesShown: agg.bandSamples, textOverlapMaxPx: agg.bandTextMax, controlOverlapMaxPx: agg.bandCtlMax, samplesWithControlOverlap: agg.bandCtlN }, held: { eventSteps: agg.eventSteps, heldSteps: agg.heldSteps },
  smallFont: [...agg.smallFont.values()].sort((a, b) => b.n - a.n).slice(0, 80), noToggle: [...agg.noToggle.entries()].map(([screen, v]) => ({ screen, ...v })), toggleSmall: agg.toggleSmall.slice(0, 30),
  bgmProbe: { samples: bgmSamples.length, afterReject: audExtra.afterReject, endState: audExtra.now, sampleRows: bgmSamples },
  audio: { plays: aud.plays, uniqueSrc: new Set(aud.srcs).size, errors: aud.errors.slice(0, 30), errorsN: aud.errors.length, ended: aud.ended, nodes: aud.nodes, lcp: aud.lcp },
  events: events.slice(0, 200), prepWaits: { n: prepWaits.length, maxMs: Math.max(0, ...prepWaits.map((x) => x.ms)), over1s: prepWaits.filter((x) => x.ms > 1000).length, list: prepWaits.slice(0, 40) }, battles: battleLog.length, battleClicks, r224,
};
fs.writeFileSync(path.join(out, "summary.json"), JSON.stringify(summary, null, 2));
fs.writeFileSync(path.join(out, "battles.json"), JSON.stringify(battleLog, null, 1));
fs.writeFileSync(path.join(out, "fatal_line.json"), JSON.stringify(r235, null, 1));
fs.writeFileSync(path.join(out, "audio_plays.json"), JSON.stringify({ srcs: aud.srcs, meta: aud.meta }, null, 0));
console.log(JSON.stringify({ name, steps: step, minutes: summary.minutes, ended: summary.ended, finalScreen: summary.finalScreen, chapters: summary.chaptersSeen, prologueMs, issues: summary.issues, unseen: r295.unseen.length, covered: r295.covered.length, inert: r295.inert.length, overflowN: summary.overflowN, smallN: summary.small.length, clippedN: summary.clipped.length, audio: { plays: aud.plays, errors: summary.audio.errorsN } }));
log.end();
await browser.close();
