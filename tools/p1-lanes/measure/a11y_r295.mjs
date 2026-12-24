// r295: accessibility of every kind of screen.
// keys: keyboard only, from the title of a first-time player to the settlement of chapter 1: every Tab stop must be on screen, uncovered and marked, and a screen change must leave the focus on something of the new screen.
// screens: prologue, resume gate, briefing, map, event, outcome, battle, battle settlement, settlement, ending, settings, info, bag, safehouse, deadline, failure at each size: axe, sentences read twice, contrast on pixels, cut text, buttons that cannot be reached.
// motion: with reduced motion asked for, which animations still run while a card, a choice and a move are pressed.
// Usage: node a11y_r295.mjs <url> <outDir> [keys,screens,motion] [views=390,zoom200,text200,text200m] [only=<state,state>] [axe=<axe.min.js>] [w= h=]
import fs from "node:fs";
import { chromium } from "playwright";
import { contrastScan } from "./_c16.mjs";
import { MUTE, readSave, resume, screenOf, seed, SETTINGS, stateOf, stepOnce, wait } from "./walk_r295.mjs";
const [url, out, parts = "keys,screens,motion", ...rest] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const opt = Object.fromEntries(rest.map((x) => [x.slice(0, x.indexOf("=")), x.slice(x.indexOf("=") + 1)])), names = opt.only?.split(","), only = { test: (n) => !names || names.includes(n) };
const AXE = fs.readFileSync(opt.axe ?? "F:/temp/p1-r295/impl/axe-x/axe.min.js", "utf8"), T = "F:/temp/eval-pair-r290/r290tmp/plain/trail/";
const SEEN = { "donggri-part1-onboarding-v1": "seen", "donggri-part1-choice-coach-v1": "seen", "donggri-part1-battle-note-v1": "-1" };
const browser = await chromium.launch({ args: ["--mute-audio", "--autoplay-policy=no-user-gesture-required"] }), report = {};

