// r193 item 5 (rescore r192 row 54): do the 「건너뛰기」-type buttons receive real clicks at 375x812? For every place one shows up it reports: size (layout offset), whether it is inside the viewport,
// what document.elementFromPoint returns at five points of its box (centre + four points inset 15-20%), and which other visible controls / text lines overlap its box.
// Places: prologue (while the sequence plays), every event of CH01..05 while the body is still revealing (.event-reveal-skip), the map's 「선택 탐색 건너뛰기」, the ending result screen's reveal-all buttons.
// The prologue part needs no hooks (works on the deployed build); the rest needs the DEV hooks (window.__part1Store) and a vite dev/QA server.
//   node probe_skip_click_r193.mjs <baseUrl> <saveDir with save_CH01..05.json> <out.json> <width> [height] [--prologue-only]
import { chromium } from "file:///G:/Donggri_DevDrive/repos/DonggrolGameBook/node_modules/playwright/index.mjs";
import fs from "node:fs";

const args = process.argv.slice(2);
const prologueOnly = args.includes("--prologue-only");
const endingOnly = args.includes("--ending-only");
const pos = args.filter((a) => !a.startsWith("--"));
const [url = "http://127.0.0.1:5181/", saveDir, outFile = "skip_click.json", widthArg = "375", heightArg] = pos;
const w = Number(widthArg);
const h = Number(heightArg ?? (w < 500 ? 812 : 800));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = "donggri-part1-survival-save-v1";
const SKIP_SEL = ".prologue-sequence__skip, .event-reveal-skip, .outcome-skip-now, [data-reveal-skip], [data-outcome-skip]";