/** Text zoom without layout zoom: every font size and fixed line height in the style sheets is doubled, media queries stay as they are (what a text-only zoom does). */
const textZoom = (k) => {
  const done = new WeakSet();
  const walk = (rules) => { for (const r of rules) { if (r.cssRules?.length && !r.selectorText) { walk(r.cssRules); continue; } const s = r.style; if (!s || done.has(r) || r.selectorText === "html" || r.selectorText === ":root") continue; done.add(r); for (const p of ["font-size", "line-height"]) { const v = s.getPropertyValue(p); if (!v || /^(inherit|normal|unset|initial|[\d.]+|[\d.]+(em|%))$/.test(v.trim())) continue; s.setProperty(p, `calc((${v}) * ${k})`, s.getPropertyPriority(p)); } } };
  const run = () => { for (const sheet of document.styleSheets) { try { walk(sheet.cssRules); } catch { /* foreign sheet */ } } for (const e of document.querySelectorAll("[style*=font-size]")) { if (done.has(e)) continue; done.add(e); e.style.fontSize = `calc((${e.style.fontSize}) * ${k})`; } if (!document.getElementById("__tz")) { const t = document.createElement("style"); t.id = "__tz"; t.textContent = `body{font-size:${16 * k}px}`; document.head.prepend(t); } };
  run(); clearInterval(window.__tzTimer); window.__tzTimer = setInterval(run, 300);
};
const VIEWS = { 390: { w: 390, h: 844 }, 1280: { w: 1280, h: 800 }, zoom200: { w: 640, h: 400, dpr: 2 }, text200: { w: 1280, h: 800, text: 2 }, text200m: { w: 390, h: 844, text: 2 } };
const open = async (view, entries, motion = "no-preference") => {
  const ctx = await browser.newContext({ viewport: { width: view.w, height: view.h }, deviceScaleFactor: view.dpr ?? 1, reducedMotion: motion }); await seed(ctx, { ...SETTINGS, ...MUTE, ...entries });
  const page = await ctx.newPage(), errors = []; page.on("pageerror", (e) => errors.push(e.message.slice(0, 160))); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
  await page.goto(url, { waitUntil: "domcontentloaded" }); return { ctx, page, errors };
};
/** The kept records stand on the screen after the press, so a settlement, a rest or a deadline is reached by playing on from the record before it. */
const until = (screen, n = 20) => async (page) => { await resume(page); for (let k = 0; k < n; k += 1) { await wait(900); if ((await screenOf(page)) === screen) return; await stepOnce(page); } throw new Error(`${screen} not reached, on ${await screenOf(page)}`); };
const trail = (name) => ({ ...SEEN, ...readSave(`${T}${name}.save.json`) });
const panel = (name) => async (page) => { await resume(page); await wait(1200); const b = page.getByRole("button", { name }).first(); await b.click({ timeout: 5000 }); await wait(900); };
const STATES = {
  title: { entries: SEEN, go: async (page) => { await page.locator(".prologue-sequence__play").waitFor({ timeout: 30000 }); } },
  prologue: { entries: SEEN, go: async (page) => { await page.locator(".prologue-sequence__play").click({ timeout: 30000 }); await wait(3500); } },
  prologue_end: { entries: SEEN, go: async (page) => { await page.locator(".prologue-sequence__play").click({ timeout: 30000 }); await page.locator(".prologue-sequence__skip").click({ timeout: 30000 }); await page.locator(".prologue-sequence__enter").waitFor({ timeout: 30000 }); await wait(1500); } },
  gate: { entries: trail("0086_CHAPTER_MAP_CH02"), go: async (page) => { await page.getByRole("button", { name: /작전 계속/ }).first().waitFor({ timeout: 30000 }); } },
  coach: { entries: readSave(`${T}0004_BRIEFING_CH01.save.json`), go: async (page) => { await resume(page); } },
  briefing: { entries: trail("0061_BRIEFING_CH01"), go: resume },
  map: { entries: trail("0086_CHAPTER_MAP_CH02"), go: resume },
  map5: { entries: trail("0206_CHAPTER_MAP_CH05"), go: resume },
  event: { entries: trail("0007_EVENT_CH01"), go: async (page) => { await resume(page); await wait(1200); const skip = page.locator(".event-reveal-skip").first(); if (await skip.count()) await skip.click().catch(() => {}); await wait(2500); } },
  event5: { entries: trail("0207_EVENT_CH05"), go: async (page) => { await resume(page); await wait(1200); const skip = page.locator(".event-reveal-skip").first(); if (await skip.count()) await skip.click().catch(() => {}); await wait(2500); } },
  outcome: { entries: trail("0007_EVENT_CH01"), go: async (page) => { await resume(page); for (let k = 0; k < 14; k += 1) { await wait(900); const s = await stepOnce(page); if (/choice-card/.test(s.did ?? "")) break; } await wait(2500); } },
  battle: { entries: trail("0023_BATTLE_CH01"), go: resume },
  battle_first: { entries: trail("0011_BATTLE_CH01"), go: resume },
  battle_end: { entries: trail("0023_BATTLE_CH01"), go: async (page) => { await resume(page); for (let k = 0; k < 24; k += 1) { if (await page.locator("[data-part1-encounter-settlement]").count()) return; await page.locator(".bp-card:not([disabled])").first().click({ timeout: 4000 }).catch(() => {}); for (let j = 0; j < 20; j += 1) { if (await page.locator("[data-part1-encounter-settlement]").count()) return; await wait(150); } } throw new Error("no settlement"); } },
  result: { entries: trail("0058_EVENT_CH01"), go: until("RESULT") },
  ending: { entries: trail("0215_RESULT_CH05"), go: async (page) => { await resume(page); await wait(4000); } },
  settings: { entries: trail("0086_CHAPTER_MAP_CH02"), go: async (page) => { await resume(page); await wait(1200); await page.locator("[data-part1-settings-toggle]").first().click({ timeout: 5000 }); } },
  info: { entries: trail("0151_CHAPTER_MAP_CH04"), go: panel(/내 정보/) },
  bag: { entries: trail("0151_CHAPTER_MAP_CH04"), go: panel(/보관함/) },
  safehouse: { entries: trail("0197_SAFEHOUSE_CH05"), go: resume },
  deadline: { entries: { ...SEEN, ...readSave("F:/temp/p1-r255/fix/campaign-375/trail/0019_CHAPTER_MAP_CH01.save.json") }, go: until("DEADLINE_CONSEQUENCE") },
  failure: { entries: { ...SEEN, ...readSave("F:/temp/p1-r275/impl/deaths1/failure_injury_save_CH04_s2_390_normal.save.json") }, go: resume },
};
/** Sentences (12 characters or more) that the accessibility tree says more than once. Names of a list that is meant to repeat (chapter names) come out here too, so the rows are read by eye. */
const twice = (yaml) => {
  const seen = new Map(); let skip = -1;
  for (const line of yaml.split("\n")) {
    // A button, link, heading or picture is read by its name alone: what stands inside it is the same text again only in this dump.
    const depth = line.search(/\S/); if (skip >= 0 && depth > skip) continue; skip = /^\s*- '?(button|link|heading|img|checkbox|radio|tab|option)\b/.test(line) ? depth : -1;
    const role = line.match(/^\s*- '?(\w+)/)?.[1] ?? "?", body = line.replace(/^\s*- '?\w+:?/, "").replaceAll(/\[[^\]]*\]|["\\]/g, " "); if (/^\s*- \/url/.test(line)) continue;
    for (const part of body.split(/(?<=[.?!…])\s+|\s[—·|]\s/)) { const t = part.replaceAll(/\s+/g, " ").replace(/^[:\s]+|['\s]+$/g, "").trim(); if (t.replaceAll(/\s/g, "").length < 12) continue; const e = seen.get(t) ?? []; e.push(role); seen.set(t, e); } }
  return [...seen].filter(([, r]) => r.length > 1).map(([t, r]) => `${r.join("+")} 「${t.slice(0, 80)}」`);
};
const LAYOUT = () => {
  const W = document.documentElement.clientWidth, H = innerHeight, label = (e) => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).split(/\s+/)[0]} "${(e.innerText || e.getAttribute("aria-label") || "").replace(/\s+/g, " ").slice(0, 30)}"`;
  const sr = (e) => { for (let x = e; x; x = x.parentElement) { const r = x.getBoundingClientRect(), s = getComputedStyle(x); if (r.width <= 2 && r.height <= 2 && s.overflow !== "visible") return true; } return false; };
  const live = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !sr(e), cut = [], small = [], stuck = [], off = [];
  for (const e of document.body.querySelectorAll("*")) {
    if (e.closest("svg,script,style") || !live(e) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
    const range = document.createRange(); range.selectNodeContents(e); const boxes = [...range.getClientRects()].filter((r) => r.width > 1); if (!boxes.length) continue;
    const L = Math.min(...boxes.map((r) => r.left)), R = Math.max(...boxes.map((r) => r.right)), B = Math.max(...boxes.map((r) => r.bottom)), Tp = Math.min(...boxes.map((r) => r.top));
    for (let x = e; x && x !== document.documentElement; x = x.parentElement) {
      const s = getComputedStyle(x), r = x.getBoundingClientRect(); if (s.position === "fixed" && x !== e) break;
      if (/hidden|clip/.test(s.overflowX) && (R > r.right + 2 || L < r.left - 2)) { cut.push(`x ${Math.round(Math.max(R - r.right, r.left - L))}px ${label(e)} in ${label(x).slice(0, 40)}`); break; }
      if (/hidden|clip/.test(s.overflowY) && (B > r.bottom + 4 || Tp < r.top - 4)) { cut.push(`y ${Math.round(Math.max(B - r.bottom, r.top - Tp))}px ${label(e)} in ${label(x).slice(0, 40)}`); break; }
      if (/auto|scroll/.test(s.overflowX + s.overflowY)) break;
    }
    if ((R > W + 2 || L < -2) && !e.closest("[style*=overflow]")) off.push(`${label(e)} ${Math.round(L)}..${Math.round(R)}`);
  }
  const dialog = [...document.querySelectorAll('[role="dialog"]')].find((d) => d.checkVisibility()), root = dialog ?? document.body, y0 = scrollY;
  for (const e of root.querySelectorAll("button, summary, a[href], input, select, [role=button]")) {
    if (!live(e) || e.disabled || e.classList.contains("skip-to-content") || e.closest("[inert]")) continue;
    e.scrollIntoView({ block: "center", inline: "center", behavior: "instant" }); const r = e.getBoundingClientRect(), host = e.closest("label") ?? e, hr = host.getBoundingClientRect(); if (r.width < 2) continue;
    if (Math.min(hr.width, hr.height) < 43.5 || (e.tagName !== "INPUT" && Math.min(r.width, r.height) < 43.5)) small.push(`${label(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);
    const vis = [Math.max(r.left, 0), Math.max(r.top, 0), Math.min(r.right, W), Math.min(r.bottom, H)], hit = document.elementFromPoint((vis[0] + vis[2]) / 2, (vis[1] + vis[3]) / 2); if (!hit || !(e.contains(hit) || hit.contains(e) || host.contains(hit))) stuck.push(`${label(e)} under ${hit ? label(hit) : "nothing"}`);
  }
  scrollTo(0, y0);
  return { screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), overflow: document.documentElement.scrollWidth - W, cut: [...new Set(cut)].slice(0, 14), off: [...new Set(off)].slice(0, 10), small: [...new Set(small)].slice(0, 12), stuck: [...new Set(stuck)].slice(0, 12), h1: [...document.querySelectorAll("h1")].filter((e) => e.checkVisibility()).length };
};
if (parts.includes("screens")) {
  report.screens = [];
  for (const vn of (opt.views ?? "390,1280,zoom200,text200,text200m").split(",")) for (const [name, st] of Object.entries(STATES)) {
    if (!only.test(name)) continue; const view = VIEWS[vn], row = { view: vn, name }; const { ctx, page, errors } = await open(view, st.entries);
    try {
      await st.go(page); if (view.text) await page.evaluate(textZoom, view.text); await wait(1800); Object.assign(row, await page.evaluate(LAYOUT)); await wait(200);
      await page.screenshot({ path: `${out}/${vn}_${name}.png` }); await page.screenshot({ path: `${out}/${vn}_${name}_full.png`, fullPage: true }).catch(() => {});
      if (!view.text) {
        // Toasts fade; axe and the pixel scan read their settled colours.
        await page.addStyleTag({ content: ".axis-shift-toast,.axis-shift-toast *,.autosave-badge,.choice-card{animation:none!important;opacity:1!important;transition:none!important}" }); await page.evaluate(AXE);
        row.axe = await page.evaluate(async () => { const r = await window.axe.run(document, { resultTypes: ["violations"], runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] } }); return r.violations.map((v) => `${v.impact}:${v.id} ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" , ").slice(0, 160)}`); });
        const yaml = await page.locator("body").ariaSnapshot(); fs.writeFileSync(`${out}/${vn}_${name}.yml`, yaml); row.twice = twice(yaml);
        const dialog = (await page.locator('[role="dialog"]').count()) > 0, rows = [], H = await page.evaluate(() => document.documentElement.scrollHeight);
        await page.evaluate(() => { document.querySelectorAll("details").forEach((d) => { d.open = true; }); });
        for (let y = 0; y < (dialog ? 1 : H); y += Math.round(view.h * .75)) { await page.evaluate((v) => scrollTo(0, v), y); await wait(150); rows.push(...await contrastScan(page, dialog ? '[role="dialog"]' : "body")); }
        row.contrast = [...new Map(rows.filter((r) => r.ratio < (r.large ? 3 : 4.5)).map((r) => [r.sel + r.text, `${r.ratio} ${r.sel} 「${r.text}」 ${r.size}px op${r.opacity} fg${r.fg} bg${r.bg}`])).values()].slice(0, 12); row.texts = rows.length;
      }
    } catch (e) { row.why = e.message.split("\n")[0].slice(0, 200); await page.screenshot({ path: `${out}/${vn}_${name}_err.png` }).catch(() => {}); }
    row.errors = errors; report.screens.push(row); await ctx.close();
    const bad = (row.axe ?? []).filter((a) => /^(critical|serious)/.test(a)); console.log(`${row.why || errors.length || bad.length || row.overflow > 0 || row.stuck?.length || row.cut?.length ? "LOOK" : "ok  "} ${vn} ${name} [${row.screen}] overflow ${row.overflow} cut ${row.cut?.length} stuck ${row.stuck?.length} small ${row.small?.length} axe ${row.axe ? `${bad.length}/${row.axe.length}` : "-"} twice ${row.twice?.length ?? "-"} contrast ${row.contrast?.length ?? "-"} ${row.why ?? ""}`);
  }
  fs.writeFileSync(`${out}/screens.json`, JSON.stringify(report.screens, null, 1));
}
if (parts.includes("keys")) {
  const w = Number(opt.w ?? 1280), h = Number(opt.h ?? 800), { ctx, page, errors } = await open({ w, h }, {}); await page.locator(".prologue-sequence__play").waitFor({ timeout: 30000 }); await wait(1000);
  /** What has the focus, whether it can be seen, and its look for the comparison with the unfocused look. */
  const here = () => page.evaluate(() => {
    const e = document.activeElement, r = e.getBoundingClientRect(), s = getComputedStyle(e), look = (x) => { const c = getComputedStyle(x); return [c.outlineStyle === "none" ? "" : `${c.outlineWidth} ${c.outlineColor}`, c.boxShadow, c.borderColor, c.backgroundColor, c.textDecorationLine].join("|"); };
    window.__focused = e; const cx = Math.min(Math.max(r.left + r.width / 2, 0), innerWidth - 1), cy = Math.min(Math.max((Math.max(r.top, 0) + Math.min(r.bottom, innerHeight)) / 2, 0), innerHeight - 1), hit = document.elementFromPoint(cx, cy), host = e.closest("label") ?? e;
    let hidden = ""; if (e !== document.body) { if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) hidden = "not visible"; else if (r.width < 3 || r.height < 3) hidden = `box ${Math.round(r.width)}x${Math.round(r.height)}`; else if (e.closest('[aria-hidden="true"],[inert]')) hidden = "aria-hidden"; else if (r.bottom < 4 || r.top > innerHeight - 4 || r.right < 4 || r.left > innerWidth - 4) hidden = `off screen ${Math.round(r.top)}..${Math.round(r.bottom)}`; else if (!hit || !(host.contains(hit) || hit.contains(e))) hidden = `under ${hit?.tagName}.${String(hit?.className).split(" ")[0]}`; }
    const heading = document.querySelector("main h1, h1");
    return { tag: e.tagName, cls: String(e.className?.baseVal ?? e.className).slice(0, 60), text: (e.innerText || e.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 40), testid: e.dataset?.testid, disabled: e.disabled, hidden, look: look(e), outline: s.outlineStyle, inDialog: Boolean(e.closest('[role="dialog"]')), screen: document.querySelector(".part1-app")?.getAttribute("data-screen-id"), dialog: [...document.querySelectorAll('[role="dialog"]')].some((d) => d.checkVisibility()), h1: heading?.textContent?.slice(0, 30), top: Math.round(r.top) };
  });
  const WANT = { PROLOGUE: /prologue-sequence__(play|skip|enter)/, BRIEFING: /primary-action/, EVENT: /choice-card|decision-launcher|event-reveal-skip|primary-action|outcome-progression-control/, BATTLE: /bp-card|bp-recovery|primary-action|encounter-boss-card|encounter-settlement/, CHAPTER_MAP: /reachable/, SAFEHOUSE: /primary-action|secondary-action/, RESULT: /primary-action/, DEADLINE_CONSEQUENCE: /primary-action/, FAILURE: /primary-action/ };
  const log = [], hidden = [], unmarked = [], lost = [], stuck = []; let tabs = 0, last = "", visits = new Map();
  const unfocusedLook = () => page.evaluate(() => { const x = window.__focused; if (!x?.isConnected || x === document.activeElement) return null; const c = getComputedStyle(x); return [c.outlineStyle === "none" ? "" : `${c.outlineWidth} ${c.outlineColor}`, c.boxShadow, c.borderColor, c.backgroundColor, c.textDecorationLine].join("|"); });
  for (let step = 0; step < 260; step += 1) {
    let at = await here(); const s0 = at.screen, moved = `${s0}|${at.h1}`;
    if (s0 === "RESULT") { log.push({ step, screen: s0, at }); await page.screenshot({ path: `${out}/keys_result.png` }); if (at.tag === "BODY") lost.push({ step, screen: s0, h1: at.h1 }); break; }
    if (moved !== last) { log.push({ step, screen: s0, h1: at.h1, arrivedOn: `${at.tag}.${at.cls.split(" ")[0]} ${at.text}` }); if (at.tag === "BODY" && step) lost.push({ step, screen: s0, h1: at.h1 }); last = moved; }
    else if (at.tag === "BODY" && step) lost.push({ step, screen: s0, h1: at.h1, same: true });
    let found = false, skipped = 0; const skip = s0 === "CHAPTER_MAP" ? (visits.get(at.h1) ?? 0) % 3 : 0;
    for (let i = 0; i < 70; i += 1) {
      const ready = at.tag !== "BODY" && !at.disabled && (at.dialog ? at.inDialog && at.tag === "BUTTON" : (WANT[s0] ?? /primary-action/).test(`${at.cls} ${at.testid ?? ""}`) && !/current/.test(at.cls));
      if (ready && (skipped += 1) > skip) { found = true; break; }
      await page.keyboard.press("Tab"); tabs += 1; await wait(45); const was = at, plain = await unfocusedLook(); if (plain !== null && !/^(BODY|H1)$/.test(was.tag) && plain === was.look && !/encounter-settlement/.test(was.cls)) unmarked.push(`${was.screen} ${was.tag}.${was.cls.split(" ")[0]} ${was.text}`);
      at = await here(); if (at.hidden) { await wait(350); at = await here(); if (at.hidden) { hidden.push(`${at.screen} ${at.tag}.${at.cls.split(" ")[0]} "${at.text}" ${at.hidden}`); if (hidden.length < 9) await page.screenshot({ path: `${out}/keys_hidden_${hidden.length}.png` }); } }
      if (at.screen !== s0) break;
    }
    if (at.screen !== s0) continue;
    if (!found) { await wait(1200); const again = log.at(-1)?.miss ?? 0; log.push({ step, screen: s0, miss: again + 1 }); if (again >= 5) { stuck.push({ step, screen: s0, at }); await page.screenshot({ path: `${out}/keys_stuck.png` }); break; } continue; }
    if (s0 === "CHAPTER_MAP") visits.set(at.h1, (visits.get(at.h1) ?? 0) + 1);
    log.push({ step, screen: s0, pressed: at.text, cls: at.cls.split(" ")[0] }); await page.keyboard.press("Enter"); await wait(s0 === "BATTLE" ? 1300 : 900);
    // A text still being written leaves the reader on the way to the next control; the focus is judged once it has settled.
    if ((await here()).tag === "BODY") await wait(1500);
  }
  report.keys = { w, h, tabs, end: await screenOf(page), chapter: (await stateOf(page))?.currentChapterId, presses: log.filter((l) => l.pressed).length, hidden: [...new Set(hidden)], unmarked: [...new Set(unmarked)], lost, stuck, errors, log };
  fs.writeFileSync(`${out}/keys_${w}.json`, JSON.stringify(report.keys, null, 1)); console.log("keys", JSON.stringify({ ...report.keys, log: undefined }, null, 1)); await ctx.close();
}
if (parts.includes("motion")) {
  report.motion = [];
  const watch = () => { window.__anim = new Map(); window.__shift = 0; const tick = () => { for (const a of document.getAnimations()) { const t = a.effect?.getComputedTiming?.(); if (!t || a.playState !== "running" || t.activeDuration <= 60) continue; const e = a.effect.target, k = `${a.animationName ?? a.transitionProperty ?? "js"} ${e?.tagName}.${String(e?.className?.baseVal ?? e?.className).split(" ")[0]}${a.effect.pseudoElement ?? ""} ${Math.round(t.activeDuration)}ms`; window.__anim.set(k, (window.__anim.get(k) ?? 0) + 1); } for (const e of document.querySelectorAll("[style*=transform],canvas")) { const v = e.tagName === "CANVAS" ? "canvas" : e.style.transform; if (e.__t !== undefined && e.__t !== v) window.__anim.set(`inline ${e.tagName}.${String(e.className).split(" ")[0]} ${v}`, 1); e.__t = v; } requestAnimationFrame(tick); }; tick(); };
  const runs = { title: SEEN, event: trail("0007_EVENT_CH01"), battle: trail("0023_BATTLE_CH01"), boss: trail("0065_BATTLE_CH01"), low: { ...SEEN, ...readSave("F:/temp/p1-r275/impl/deaths1/failure_injury_save_CH04_s2_390_normal.save.json") }, map: trail("0086_CHAPTER_MAP_CH02"), ending: trail("0215_RESULT_CH05"), result: trail("0058_EVENT_CH01") };
  for (const motion of ["reduce", "no-preference"]) for (const [name, entries] of Object.entries(runs)) {
    if (!only.test(name)) continue; const { ctx, page, errors } = await open(VIEWS[390], entries, motion), row = { motion, name };
    try { if (name === "title") await page.locator(".prologue-sequence__play").waitFor({ timeout: 30000 }); else await resume(page); await page.evaluate(watch); await wait(1500); for (let k = 0; k < (name === "ending" ? 1 : 6); k += 1) { if (name !== "ending") await stepOnce(page); await wait(1100); } row.moving = await page.evaluate(() => [...window.__anim].map(([k, n]) => `${k} ×${n}`)); } catch (e) { row.why = e.message.slice(0, 140); }
    row.errors = errors; report.motion.push(row); console.log("motion", motion, name, row.why ?? "", motion === "reduce" ? JSON.stringify(row.moving) : `${row.moving?.length} kinds`); await ctx.close();
  }
  fs.writeFileSync(`${out}/motion.json`, JSON.stringify(report.motion, null, 1));
}
await browser.close();