// runs in the page: tests every visible skip-type button (by selector or by label) and returns one record per button
const TEST = (skipSel) => {
  const vis = (el) => { const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const label = (el) => (el.innerText || el.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
  const cands = new Set([...document.querySelectorAll(skipSel)]);
  for (const b of document.querySelectorAll("button, a[href], [role=button]")) {
    if (b.classList.contains("skip-to-content") || b.closest(".choice-card, .novel-choice-card") || b.classList.contains("choice-card")) continue;
    if (/^(건너뛰기|바로 넘김|선택 탐색 건너뛰기|.*전체 보기|skip)$/i.test(label(b))) cands.add(b);
  }
  const INTERACTIVE = "button, a[href], input, select, textarea, summary, [role=button]";
  const out = [];
  for (const el of cands) {
    if (!vis(el)) continue;
    let scrolled = false;
    { const q = el.getBoundingClientRect(); if (q.top < 0 || q.bottom > window.innerHeight) { el.scrollIntoView({ block: "center" }); scrolled = true; } }
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth, vh = window.innerHeight;
    const ow = el.offsetWidth || r.width, oh = el.offsetHeight || r.height;
    const inView = r.left >= 0 && r.top >= 0 && r.right <= vw + 0.5 && r.bottom <= vh + 0.5;
    const pts = [[0.5, 0.5], [0.18, 0.2], [0.82, 0.2], [0.18, 0.8], [0.82, 0.8]].map(([fx, fy]) => [r.left + r.width * fx, r.top + r.height * fy]);
    const hits = pts.map(([x, y]) => {
      if (x < 0 || y < 0 || x >= vw || y >= vh) return { off: true, ok: false };
      const t = document.elementFromPoint(x, y);
      const own = !!t && (t === el || el.contains(t));
      return { ok: own, top: own || !t ? null : `${(t.className && t.className.toString().split(" ")[0]) || t.tagName}|${label(t).slice(0, 18)}` };
    });
    const overlaps = [];
    for (const o of document.querySelectorAll(`${INTERACTIVE}, h1, h2, h3, h4, p, small, strong, span, li, label, em, div`)) {
      if (o === el || el.contains(o) || o.contains(el) || !vis(o)) continue;
      const cs = getComputedStyle(o);
      if (cs.pointerEvents === "none" || Number(cs.opacity) === 0 || o.closest(".sr-only") || o.getBoundingClientRect().width <= 1.5) continue;
      const interactive = o.matches(INTERACTIVE);
      let rects;
      if (interactive) rects = [o.getBoundingClientRect()];
      else {
        // text lines only: elements with their own text node; use the glyph boxes, not the wide block box
        const own = [...o.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
        if (!own.length) continue;
        rects = own.flatMap((n) => { const rg = document.createRange(); rg.selectNodeContents(n); return [...rg.getClientRects()]; });
      }
      for (const q of rects) {
        const ix = Math.min(r.right, q.right) - Math.max(r.left, q.left);
        const iy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
        if (ix > 1 && iy > 1) {
          // a whole-panel tap surface sitting behind the button is by design (clicks on the button still reach the button: see hits); list it apart from real neighbours
          const surface = interactive && q.width * q.height > 6 * r.width * r.height;
          overlaps.push({ el: `${(o.className && o.className.toString().split(" ")[0]) || o.tagName}|${label(o).slice(0, 22)}`, interactive, surface, px: Math.round(ix), py: Math.round(iy) });
          break;
        }
      }
    }
    out.push({
      cls: (el.className && el.className.toString().split(" ").slice(0, 2).join(".")) || el.tagName,
      text: label(el).slice(0, 30),
      w: Math.round(ow), h: Math.round(oh), x: Math.round(r.left), y: Math.round(r.top), inView, scrolled,
      big: ow >= 44 && oh >= 44,
      hitsOk: hits.filter((x) => x.ok).length, hitsOff: hits.filter((x) => x.off).length,
      covered: hits.filter((x) => !x.ok && !x.off).map((x) => x.top).filter(Boolean).slice(0, 3),
      overlaps: overlaps.filter((x) => !x.surface).slice(0, 5), surfaces: overlaps.filter((x) => x.surface).map((x) => x.el).slice(0, 3),
    });
  }
  return out;
};

const rows = [];
const add = (where, found) => { for (const f of found) rows.push({ where, ...f }); };
const browser = await chromium.launch({ headless: true });
const newCtx = async (save) => {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  await ctx.addInitScript(({ k, v }) => { if (v && !sessionStorage.getItem("__seeded")) { localStorage.setItem(k, v); sessionStorage.setItem("__seeded", "1"); localStorage.setItem("donggri-part1-onboarding-v1", "seen"); } }, { k: KEY, v: save ?? null });
  const page = await ctx.newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  return { ctx, page };
};

if (!endingOnly) // A. prologue: fresh visit, press 「enter」 then 「play」 and sample while the sequence plays
{
  const { ctx, page } = await newCtx(null);
  for (let i = 0; i < 30 && !(await page.locator(".prologue-sequence__enter, .prologue-sequence__play, .prologue-sequence__skip").count()); i++) await sleep(500);
  const enter = page.locator(".prologue-sequence__enter");
  if (await enter.count()) { await enter.first().click().catch(() => {}); await sleep(700); }
  const play = page.locator(".prologue-sequence__play");
  if (await play.count()) { await play.first().click().catch(() => {}); }
  for (const ms of [300, 1200, 3000, 6000]) {
    await sleep(ms === 300 ? 300 : ms - 300 > 0 ? 900 : 300);
    add(`prologue@${ms}ms`, await page.evaluate(TEST, SKIP_SEL));
  }
  await ctx.close();
}

if (!prologueOnly) {
  if (!endingOnly)
  // B. every event, while the body reveals
  for (const ch of ["ch01", "ch02", "ch03", "ch04", "ch05"]) {
    const j = JSON.parse(fs.readFileSync(`G:/Donggri_DevDrive/repos/DonggrolGameBook/private/content/data/chapters/${ch}.json`, "utf8"));
    const save = fs.readFileSync(`${saveDir}/save_${ch.toUpperCase()}.json`, "utf8");
    const { ctx, page } = await newCtx(save);
    const resume = page.getByRole("button", { name: /작전 계속/ }).first();
    if (await resume.count()) { await resume.click(); await sleep(2500); }
    let seen = 0, without = 0;
    for (const ev of j.events) {
      await page.evaluate(({ chapterId, eventId }) => { window.scrollTo(0, 0); window.__part1Store.setState({ currentChapterId: chapterId, currentEventId: eventId, currentScreenId: "EVENT" }); }, { chapterId: j.chapter_id ?? ch.toUpperCase(), eventId: ev.event_id });
      let found = [];
      for (let i = 0; i < 6 && !found.length; i++) { await sleep(120); await page.evaluate(() => window.scrollTo(0, 0)); found = await page.evaluate(TEST, SKIP_SEL); }
      if (found.length) { seen++; add(`event ${ev.event_id}`, found); } else without++;
    }
    rows.push({ where: `summary ${ch}`, eventsWithSkip: seen, eventsWithout: without });
    // C. map: 「선택 탐색 건너뛰기」 needs a pending travel to an optional event
    const optional = j.events.filter((e) => Number(e.priority ?? 0) < 70 && e.node_id && !["boss", "extraction"].includes(String(e.event_type ?? "").toLowerCase()));
    let mapSeen = 0;
    for (const ev of optional.slice(0, 6)) {
      await page.evaluate(({ chapterId, ev }) => { const st = window.__part1Store; st.setState({ currentChapterId: chapterId, pendingTravel: { chapterId, targetNodeId: ev.node_id, eventId: ev.event_id, sourceEventId: null } }); st.getState().setScreen("CHAPTER_MAP"); window.scrollTo(0, 0); }, { chapterId: j.chapter_id ?? ch.toUpperCase(), ev: { node_id: ev.node_id, event_id: ev.event_id } });
      await sleep(900);
      const btn = page.locator("button", { hasText: "선택 탐색 건너뛰기" }).first();
      if (await btn.count()) {
        await btn.scrollIntoViewIfNeeded().catch(() => {});
        await sleep(200);
        const found = await page.evaluate(TEST, SKIP_SEL);
        add(`map ${ch} -> ${ev.event_id}`, found.filter((f) => /선택 탐색/.test(f.text)));
        mapSeen++;
        break;
      }
    }
    rows.push({ where: `summary map ${ch}`, mapSkipSeen: mapSeen, triedOptionalEvents: Math.min(6, optional.length) });
    await ctx.close();
  }

  // D. ending result screen (CH05): the reveal-all buttons
  {
    const save = fs.readFileSync(`${saveDir}/save_CH05.json`, "utf8");
    const { ctx, page } = await newCtx(save);
    const resume = page.getByRole("button", { name: /작전 계속/ }).first();
    if (await resume.count()) { await resume.click(); await sleep(2500); }
    await page.evaluate(() => { const st = window.__part1Store; const s = st.getState(); st.setState({ chapterPeakStats: { injury: 52, infection: 20 } }); s.setScreen("RESULT"); });
    let prev = 0;
    for (const ms of [1500, 6000, 12000, 20000]) { await sleep(ms - prev); prev = ms; add(`ending-result@${ms}ms`, await page.evaluate(TEST, SKIP_SEL)); }
    rows.push({ where: "summary ending-result", buttons: await page.evaluate(() => [...document.querySelectorAll("#part1-main button")].filter((b) => b.getBoundingClientRect().width > 0).map((b) => (b.innerText || "").replace(/\s+/g, " ").trim().slice(0, 30))) });
    await ctx.close();
  }
}
await browser.close();
fs.writeFileSync(outFile, JSON.stringify(rows, null, 1));

// console summary: one line per distinct (place group, selector) with the worst case
const data = rows.filter((r) => r.cls);
const group = (r) => `${r.where.replace(/ EV_[A-Z0-9_]+/, " <event>").replace(/->.*$/, "").replace(/@\d+ms/, "")} | ${r.cls} | ${r.text}`;
const g = new Map();
for (const r of data) { const k = group(r); const o = g.get(k) ?? { n: 0, minW: 999, minH: 999, notBig: 0, notInView: 0, scrolled: 0, hitsBad: 0, overlapN: 0, overlapEx: new Set(), coverEx: new Set() }; o.n++; o.minW = Math.min(o.minW, r.w); o.minH = Math.min(o.minH, r.h); if (!r.big) o.notBig++; if (!r.inView) o.notInView++; if (r.scrolled) o.scrolled++; if (r.hitsOk + r.hitsOff < 5 || r.hitsOk < 5) o.hitsBad++; if (r.overlaps.length) { o.overlapN++; r.overlaps.forEach((x) => o.overlapEx.add(x.el)); } r.covered.forEach((c) => o.coverEx.add(c)); g.set(k, o); }
for (const [k, o] of g) console.log(`${k} | n=${o.n} min=${o.minW}x${o.minH} <44:${o.notBig} scrolledIn:${o.scrolled} outOfView:${o.notInView} hits<5:${o.hitsBad} overlaps:${o.overlapN} ${[...o.overlapEx].slice(0, 3).join(" ; ")} ${[...o.coverEx].slice(0, 2).join(" ; ")}`);
for (const r of rows.filter((x) => !x.cls)) console.log(JSON.stringify(r));
